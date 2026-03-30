import { resolvePath, buildQueryString } from "../../src/api/path-resolver.js";

describe("resolvePath", () => {
  it("should replace path parameters", () => {
    const result = resolvePath("/api/v1/clusters/{clusterUuid}", {
      clusterUuid: "abc-123",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/api/v1/clusters/abc-123");
    }
  });

  it("should URL-encode path parameters", () => {
    const result = resolvePath("/api/v1/clusters/{clusterUuid}", {
      clusterUuid: "abc/def",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/api/v1/clusters/abc%2Fdef");
    }
  });

  it("should return error for missing path parameter", () => {
    const result = resolvePath("/api/v1/clusters/{clusterUuid}", {});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("clusterUuid");
    }
  });

  it("should handle multiple path parameters", () => {
    const result = resolvePath(
      "/api/v1/clusters/{clusterUuid}/nodes/{nodeId}",
      { clusterUuid: "c1", nodeId: "n1" },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/api/v1/clusters/c1/nodes/n1");
    }
  });

  it("should handle path without parameters", () => {
    const result = resolvePath("/api/v1/clusters", {});
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe("/api/v1/clusters");
    }
  });
});

describe("buildQueryString", () => {
  it("should build query string from params", () => {
    const qs = buildQueryString({ limit: "10", offset: "0" });
    expect(qs).toContain("limit=10");
    expect(qs).toContain("offset=0");
    expect(qs.startsWith("?")).toBe(true);
  });

  it("should return empty string for no params", () => {
    expect(buildQueryString({})).toBe("");
  });

  it("should skip empty values", () => {
    const qs = buildQueryString({ limit: "10", offset: "" });
    expect(qs).toContain("limit=10");
    expect(qs).not.toContain("offset");
  });
});
