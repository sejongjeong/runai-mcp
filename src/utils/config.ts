export type AuthMode =
  | { readonly type: "token"; readonly token: string }
  | { readonly type: "client_credentials"; readonly clientId: string; readonly clientSecret: string };

export interface AppConfig {
  readonly apiBaseUrl: string;
  readonly auth: AuthMode;
  readonly cliPath: string;
  readonly logLevel: "debug" | "info" | "warn" | "error";
}

export function loadConfig(): AppConfig {
  const apiBaseUrl = process.env["RUNAI_API_BASE_URL"];
  if (!apiBaseUrl) {
    throw new Error("RUNAI_API_BASE_URL environment variable is required");
  }

  const auth = resolveAuth();

  const logLevel = process.env["LOG_LEVEL"] ?? "info";
  if (!["debug", "info", "warn", "error"].includes(logLevel)) {
    throw new Error(`Invalid LOG_LEVEL: ${logLevel}`);
  }

  return {
    apiBaseUrl: apiBaseUrl.replace(/\/+$/, ""),
    auth,
    cliPath: process.env["RUNAI_CLI_PATH"] ?? "runai",
    logLevel: logLevel as AppConfig["logLevel"],
  };
}

function resolveAuth(): AuthMode {
  const clientId = process.env["RUNAI_CLIENT_ID"];
  const clientSecret = process.env["RUNAI_CLIENT_SECRET"];

  if (clientId && clientSecret) {
    return { type: "client_credentials", clientId, clientSecret };
  }

  const token = process.env["RUNAI_API_TOKEN"];
  if (token) {
    return { type: "token", token };
  }

  throw new Error(
    "Authentication required: set RUNAI_CLIENT_ID + RUNAI_CLIENT_SECRET (recommended), " +
    "or RUNAI_API_TOKEN for static token.",
  );
}
