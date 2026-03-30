const LOG_LEVELS = { debug: 0, info: 1, warn: 2, error: 3 } as const;

let currentLevel: keyof typeof LOG_LEVELS = "info";

export function setLogLevel(level: keyof typeof LOG_LEVELS): void {
  currentLevel = level;
}

function shouldLog(level: keyof typeof LOG_LEVELS): boolean {
  return LOG_LEVELS[level] >= LOG_LEVELS[currentLevel];
}

function formatMessage(level: string, message: string, meta?: Record<string, unknown>): string {
  const timestamp = new Date().toISOString();
  const base = `[${timestamp}] ${level.toUpperCase()}: ${message}`;
  return meta ? `${base} ${JSON.stringify(meta)}` : base;
}

export function debug(message: string, meta?: Record<string, unknown>): void {
  if (shouldLog("debug")) {
    process.stderr.write(formatMessage("debug", message, meta) + "\n");
  }
}

export function info(message: string, meta?: Record<string, unknown>): void {
  if (shouldLog("info")) {
    process.stderr.write(formatMessage("info", message, meta) + "\n");
  }
}

export function warn(message: string, meta?: Record<string, unknown>): void {
  if (shouldLog("warn")) {
    process.stderr.write(formatMessage("warn", message, meta) + "\n");
  }
}

export function error(message: string, meta?: Record<string, unknown>): void {
  if (shouldLog("error")) {
    process.stderr.write(formatMessage("error", message, meta) + "\n");
  }
}
