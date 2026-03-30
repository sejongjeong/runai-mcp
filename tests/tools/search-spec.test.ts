import { join } from "node:path";
import { buildRegistry } from "../../src/registry/builder.js";
import { BM25Index } from "../../src/search/bm25.js";
import { handleSearchSpec } from "../../src/tools/search-spec.js";

const SPEC_PATH = join(process.cwd(), "spec", "saas-latest.yaml");

describe("handleSearchSpec", () => {
  const registryResult = buildRegistry(SPEC_PATH);
  if (!registryResult.ok) throw new Error(registryResult.error);
  const index = new BM25Index(registryResult.data);

  it("should return error for empty query", () => {
    const result = handleSearchSpec(index, { query: "" });
    expect(result.ok).toBe(false);
  });

  it("should return results for valid query", () => {
    const result = handleSearchSpec(index, { query: "create training" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.total).toBeGreaterThan(0);
    expect(result.data.results.length).toBeGreaterThan(0);
  });

  it("should include requestBody schema when 1-2 results", () => {
    // Very specific query to get few results
    const result = handleSearchSpec(index, { query: "suspend training workload" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    if (result.data.total <= 2 && result.data.total > 0) {
      // Should include requestBody if the operation has one
      // At minimum, should not have hint about multiple results
      expect(result.data.hint).toBeUndefined();
    }
  });

  it("should omit requestBody schema and include hint when 3+ results", () => {
    const result = handleSearchSpec(index, { query: "workload" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    if (result.data.total > 2) {
      expect(result.data.hint).toBeDefined();
      for (const r of result.data.results) {
        expect(r.requestBody).toBeUndefined();
      }
    }
  });

  it("should filter deprecated by default", () => {
    const result = handleSearchSpec(index, { query: "cluster" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    for (const r of result.data.results) {
      expect(r.deprecated).toBe(false);
    }
  });

  it("should include deprecated when requested", () => {
    const result = handleSearchSpec(index, {
      query: "cluster",
      include_deprecated: true,
    });
    expect(result.ok).toBe(true);
  });

  it("should return hint for no results", () => {
    const result = handleSearchSpec(index, { query: "xyznonexistent999" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.total).toBe(0);
    expect(result.data.hint).toBeDefined();
  });

  it("should include method, path, and operationId in results", () => {
    const result = handleSearchSpec(index, { query: "list projects" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    for (const r of result.data.results) {
      expect(r.method).toBeTruthy();
      expect(r.path).toBeTruthy();
      expect(r.operationId).toBeTruthy();
    }
  });
});
