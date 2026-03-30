export interface AppConfig {
  readonly apiBaseUrl: string;
  readonly apiToken: string;
  readonly cliPath: string;
  readonly logLevel: "debug" | "info" | "warn" | "error";
}

export function loadConfig(): AppConfig {
  const apiBaseUrl = process.env["RUNAI_API_BASE_URL"];
  const apiToken = process.env["RUNAI_API_TOKEN"];

  if (!apiBaseUrl) {
    throw new Error("RUNAI_API_BASE_URL environment variable is required");
  }
  if (!apiToken) {
    throw new Error("RUNAI_API_TOKEN environment variable is required");
  }

  const logLevel = process.env["LOG_LEVEL"] ?? "info";
  if (!["debug", "info", "warn", "error"].includes(logLevel)) {
    throw new Error(`Invalid LOG_LEVEL: ${logLevel}`);
  }

  return {
    apiBaseUrl: apiBaseUrl.replace(/\/+$/, ""),
    apiToken,
    cliPath: process.env["RUNAI_CLI_PATH"] ?? "runai",
    logLevel: logLevel as AppConfig["logLevel"],
  };
}
