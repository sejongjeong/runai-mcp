import type { Result } from "../registry/types.js";
import { ok, err } from "../registry/types.js";

const ALLOWED_COMMANDS: ReadonlySet<string> = new Set([
  "workload port-forward",
  "workload exec",
  "workload attach",
  "workload logs",
  "training port-forward",
  "training exec",
  "training logs",
  "training standard port-forward",
  "training standard exec",
  "training standard logs",
  "training mpi port-forward",
  "training mpi exec",
  "training mpi logs",
  "training pytorch port-forward",
  "training pytorch exec",
  "training pytorch logs",
  "training jax port-forward",
  "training jax exec",
  "training jax logs",
  "training tensorflow port-forward",
  "training tensorflow exec",
  "training tensorflow logs",
  "training xgboost port-forward",
  "training xgboost exec",
  "training xgboost logs",
  "workspace port-forward",
  "workspace exec",
  "workspace logs",
  "inference port-forward",
  "inference exec",
  "inference logs",
  "inference standard port-forward",
  "inference standard exec",
  "inference standard logs",
  "inference distributed port-forward",
  "inference distributed exec",
  "inference distributed logs",
  "diagnostics",
  "version",
  "whoami",
]);

const DANGEROUS_CHARS = /[;|&`$(){}><\n\r]/;
const DANGEROUS_PATTERNS = [
  /^rm$/i,
  /^sudo$/i,
  /^chmod$/i,
  /^chown$/i,
  /^kill$/i,
  /^eval$/i,
  /^sh$/i,
  /^bash$/i,
];

export function validateCliArgs(args: readonly string[]): Result<readonly string[]> {
  if (args.length === 0) {
    return err("command_args must not be empty");
  }

  // Shell injection check
  for (const arg of args) {
    if (DANGEROUS_CHARS.test(arg)) {
      return err(`Dangerous character detected in argument: "${arg}"`);
    }
    for (const pattern of DANGEROUS_PATTERNS) {
      if (pattern.test(arg)) {
        return err(`Dangerous command detected: "${arg}"`);
      }
    }
  }

  // Whitelist check: try 3-word, 2-word, then 1-word prefix
  const prefixes = [
    args.slice(0, 3).join(" "),
    args.slice(0, 2).join(" "),
    args[0]!,
  ];

  for (const prefix of prefixes) {
    if (ALLOWED_COMMANDS.has(prefix)) {
      return ok(args);
    }
  }

  return err(
    `Command not allowed: "${args.slice(0, 3).join(" ")}". ` +
    `Only these CLI commands are permitted: port-forward, exec, attach, logs, diagnostics, version, whoami. ` +
    `For other operations, use search_runai_api_spec + call_runai_api instead.`,
  );
}
