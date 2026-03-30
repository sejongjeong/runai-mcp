import { join } from "node:path";
import { buildRegistry } from "../../src/registry/builder.js";
import { BM25Index } from "../../src/search/bm25.js";

const SPEC_PATH = join(process.cwd(), "spec", "saas-latest.yaml");

describe("BM25Index", () => {
  const registryResult = buildRegistry(SPEC_PATH);
  if (!registryResult.ok) throw new Error(registryResult.error);

  const index = new BM25Index(registryResult.data);

  it("should index all operations", () => {
    expect(index.size).toBeGreaterThan(400);
  });

  it("should find create training with 'create training' query", () => {
    const results = index.search("create training");
    expect(results.length).toBeGreaterThan(0);
    const top = results[0]!;
    const op = index.getOperation(top.key);
    expect(op).toBeDefined();
    expect(op!.operationId).toMatch(/create/i);
    // Top results should include training-related operations
    const topOps = results.slice(0, 5).map((r) => index.getOperation(r.key)!.operationId);
    const hasTraining = topOps.some((id) => id.includes("training"));
    expect(hasTraining).toBe(true);
  });

  it("should find workloads with 'submit job' query via synonyms", () => {
    const results = index.search("submit job");
    expect(results.length).toBeGreaterThan(0);
    // "submit" → "create", "job" → "workload" via synonyms
    const operationIds = results.map((r) => index.getOperation(r.key)!.operationId);
    const hasWorkloadOrTraining = operationIds.some(
      (id) => id.includes("workload") || id.includes("training"),
    );
    expect(hasWorkloadOrTraining).toBe(true);
  });

  it("should find cluster operations with 'list clusters' query", () => {
    const results = index.search("list clusters");
    expect(results.length).toBeGreaterThan(0);
    const topOps = results.slice(0, 5).map((r) => index.getOperation(r.key)!);
    const hasCluster = topOps.some((op) => op.path.includes("cluster"));
    expect(hasCluster).toBe(true);
  });

  it("should find project operations with 'create project' query", () => {
    const results = index.search("create project");
    expect(results.length).toBeGreaterThan(0);
    const topOps = results.slice(0, 5).map((r) => index.getOperation(r.key)!);
    const hasProject = topOps.some((op) => op.path.includes("project"));
    expect(hasProject).toBe(true);
  });

  it("should return empty for nonsense query", () => {
    const results = index.search("xyzzy12345nonexistent");
    expect(results.length).toBe(0);
  });

  it("should respect limit parameter", () => {
    const results = index.search("workload", 3);
    expect(results.length).toBeLessThanOrEqual(3);
  });

  it("should find GPU-related operations with 'gpu' query", () => {
    const results = index.search("gpu metrics");
    expect(results.length).toBeGreaterThan(0);
  });

  it("should find delete operations with 'remove cluster' query", () => {
    const results = index.search("remove cluster");
    expect(results.length).toBeGreaterThan(0);
    // "remove" → "delete" via synonyms
    const topOps = results.slice(0, 5).map((r) => index.getOperation(r.key)!);
    const hasDeleteCluster = topOps.some(
      (op) => op.method === "DELETE" && op.path.includes("cluster"),
    );
    expect(hasDeleteCluster).toBe(true);
  });

  it("should handle empty query gracefully", () => {
    const results = index.search("");
    expect(results.length).toBe(0);
  });
});
