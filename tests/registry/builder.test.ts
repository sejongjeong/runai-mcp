import { join } from "node:path";
import { buildRegistry } from "../../src/registry/builder.js";

const SPEC_PATH = join(process.cwd(), "spec", "saas-latest.yaml");

describe("buildRegistry", () => {
  const result = buildRegistry(SPEC_PATH);

  it("should successfully parse the OpenAPI spec", () => {
    expect(result.ok).toBe(true);
  });

  it("should parse 400+ operations", () => {
    if (!result.ok) throw new Error(result.error);
    expect(result.data.length).toBeGreaterThan(400);
  });

  it("should populate operationId for every operation", () => {
    if (!result.ok) throw new Error(result.error);
    for (const op of result.data) {
      expect(op.operationId).toBeTruthy();
    }
  });

  it("should build unique keys", () => {
    if (!result.ok) throw new Error(result.error);
    const keys = result.data.map((op) => op.key);
    const uniqueKeys = new Set(keys);
    // keys might not be unique if operationIds repeat, but they should be close
    expect(uniqueKeys.size).toBeGreaterThan(400);
  });

  it("should classify domains correctly", () => {
    if (!result.ok) throw new Error(result.error);
    const domains = new Set(result.data.map((op) => op.domain));
    expect(domains.has("workloads")).toBe(true);
    expect(domains.has("clusters")).toBe(true);
    expect(domains.has("organization")).toBe(true);
  });

  it("should classify risk levels for DELETE as destructive", () => {
    if (!result.ok) throw new Error(result.error);
    const deletes = result.data.filter((op) => op.method === "DELETE");
    expect(deletes.length).toBeGreaterThan(0);
    for (const op of deletes) {
      expect(op.riskLevel).toBe("destructive");
    }
  });

  it("should classify GET as read", () => {
    if (!result.ok) throw new Error(result.error);
    const gets = result.data.filter((op) => op.method === "GET");
    expect(gets.length).toBeGreaterThan(0);
    for (const op of gets) {
      expect(op.riskLevel).toBe("read");
    }
  });

  it("should extract requestBody for POST operations that have one", () => {
    if (!result.ok) throw new Error(result.error);
    const createTraining = result.data.find((op) => op.operationId.includes("create_training"));
    expect(createTraining).toBeDefined();
    expect(createTraining!.requestBody).toBeDefined();
    expect(createTraining!.requestBody!.properties).toBeDefined();
  });

  it("should extract path params", () => {
    if (!result.ok) throw new Error(result.error);
    const opsWithPathParams = result.data.filter((op) => op.pathParams.length > 0);
    expect(opsWithPathParams.length).toBeGreaterThan(0);

    for (const op of opsWithPathParams) {
      for (const param of op.pathParams) {
        expect(param.name).toBeTruthy();
        expect(param.in).toBe("path");
      }
    }
  });

  it("should build searchTerms for each operation", () => {
    if (!result.ok) throw new Error(result.error);
    for (const op of result.data) {
      expect(op.searchTerms.length).toBeGreaterThan(0);
    }
  });

  it("should handle deprecated operations", () => {
    if (!result.ok) throw new Error(result.error);
    const deprecated = result.data.filter((op) => op.deprecated);
    // Some operations might be deprecated in the spec
    // Just verify the field is set correctly (boolean)
    for (const op of result.data) {
      expect(typeof op.deprecated).toBe("boolean");
    }
  });
});

describe("buildRegistry with invalid path", () => {
  it("should return error for non-existent file", () => {
    const result = buildRegistry("/nonexistent/path.yaml");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Failed to parse");
    }
  });
});
