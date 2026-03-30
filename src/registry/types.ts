export interface ParamDef {
  readonly name: string;
  readonly in: "path" | "query" | "header";
  readonly required: boolean;
  readonly type: string;
  readonly description: string;
}

export type RiskLevel = "read" | "mutate" | "destructive" | "network-session" | "admin";

export interface RequestBodySchema {
  readonly required: readonly string[];
  readonly properties: Readonly<Record<string, unknown>>;
  readonly fullSchema: unknown;
}

export interface OperationDescriptor {
  readonly key: string;
  readonly operationId: string;
  readonly title: string;
  readonly description: string;
  readonly backend: "api" | "cli";
  readonly method: string;
  readonly path: string;
  readonly cliCommand?: readonly string[];
  readonly domain: string;
  readonly tags: readonly string[];
  readonly pathParams: readonly ParamDef[];
  readonly queryParams: readonly ParamDef[];
  readonly requestBody?: RequestBodySchema;
  readonly riskLevel: RiskLevel;
  readonly deprecated: boolean;
  readonly replacementKey?: string;
  readonly interactive: boolean;
  readonly localOnly: boolean;
  readonly searchTerms: readonly string[];
}

export interface SearchResult {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly summary: string;
  readonly requestBody?: RequestBodySchema;
  readonly pathParams: readonly ParamDef[];
  readonly queryParams: readonly ParamDef[];
  readonly riskLevel: RiskLevel;
  readonly deprecated: boolean;
  readonly replacementKey?: string;
}

export type Result<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: string };

export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function err<T>(error: string): Result<T> {
  return { ok: false, error };
}
