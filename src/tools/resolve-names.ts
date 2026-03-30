import type { Result } from "../registry/types.js";
import { ok, err } from "../registry/types.js";
import { TtlCache } from "../utils/cache.js";

interface ResolveRequest {
  readonly type: EntityType;
  readonly name: string;
}

interface ResolveInput {
  readonly resolve: readonly ResolveRequest[];
}

interface ResolvedEntity {
  readonly type: string;
  readonly name: string;
  readonly id: string;
}

interface UnresolvedEntity {
  readonly type: string;
  readonly name: string;
  readonly error: string;
  readonly suggestions?: readonly string[];
}

interface ResolveResponse {
  readonly resolved: readonly ResolvedEntity[];
  readonly unresolved: readonly UnresolvedEntity[];
}

type EntityType =
  | "cluster"
  | "project"
  | "department"
  | "nodepool"
  | "workload"
  | "user"
  | "service-account"
  | "access-key";

interface EndpointConfig {
  readonly path: string;
  readonly nameField: string;
  readonly idField: string;
  readonly filterSupport: boolean;
}

const RESOLVE_ENDPOINTS: Readonly<Record<EntityType, EndpointConfig>> = {
  cluster: { path: "/api/v1/clusters", nameField: "name", idField: "uuid", filterSupport: false },
  project: { path: "/api/v1/org-unit/projects", nameField: "name", idField: "id", filterSupport: true },
  department: { path: "/api/v1/org-unit/departments", nameField: "name", idField: "id", filterSupport: true },
  nodepool: { path: "/api/v1/node-pools", nameField: "name", idField: "id", filterSupport: true },
  workload: { path: "/api/v1/workloads", nameField: "name", idField: "id", filterSupport: true },
  user: { path: "/api/v1/users", nameField: "email", idField: "id", filterSupport: true },
  "service-account": { path: "/api/v1/service-accounts", nameField: "name", idField: "id", filterSupport: false },
  "access-key": { path: "/api/v1/access-keys", nameField: "name", idField: "id", filterSupport: false },
};

interface HttpClient {
  call(input: {
    method: string;
    path: string;
    queryParams?: Readonly<Record<string, string>>;
  }): Promise<Result<{ status: number; data: unknown }>>;
}

const resolveCache = new TtlCache<string>(5 * 60 * 1000);

export async function handleResolveNames(
  httpClient: HttpClient,
  input: ResolveInput,
): Promise<Result<ResolveResponse>> {
  if (!input.resolve || input.resolve.length === 0) {
    return err("resolve array is required and must not be empty");
  }

  const resolved: ResolvedEntity[] = [];
  const unresolved: UnresolvedEntity[] = [];

  for (const req of input.resolve) {
    const config = RESOLVE_ENDPOINTS[req.type];
    if (!config) {
      unresolved.push({
        type: req.type,
        name: req.name,
        error: `Unknown entity type: ${req.type}. Supported: ${Object.keys(RESOLVE_ENDPOINTS).join(", ")}`,
      });
      continue;
    }

    const cacheKey = `${req.type}:${req.name}`;
    const cached = resolveCache.get(cacheKey);
    if (cached) {
      resolved.push({ type: req.type, name: req.name, id: cached });
      continue;
    }

    const result = await resolveEntity(httpClient, config, req);
    if (result.ok) {
      resolveCache.set(cacheKey, result.data);
      resolved.push({ type: req.type, name: req.name, id: result.data });
    } else {
      unresolved.push({
        type: req.type,
        name: req.name,
        error: result.error,
        suggestions: result.suggestions,
      });
    }
  }

  return ok({ resolved, unresolved });
}

interface ResolveError {
  readonly ok: false;
  readonly error: string;
  readonly suggestions?: readonly string[];
}

async function resolveEntity(
  httpClient: HttpClient,
  config: EndpointConfig,
  req: ResolveRequest,
): Promise<{ ok: true; data: string } | ResolveError> {
  const queryParams: Record<string, string> = {};

  if (config.filterSupport) {
    queryParams["filterBy"] = `${config.nameField}==${req.name}`;
    queryParams["limit"] = "1";
  }

  const result = await httpClient.call({
    method: "GET",
    path: config.path,
    queryParams: Object.keys(queryParams).length > 0 ? queryParams : undefined,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  const items = extractItems(result.data.data);
  if (!items || items.length === 0) {
    const allNames = config.filterSupport ? await fetchAllNames(httpClient, config) : [];
    const suggestions = findSimilar(req.name, allNames, 3);
    return {
      ok: false,
      error: `No ${req.type} found with ${config.nameField} "${req.name}"`,
      suggestions: suggestions.length > 0 ? suggestions : undefined,
    };
  }

  if (config.filterSupport) {
    const item = items[0] as Record<string, unknown>;
    const id = item[config.idField];
    return { ok: true, data: String(id) };
  }

  // Client-side matching for non-filter endpoints
  const match = items.find((item) => {
    const record = item as Record<string, unknown>;
    return String(record[config.nameField]).toLowerCase() === req.name.toLowerCase();
  });

  if (!match) {
    const allNames = items.map((item) => String((item as Record<string, unknown>)[config.nameField]));
    const suggestions = findSimilar(req.name, allNames, 3);
    return {
      ok: false,
      error: `No ${req.type} found with ${config.nameField} "${req.name}"`,
      suggestions: suggestions.length > 0 ? suggestions : undefined,
    };
  }

  const id = (match as Record<string, unknown>)[config.idField];
  return { ok: true, data: String(id) };
}

async function fetchAllNames(httpClient: HttpClient, config: EndpointConfig): Promise<readonly string[]> {
  const result = await httpClient.call({
    method: "GET",
    path: config.path,
    queryParams: { limit: "100" },
  });

  if (!result.ok) return [];

  const items = extractItems(result.data.data);
  return items.map((item) => String((item as Record<string, unknown>)[config.nameField]));
}

function extractItems(data: unknown): readonly unknown[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    // Common API response patterns
    if (Array.isArray(record["items"])) return record["items"];
    if (Array.isArray(record["data"])) return record["data"];
    if (Array.isArray(record["entries"])) return record["entries"];
  }
  return [];
}

export function findSimilar(
  target: string,
  candidates: readonly string[],
  limit: number,
): readonly string[] {
  const targetLower = target.toLowerCase();
  const scored = candidates
    .map((c) => ({ name: c, distance: levenshtein(targetLower, c.toLowerCase()) }))
    .sort((a, b) => a.distance - b.distance);

  return scored.slice(0, limit).map((s) => s.name);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array.from({ length: n + 1 }, () => 0),
  );

  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost,
      );
    }
  }

  return dp[m]![n]!;
}

export function clearResolveCache(): void {
  resolveCache.clear();
}
