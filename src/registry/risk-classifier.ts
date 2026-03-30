import type { RiskLevel } from "./types.js";

const ADMIN_PATH_PATTERNS = [
  /\/api\/v1\/authorization\/roles/,
  /\/api\/v1\/authorization\/access-rules/,
  /\/api\/v1\/service-accounts/,
  /\/api\/v1\/idps/,
  /\/api\/v1\/tenant/,
  /\/api\/v1\/settings/,
];

export function classifyRisk(method: string, path: string): RiskLevel {
  const upperMethod = method.toUpperCase();

  if (upperMethod === "DELETE") {
    return "destructive";
  }

  if (upperMethod === "GET" || upperMethod === "HEAD" || upperMethod === "OPTIONS") {
    return "read";
  }

  for (const pattern of ADMIN_PATH_PATTERNS) {
    if (pattern.test(path) && (upperMethod === "POST" || upperMethod === "PUT" || upperMethod === "PATCH")) {
      return "admin";
    }
  }

  return "mutate";
}
