import { validateCliArgs } from "../../src/cli/validator.js";

describe("validateCliArgs", () => {
  // Allowed commands
  it("should allow 'training logs'", () => {
    const result = validateCliArgs(["training", "logs", "--tail", "100"]);
    expect(result.ok).toBe(true);
  });

  it("should allow 'workload exec'", () => {
    const result = validateCliArgs(["workload", "exec", "my-workload", "--", "nvidia-smi"]);
    expect(result.ok).toBe(true);
  });

  it("should allow 'workload port-forward'", () => {
    const result = validateCliArgs(["workload", "port-forward", "my-wl", "--port", "8080"]);
    expect(result.ok).toBe(true);
  });

  it("should allow 'diagnostics'", () => {
    const result = validateCliArgs(["diagnostics"]);
    expect(result.ok).toBe(true);
  });

  it("should allow 'version'", () => {
    const result = validateCliArgs(["version"]);
    expect(result.ok).toBe(true);
  });

  it("should allow 'training pytorch exec'", () => {
    const result = validateCliArgs(["training", "pytorch", "exec", "my-job"]);
    expect(result.ok).toBe(true);
  });

  // Blocked commands
  it("should reject 'training submit' (use API instead)", () => {
    const result = validateCliArgs(["training", "submit"]);
    expect(result.ok).toBe(false);
  });

  it("should reject 'project list' (use API instead)", () => {
    const result = validateCliArgs(["project", "list"]);
    expect(result.ok).toBe(false);
  });

  it("should reject empty args", () => {
    const result = validateCliArgs([]);
    expect(result.ok).toBe(false);
  });

  // Shell injection
  it("should reject args with semicolon", () => {
    const result = validateCliArgs(["training", "logs", "; rm -rf /"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Dangerous character");
  });

  it("should reject args with pipe", () => {
    const result = validateCliArgs(["training", "logs", "| cat /etc/passwd"]);
    expect(result.ok).toBe(false);
  });

  it("should reject args with backticks", () => {
    const result = validateCliArgs(["training", "exec", "`whoami`"]);
    expect(result.ok).toBe(false);
  });

  it("should reject args with $() substitution", () => {
    const result = validateCliArgs(["training", "exec", "$(id)"]);
    expect(result.ok).toBe(false);
  });

  it("should reject sudo", () => {
    const result = validateCliArgs(["sudo", "runai", "version"]);
    expect(result.ok).toBe(false);
  });

  it("should reject rm", () => {
    const result = validateCliArgs(["rm", "-rf", "/"]);
    expect(result.ok).toBe(false);
  });
});
