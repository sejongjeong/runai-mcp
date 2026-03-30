import { spawn } from "node:child_process";
import type { Result } from "../registry/types.js";
import { ok, err } from "../registry/types.js";
import { validateCliArgs } from "./validator.js";
import * as logger from "../utils/logger.js";

interface CliOutput {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

const MAX_OUTPUT_LENGTH = 50_000;

export async function runCli(
  cliPath: string,
  args: readonly string[],
  timeoutSeconds: number = 30,
): Promise<Result<CliOutput>> {
  const validation = validateCliArgs(args);
  if (!validation.ok) {
    return err(validation.error);
  }

  logger.debug("Executing CLI command", { cliPath, args });

  return new Promise((resolve) => {
    const timeoutMs = timeoutSeconds > 0 ? timeoutSeconds * 1000 : undefined;

    const proc = spawn(cliPath, [...args], {
      stdio: ["ignore", "pipe", "pipe"],
      timeout: timeoutMs,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data: Buffer) => {
      stdout += data.toString();
      if (stdout.length > MAX_OUTPUT_LENGTH) {
        stdout = stdout.slice(0, MAX_OUTPUT_LENGTH) + "\n...[output truncated]";
        proc.kill("SIGTERM");
      }
    });

    proc.stderr.on("data", (data: Buffer) => {
      stderr += data.toString();
      if (stderr.length > MAX_OUTPUT_LENGTH) {
        stderr = stderr.slice(0, MAX_OUTPUT_LENGTH) + "\n...[output truncated]";
      }
    });

    proc.on("close", (code) => {
      resolve(ok({
        exitCode: code ?? 1,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
      }));
    });

    proc.on("error", (e) => {
      resolve(err(`CLI execution failed: ${e.message}`));
    });
  });
}
