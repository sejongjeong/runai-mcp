import type { AppConfig } from "../utils/config.js";
import type { Result } from "../registry/types.js";
import { ok, err } from "../registry/types.js";
import { resolvePath, buildQueryString } from "./path-resolver.js";
import { shapeOutput } from "./output-shaper.js";
import { TokenManager } from "./token-manager.js";
import * as logger from "../utils/logger.js";

interface ApiCallInput {
  readonly method: string;
  readonly path: string;
  readonly payload?: unknown;
  readonly queryParams?: Readonly<Record<string, string>>;
  readonly pathParams?: Readonly<Record<string, string>>;
}

interface ApiResponse {
  readonly status: number;
  readonly data: unknown;
}

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1000;

export function createHttpClient(config: AppConfig): {
  call: (input: ApiCallInput) => Promise<Result<ApiResponse>>;
} {
  const tokenManager = new TokenManager(config.apiBaseUrl, config.auth);
  return { call: (input) => executeCall(config, tokenManager, input) };
}

async function executeCall(
  config: AppConfig,
  tokenManager: TokenManager,
  input: ApiCallInput,
): Promise<Result<ApiResponse>> {
  const { method, path, payload, queryParams, pathParams } = input;

  const resolvedPath = resolvePath(path, pathParams ?? {});
  if (!resolvedPath.ok) return err(resolvedPath.error);

  const qs = buildQueryString(queryParams ?? {});
  const url = `${config.apiBaseUrl}${resolvedPath.data}${qs}`;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const token = await tokenManager.getToken();

      const headers: Record<string, string> = {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/json",
      };

      const fetchOptions: RequestInit = {
        method: method.toUpperCase(),
        headers,
      };

      if (payload !== undefined && method.toUpperCase() !== "GET") {
        headers["Content-Type"] = "application/json";
        fetchOptions.body = JSON.stringify(payload);
      }

      logger.debug("HTTP request", { method, url });
      const response = await fetch(url, fetchOptions);

      if (response.status === 429 || response.status >= 500) {
        if (attempt < MAX_RETRIES) {
          logger.warn("Retrying request", { status: response.status, attempt: attempt + 1 });
          await delay(RETRY_DELAY_MS * (attempt + 1));
          continue;
        }
      }

      const data = await parseResponseBody(response);

      return ok({
        status: response.status,
        data: shapeOutput(data),
      });
    } catch (e) {
      if (attempt < MAX_RETRIES) {
        logger.warn("Request failed, retrying", { attempt: attempt + 1, error: String(e) });
        await delay(RETRY_DELAY_MS * (attempt + 1));
        continue;
      }
      const message = e instanceof Error ? e.message : String(e);
      return err(`HTTP request failed: ${message}`);
    }
  }

  return err("Exhausted all retries");
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return response.json();
  }
  const text = await response.text();
  return { text };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
