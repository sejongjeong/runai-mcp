import type { Result } from "../registry/types.js";
import { ok, err } from "../registry/types.js";

export function resolvePath(
  pathTemplate: string,
  pathParams: Readonly<Record<string, string>>,
): Result<string> {
  let resolved = pathTemplate;
  const placeholders = pathTemplate.match(/\{([^}]+)\}/g) ?? [];

  for (const placeholder of placeholders) {
    const paramName = placeholder.slice(1, -1);
    const value = pathParams[paramName];

    if (value === undefined || value === "") {
      return err(`Missing required path parameter: ${paramName}`);
    }

    resolved = resolved.replace(placeholder, encodeURIComponent(value));
  }

  return ok(resolved);
}

export function buildQueryString(queryParams: Readonly<Record<string, string>>): string {
  const entries = Object.entries(queryParams).filter(([, v]) => v !== undefined && v !== "");
  if (entries.length === 0) return "";

  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    params.set(key, value);
  }
  return `?${params.toString()}`;
}
