import type { AuthMode } from "../utils/config.js";
import * as logger from "../utils/logger.js";

interface TokenState {
  accessToken: string;
  expiresAt: number;
}

const REFRESH_MARGIN_MS = 60_000; // 만료 1분 전에 갱신

export class TokenManager {
  private state: TokenState | null = null;
  private refreshPromise: Promise<string> | null = null;

  constructor(
    private readonly baseUrl: string,
    private readonly auth: AuthMode,
  ) {
    if (auth.type === "token") {
      this.state = { accessToken: auth.token, expiresAt: Infinity };
    }
  }

  async getToken(): Promise<string> {
    if (this.state && Date.now() < this.state.expiresAt - REFRESH_MARGIN_MS) {
      return this.state.accessToken;
    }

    if (this.auth.type === "token") {
      return this.auth.token;
    }

    // 동시 요청 시 중복 갱신 방지
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = this.fetchToken();
    try {
      return await this.refreshPromise;
    } finally {
      this.refreshPromise = null;
    }
  }

  private async fetchToken(): Promise<string> {
    if (this.auth.type !== "client_credentials") {
      throw new Error("Cannot fetch token without client credentials");
    }

    logger.debug("Fetching new access token via client_credentials");

    const url = `${this.baseUrl}/api/v1/token`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grantType: "client_credentials",
        clientID: this.auth.clientId,
        clientSecret: this.auth.clientSecret,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Token request failed (${response.status}): ${text}`);
    }

    const data = (await response.json()) as {
      accessToken?: string;
      expiresIn?: number;
    };

    if (!data.accessToken) {
      throw new Error("Token response missing accessToken");
    }

    const expiresInMs = (data.expiresIn ?? 3600) * 1000;
    this.state = {
      accessToken: data.accessToken,
      expiresAt: Date.now() + expiresInMs,
    };

    logger.info("Access token refreshed", {
      expiresIn: data.expiresIn ?? 3600,
    });

    return data.accessToken;
  }
}
