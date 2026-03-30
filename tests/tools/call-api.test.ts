import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import { join } from "node:path";
import { buildRegistry } from "../../src/registry/builder.js";
import { BM25Index } from "../../src/search/bm25.js";
import { handleCallApi } from "../../src/tools/call-api.js";

const SPEC_PATH = join(process.cwd(), "spec", "saas-latest.yaml");

const mockHttpClient = {
  call: jest.fn(),
};

describe("handleCallApi", () => {
  const registryResult = buildRegistry(SPEC_PATH);
  if (!registryResult.ok) throw new Error(registryResult.error);
  const index = new BM25Index(registryResult.data);

  beforeEach(() => {
    mockHttpClient.call.mockReset();
    mockHttpClient.call.mockResolvedValue({
      ok: true,
      data: { status: 200, data: { id: "123" } },
    });
  });

  it("should reject empty method", async () => {
    const result = await handleCallApi(index, mockHttpClient, {
      method: "",
      path: "/api/v1/clusters",
    });
    expect(result.ok).toBe(false);
  });

  it("should reject invalid HTTP method", async () => {
    const result = await handleCallApi(index, mockHttpClient, {
      method: "INVALID",
      path: "/api/v1/clusters",
    });
    expect(result.ok).toBe(false);
  });

  it("should execute GET without confirmation", async () => {
    const result = await handleCallApi(index, mockHttpClient, {
      method: "GET",
      path: "/api/v1/clusters",
    });
    expect(result.ok).toBe(true);
    expect(mockHttpClient.call).toHaveBeenCalledTimes(1);
  });

  it("should execute POST without confirmation", async () => {
    const result = await handleCallApi(index, mockHttpClient, {
      method: "POST",
      path: "/api/v1/workloads/trainings",
      payload: { name: "test" },
    });
    expect(result.ok).toBe(true);
    expect(mockHttpClient.call).toHaveBeenCalledTimes(1);
  });

  it("should block DELETE without confirm_destructive", async () => {
    const result = await handleCallApi(index, mockHttpClient, {
      method: "DELETE",
      path: "/api/v1/clusters/abc",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("destructive");
    }
    expect(mockHttpClient.call).not.toHaveBeenCalled();
  });

  it("should allow DELETE with confirm_destructive: true", async () => {
    const result = await handleCallApi(index, mockHttpClient, {
      method: "DELETE",
      path: "/api/v1/clusters/abc",
      confirm_destructive: true,
    });
    expect(result.ok).toBe(true);
    expect(mockHttpClient.call).toHaveBeenCalledTimes(1);
  });

  it("should pass pathParams to httpClient", async () => {
    await handleCallApi(index, mockHttpClient, {
      method: "GET",
      path: "/api/v1/clusters/{clusterUuid}",
      pathParams: { clusterUuid: "abc-123" },
    });
    expect(mockHttpClient.call).toHaveBeenCalledWith(
      expect.objectContaining({
        pathParams: { clusterUuid: "abc-123" },
      }),
    );
  });

  it("should pass queryParams to httpClient", async () => {
    await handleCallApi(index, mockHttpClient, {
      method: "GET",
      path: "/api/v1/clusters",
      queryParams: { limit: "10" },
    });
    expect(mockHttpClient.call).toHaveBeenCalledWith(
      expect.objectContaining({
        queryParams: { limit: "10" },
      }),
    );
  });
});
