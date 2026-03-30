import { spawn } from "node:child_process";
import * as logger from "../utils/logger.js";

interface CliAvailability {
  readonly available: boolean;
  readonly path: string;
  readonly version?: string;
}

export async function checkCliAvailability(cliPath: string): Promise<CliAvailability> {
  try {
    const resolvedPath = await findBinary(cliPath);
    if (!resolvedPath) {
      logger.info("Run:AI CLI not found", { cliPath });
      return { available: false, path: cliPath };
    }

    const version = await getVersion(resolvedPath);
    logger.info("Run:AI CLI found", { path: resolvedPath, version });
    return { available: true, path: resolvedPath, version };
  } catch {
    logger.warn("Failed to check CLI availability", { cliPath });
    return { available: false, path: cliPath };
  }
}

async function findBinary(cliPath: string): Promise<string | null> {
  return new Promise((resolve) => {
    const proc = spawn("which", [cliPath], {
      stdio: ["ignore", "pipe", "ignore"],
    });
    let output = "";
    proc.stdout.on("data", (data: Buffer) => {
      output += data.toString();
    });
    proc.on("close", (code) => {
      if (code === 0 && output.trim()) {
        resolve(output.trim());
      } else {
        resolve(null);
      }
    });
    proc.on("error", () => resolve(null));
  });
}

async function getVersion(binaryPath: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const proc = spawn(binaryPath, ["version"], {
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 5000,
    });
    let output = "";
    proc.stdout.on("data", (data: Buffer) => {
      output += data.toString();
    });
    proc.on("close", () => {
      resolve(output.trim() || undefined);
    });
    proc.on("error", () => resolve(undefined));
  });
}
