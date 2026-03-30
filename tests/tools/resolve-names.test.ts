import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import {
  handleResolveNames,
  findSimilar,
  clearResolveCache,
} from "../../src/tools/resolve-names.js";

const mockHttpClient = {
  call: jest.fn(),
};

describe("handleResolveNames", () => {
  beforeEach(() => {
    mockHttpClient.call.mockReset();
    clearResolveCache();
  });

  it("should reject empty resolve array", async () => {
    const result = await handleResolveNames(mockHttpClient, { resolve: [] });
    expect(result.ok).toBe(false);
  });

  it("should reject unknown entity type", async () => {
    const result = await handleResolveNames(mockHttpClient, {
      resolve: [{ type: "unknown" as never, name: "test" }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.unresolved.length).toBe(1);
    expect(result.data.unresolved[0]!.error).toContain("Unknown entity type");
  });

  it("should resolve project using filterBy", async () => {
    mockHttpClient.call.mockResolvedValue({
      ok: true,
      data: { status: 200, data: [{ name: "my-project", id: "proj-123" }] },
    });

    const result = await handleResolveNames(mockHttpClient, {
      resolve: [{ type: "project", name: "my-project" }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.resolved.length).toBe(1);
    expect(result.data.resolved[0]!.id).toBe("proj-123");

    expect(mockHttpClient.call).toHaveBeenCalledWith(
      expect.objectContaining({
        queryParams: expect.objectContaining({
          filterBy: "name==my-project",
        }),
      }),
    );
  });

  it("should resolve cluster using client-side matching", async () => {
    mockHttpClient.call.mockResolvedValue({
      ok: true,
      data: {
        status: 200,
        data: [
          { name: "cluster-a", uuid: "uuid-a" },
          { name: "cluster-b", uuid: "uuid-b" },
        ],
      },
    });

    const result = await handleResolveNames(mockHttpClient, {
      resolve: [{ type: "cluster", name: "cluster-b" }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.resolved[0]!.id).toBe("uuid-b");
  });

  it("should use cache for repeated lookups", async () => {
    mockHttpClient.call.mockResolvedValue({
      ok: true,
      data: { status: 200, data: [{ name: "proj", id: "p1" }] },
    });

    await handleResolveNames(mockHttpClient, {
      resolve: [{ type: "project", name: "proj" }],
    });
    await handleResolveNames(mockHttpClient, {
      resolve: [{ type: "project", name: "proj" }],
    });

    // Should only call API once, second from cache
    expect(mockHttpClient.call).toHaveBeenCalledTimes(1);
  });

  it("should resolve multiple entities in one call", async () => {
    mockHttpClient.call
      .mockResolvedValueOnce({
        ok: true,
        data: { status: 200, data: [{ name: "proj", id: "p1" }] },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          status: 200,
          data: [{ name: "cluster-a", uuid: "c1" }],
        },
      });

    const result = await handleResolveNames(mockHttpClient, {
      resolve: [
        { type: "project", name: "proj" },
        { type: "cluster", name: "cluster-a" },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.resolved.length).toBe(2);
  });

  it("should suggest similar names on no match", async () => {
    mockHttpClient.call
      .mockResolvedValueOnce({
        ok: true,
        data: { status: 200, data: [] },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          status: 200,
          data: [
            { name: "my-project", id: "p1" },
            { name: "my-proj", id: "p2" },
            { name: "other", id: "p3" },
          ],
        },
      });

    const result = await handleResolveNames(mockHttpClient, {
      resolve: [{ type: "project", name: "my-prject" }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.unresolved.length).toBe(1);
    expect(result.data.unresolved[0]!.suggestions).toBeDefined();
    expect(result.data.unresolved[0]!.suggestions!.length).toBeGreaterThan(0);
  });
});

describe("findSimilar", () => {
  it("should rank exact match first", () => {
    const result = findSimilar("alpha", ["beta", "alpha", "gamma"], 3);
    expect(result[0]).toBe("alpha");
  });

  it("should find close matches", () => {
    const result = findSimilar("projet", ["project", "department", "cluster"], 2);
    expect(result[0]).toBe("project");
  });

  it("should limit results", () => {
    const result = findSimilar("a", ["aa", "ab", "ac", "ad"], 2);
    expect(result.length).toBe(2);
  });
});
