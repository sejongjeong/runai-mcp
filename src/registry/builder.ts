import { readFileSync } from "node:fs";
import { parse as parseYaml } from "yaml";
import type {
  OperationDescriptor,
  ParamDef,
  RequestBodySchema,
  Result,
} from "./types.js";
import { ok, err } from "./types.js";
import { classifyDomain } from "./domain-classifier.js";
import { classifyRisk } from "./risk-classifier.js";
import { getReplacementKey } from "./deprecation-map.js";

const HTTP_METHODS = ["get", "post", "put", "delete", "patch"] as const;

interface OpenApiSpec {
  readonly paths: Record<string, Record<string, unknown>>;
  readonly components?: {
    readonly schemas?: Record<string, unknown>;
    readonly parameters?: Record<string, unknown>;
  };
}

export function buildRegistry(specPath: string): Result<readonly OperationDescriptor[]> {
  try {
    const raw = readFileSync(specPath, "utf-8");
    const spec = parseYaml(raw) as OpenApiSpec;
    const operations = parseOperations(spec);
    return ok(operations);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return err(`Failed to parse OpenAPI spec: ${message}`);
  }
}

function parseOperations(spec: OpenApiSpec): readonly OperationDescriptor[] {
  const operations: OperationDescriptor[] = [];

  for (const [path, pathItem] of Object.entries(spec.paths)) {
    for (const method of HTTP_METHODS) {
      const operation = pathItem[method] as Record<string, unknown> | undefined;
      if (!operation) continue;

      const operationId = operation["operationId"] as string | undefined;
      if (!operationId) continue;

      const tags = (operation["tags"] as string[]) ?? [];
      const summary = (operation["summary"] as string) ?? "";
      const description = (operation["description"] as string) ?? "";
      const deprecated = (operation["deprecated"] as boolean) ?? false;

      const domain = classifyDomain(tags);
      const riskLevel = classifyRisk(method, path);

      const pathParams = extractParams(spec, operation, "path");
      const queryParams = extractParams(spec, operation, "query");
      const requestBody = extractRequestBody(spec, operation);

      const key = `${domain}.${operationId}`;
      const searchTerms = buildSearchTerms(operationId, summary, description, tags, path);

      operations.push({
        key,
        operationId,
        title: summary || operationId,
        description: description || summary,
        backend: "api",
        method: method.toUpperCase(),
        path,
        domain,
        tags,
        pathParams,
        queryParams,
        requestBody: requestBody ?? undefined,
        riskLevel,
        deprecated,
        replacementKey: deprecated ? getReplacementKey(operationId) : undefined,
        interactive: false,
        localOnly: false,
        searchTerms,
      });
    }
  }

  return operations;
}

function extractParams(
  spec: OpenApiSpec,
  operation: Record<string, unknown>,
  location: "path" | "query",
): readonly ParamDef[] {
  const rawParams = (operation["parameters"] as Array<Record<string, unknown>>) ?? [];
  const resolved = rawParams.map((p) => resolveRef(spec, p) as Record<string, unknown>);

  return resolved
    .filter((p) => p["in"] === location)
    .map((p) => ({
      name: p["name"] as string,
      in: p["in"] as "path" | "query",
      required: (p["required"] as boolean) ?? false,
      type: extractParamType(p),
      description: (p["description"] as string) ?? "",
    }));
}

function extractParamType(param: Record<string, unknown>): string {
  const schema = param["schema"] as Record<string, unknown> | undefined;
  if (!schema) return "string";
  return (schema["type"] as string) ?? "string";
}

function extractRequestBody(
  spec: OpenApiSpec,
  operation: Record<string, unknown>,
): RequestBodySchema | null {
  const rb = operation["requestBody"] as Record<string, unknown> | undefined;
  if (!rb) return null;

  const resolved = resolveRef(spec, rb) as Record<string, unknown>;
  const content = resolved["content"] as Record<string, unknown> | undefined;
  if (!content) return null;

  const jsonContent = (content["application/json"] ??
    content["application/json; charset=utf-8"]) as Record<string, unknown> | undefined;
  if (!jsonContent) return null;

  const rawSchema = jsonContent["schema"] as Record<string, unknown> | undefined;
  if (!rawSchema) return null;

  const schema = deepResolveRefs(spec, rawSchema) as Record<string, unknown>;
  const properties = flattenProperties(schema);
  const required = extractRequired(schema);

  return {
    required,
    properties,
    fullSchema: schema,
  };
}

function flattenProperties(schema: Record<string, unknown>): Record<string, unknown> {
  const props = (schema["properties"] as Record<string, unknown>) ?? {};

  const allOf = schema["allOf"] as Array<Record<string, unknown>> | undefined;
  if (allOf) {
    const merged = { ...props };
    for (const sub of allOf) {
      const subProps = (sub["properties"] as Record<string, unknown>) ?? {};
      Object.assign(merged, subProps);
    }
    return merged;
  }

  return props;
}

function extractRequired(schema: Record<string, unknown>): readonly string[] {
  const required = (schema["required"] as string[]) ?? [];

  const allOf = schema["allOf"] as Array<Record<string, unknown>> | undefined;
  if (allOf) {
    const merged = [...required];
    for (const sub of allOf) {
      const subReq = (sub["required"] as string[]) ?? [];
      merged.push(...subReq);
    }
    return [...new Set(merged)];
  }

  return required;
}

function resolveRef(spec: OpenApiSpec, obj: unknown): unknown {
  if (!obj || typeof obj !== "object") return obj;

  const record = obj as Record<string, unknown>;
  const ref = record["$ref"] as string | undefined;
  if (!ref) return obj;

  return resolveRefPath(spec, ref);
}

function resolveRefPath(spec: OpenApiSpec, ref: string): unknown {
  const parts = ref.replace("#/", "").split("/");
  let current: unknown = spec;
  for (const part of parts) {
    if (!current || typeof current !== "object") return {};
    current = (current as Record<string, unknown>)[part];
  }
  return current ?? {};
}

function deepResolveRefs(
  spec: OpenApiSpec,
  obj: unknown,
  depth: number = 0,
): unknown {
  if (depth > 10) return obj;
  if (!obj || typeof obj !== "object") return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => deepResolveRefs(spec, item, depth + 1));
  }

  const record = obj as Record<string, unknown>;
  const ref = record["$ref"] as string | undefined;
  if (ref) {
    const resolved = resolveRefPath(spec, ref);
    return deepResolveRefs(spec, resolved, depth + 1);
  }

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    result[key] = deepResolveRefs(spec, value, depth + 1);
  }
  return result;
}

function buildSearchTerms(
  operationId: string,
  summary: string,
  description: string,
  tags: readonly string[],
  path: string,
): readonly string[] {
  const terms: string[] = [];

  // operationId split: create_training1 → ["create", "training1"]
  terms.push(...operationId.split(/[_\-]+/));

  // summary words
  terms.push(...tokenize(summary));

  // first sentence of description
  const firstSentence = description.split(/[.\n]/)[0] ?? "";
  terms.push(...tokenize(firstSentence));

  // tags
  terms.push(...tags.flatMap((t) => tokenize(t)));

  // path segments (skip api, v1, v2, params)
  const pathSegments = path
    .split("/")
    .filter((s) => s && !s.startsWith("{") && s !== "api" && s !== "v1" && s !== "v2");
  terms.push(...pathSegments);

  // deduplicate, lowercase
  return [...new Set(terms.map((t) => t.toLowerCase()).filter((t) => t.length > 1))];
}

function tokenize(text: string): readonly string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s\-_]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);
}
