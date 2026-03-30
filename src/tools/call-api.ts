import type { BM25Index } from "../search/bm25.js";
import type { Result } from "../registry/types.js";
import { ok, err } from "../registry/types.js";

interface CallApiInput {
  readonly method: string;
  readonly path: string;
  readonly payload?: unknown;
  readonly queryParams?: Readonly<Record<string, string>>;
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly confirm_destructive?: boolean;
}

interface HttpClient {
  call(input: {
    method: string;
    path: string;
    payload?: unknown;
    queryParams?: Readonly<Record<string, string>>;
    pathParams?: Readonly<Record<string, string>>;
  }): Promise<Result<{ status: number; data: unknown }>>;
}

export async function handleCallApi(
  index: BM25Index,
  httpClient: HttpClient,
  input: CallApiInput,
): Promise<Result<{ status: number; data: unknown }>> {
  const { method, path, payload, queryParams, pathParams, confirm_destructive } = input;

  if (!method || !path) {
    return err("method and path are required");
  }

  const upperMethod = method.toUpperCase();
  if (!["GET", "POST", "PUT", "DELETE", "PATCH"].includes(upperMethod)) {
    return err(`Invalid HTTP method: ${method}`);
  }

  const riskLevel = classifyCallRisk(upperMethod);

  if (riskLevel === "destructive" && !confirm_destructive) {
    return err(
      "This is a destructive operation (DELETE). Set confirm_destructive: true to proceed. " +
      "This action cannot be undone.",
    );
  }

  return httpClient.call({
    method: upperMethod,
    path,
    payload,
    queryParams,
    pathParams,
  });
}

function classifyCallRisk(method: string): "read" | "mutate" | "destructive" {
  if (method === "DELETE") return "destructive";
  if (method === "GET") return "read";
  return "mutate";
}
