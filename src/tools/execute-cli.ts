import type { Result } from "../registry/types.js";
import { err } from "../registry/types.js";
import { runCli } from "../cli/runner.js";

interface ExecuteCliInput {
  readonly command_args: readonly string[];
  readonly timeout_seconds?: number;
}

interface CliAvailability {
  readonly available: boolean;
  readonly path: string;
}

export async function handleExecuteCli(
  cliStatus: CliAvailability,
  input: ExecuteCliInput,
): Promise<Result<{ exitCode: number; stdout: string; stderr: string }>> {
  if (!cliStatus.available) {
    return err(
      "Run:AI CLI is not available on this system. " +
      "Install it or set RUNAI_CLI_PATH. " +
      "For API-based operations, use search_runai_api_spec + call_runai_api instead.",
    );
  }

  if (!input.command_args || input.command_args.length === 0) {
    return err("command_args is required and must not be empty");
  }

  return runCli(
    cliStatus.path,
    input.command_args,
    input.timeout_seconds ?? 30,
  );
}
