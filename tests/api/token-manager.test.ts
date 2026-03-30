import { jest, describe, it, expect, beforeEach, afterEach } from "@jest/globals";
import { TokenManager } from "../../src/api/token-manager.js";

describe("TokenManager", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("should return static token immediately", async () => {
    const tm = new TokenManager("https://app.run.ai", {
      type: "token",
      token: "static-jwt",
    });
    const token = await tm.getToken();
    expect(token).toBe("static-jwt");
  });

  it("should fetch token via client_credentials on first call", async () => {
    const mockFetch = jest.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({ accessToken: "new-jwt", expiresIn: 3600 }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    globalThis.fetch = mockFetch;

    const tm = new TokenManager("https://app.run.ai", {
      type: "client_credentials",
      clientId: "cid",
      clientSecret: "csecret",
    });

    const token = await tm.getToken();
    expect(token).toBe("new-jwt");
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Verify request body
    const callArgs = mockFetch.mock.calls[0]!;
    const body = JSON.parse(callArgs[1]!.body as string);
    expect(body.grantType).toBe("client_credentials");
    expect(body.clientID).toBe("cid");
    expect(body.clientSecret).toBe("csecret");
  });

  it("should reuse cached token on subsequent calls", async () => {
    const mockFetch = jest.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({ accessToken: "cached-jwt", expiresIn: 3600 }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    globalThis.fetch = mockFetch;

    const tm = new TokenManager("https://app.run.ai", {
      type: "client_credentials",
      clientId: "cid",
      clientSecret: "csecret",
    });

    await tm.getToken();
    await tm.getToken();
    await tm.getToken();

    // Should only fetch once
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("should throw on failed token request", async () => {
    const mockFetch = jest.fn<typeof fetch>().mockResolvedValue(
      new Response("Unauthorized", { status: 401 }),
    );
    globalThis.fetch = mockFetch;

    const tm = new TokenManager("https://app.run.ai", {
      type: "client_credentials",
      clientId: "bad-id",
      clientSecret: "bad-secret",
    });

    await expect(tm.getToken()).rejects.toThrow("Token request failed (401)");
  });

  it("should deduplicate concurrent token fetches", async () => {
    let resolvePromise: (value: Response) => void;
    const mockFetch = jest.fn<typeof fetch>().mockImplementation(
      () => new Promise<Response>((resolve) => { resolvePromise = resolve; }),
    );
    globalThis.fetch = mockFetch;

    const tm = new TokenManager("https://app.run.ai", {
      type: "client_credentials",
      clientId: "cid",
      clientSecret: "csecret",
    });

    // Fire 3 concurrent calls
    const p1 = tm.getToken();
    const p2 = tm.getToken();
    const p3 = tm.getToken();

    // Resolve the single fetch
    resolvePromise!(
      new Response(
        JSON.stringify({ accessToken: "dedup-jwt", expiresIn: 3600 }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const [t1, t2, t3] = await Promise.all([p1, p2, p3]);
    expect(t1).toBe("dedup-jwt");
    expect(t2).toBe("dedup-jwt");
    expect(t3).toBe("dedup-jwt");

    // Only one actual fetch
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
