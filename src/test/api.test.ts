import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import {
  AUTH_STORAGE_KEYS,
  apiGatewayUrl,
  clearAuthStorage,
  fetchWithAuth,
  isJwtExpired,
} from "@/lib/api";
import { server } from "./mswServer";

function encodeBase64Url(input: string): string {
  return btoa(input).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function makeJwt(payload: Record<string, unknown>): string {
  const header = encodeBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = encodeBase64Url(JSON.stringify(payload));
  return `${header}.${body}.sig`;
}

describe("api auth wrapper, idempotency, and JWT utilities", () => {
  it("inspects JWT expiration accurately with skew window", () => {
    const futureExp = Math.floor(Date.now() / 1000) + 300;
    const withinSkewExp = Math.floor(Date.now() / 1000) + 10;
    const pastExp = Math.floor(Date.now() / 1000) - 60;

    expect(isJwtExpired(makeJwt({ exp: futureExp }))).toBe(false);
    expect(isJwtExpired(makeJwt({ exp: withinSkewExp }))).toBe(true);
    expect(isJwtExpired(makeJwt({ exp: pastExp }))).toBe(true);
    expect(isJwtExpired(makeJwt({ sub: "user-1" }))).toBe(false);
    expect(isJwtExpired("not-a-jwt")).toBe(false);
  });

  it("clears only authentication keys while preserving UI preferences", () => {
    for (const key of AUTH_STORAGE_KEYS) {
      localStorage.setItem(key, "value");
    }
    localStorage.setItem("qurapp-language", "ar");
    localStorage.setItem("theme", "dark");

    clearAuthStorage();

    for (const key of AUTH_STORAGE_KEYS) {
      expect(localStorage.getItem(key)).toBeNull();
    }
    expect(localStorage.getItem("qurapp-language")).toBe("ar");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("attaches Bearer token and X-Request-Id on GET without Idempotency-Key", async () => {
    const token = makeJwt({ exp: Math.floor(Date.now() / 1000) + 600 });
    localStorage.setItem("token", token);

    let capturedAuth: string | null = null;
    let capturedRequestId: string | null = null;
    let capturedIdempotency: string | null = null;

    server.use(
      http.get(`${apiGatewayUrl}/api/v1/admin/ping`, ({ request }) => {
        capturedAuth = request.headers.get("authorization");
        capturedRequestId = request.headers.get("x-request-id");
        capturedIdempotency = request.headers.get("idempotency-key");
        return HttpResponse.json({ ok: true });
      }),
    );

    const res = await fetchWithAuth(`${apiGatewayUrl}/api/v1/admin/ping`);
    expect(res.ok).toBe(true);
    expect(capturedAuth).toBe(`Bearer ${token}`);
    expect(capturedRequestId).toBeTruthy();
    expect(capturedIdempotency).toBeNull();
  });

  it("attaches Idempotency-Key on non-auth JSON mutations unless provided or FormData", async () => {
    const token = makeJwt({ exp: Math.floor(Date.now() / 1000) + 600 });
    localStorage.setItem("token", token);

    const capturedKeys: Array<{ path: string; key: string | null }> = [];

    server.use(
      http.post(`${apiGatewayUrl}/api/v1/admin/mutations`, ({ request }) => {
        capturedKeys.push({
          path: "/mutations",
          key: request.headers.get("idempotency-key"),
        });
        return HttpResponse.json({ ok: true });
      }),
      http.post(`${apiGatewayUrl}/api/v1/auth/logout`, ({ request }) => {
        capturedKeys.push({
          path: "/auth/logout",
          key: request.headers.get("idempotency-key"),
        });
        return HttpResponse.json({ ok: true });
      }),
      http.post(`${apiGatewayUrl}/api/v1/admin/upload`, ({ request }) => {
        capturedKeys.push({
          path: "/upload",
          key: request.headers.get("idempotency-key"),
        });
        return HttpResponse.json({ ok: true });
      }),
    );

    await fetchWithAuth(`${apiGatewayUrl}/api/v1/admin/mutations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve" }),
    });

    await fetchWithAuth(`${apiGatewayUrl}/api/v1/admin/mutations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": "custom-idem-123",
      },
      body: JSON.stringify({ action: "approve" }),
    });

    await fetchWithAuth(`${apiGatewayUrl}/api/v1/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    const formData = new FormData();
    formData.set("note", "file-upload");
    await fetchWithAuth(`${apiGatewayUrl}/api/v1/admin/upload`, {
      method: "POST",
      body: formData,
    });

    expect(capturedKeys[0].key).toBeTruthy();
    expect(capturedKeys[1].key).toBe("custom-idem-123");
    expect(capturedKeys[2].key).toBeNull();
    expect(capturedKeys[3].key).toBeNull();
  });

  it("refreshes token on 401 and retries once with a fresh Bearer token and X-Request-Id", async () => {
    const staleToken = makeJwt({ exp: Math.floor(Date.now() / 1000) + 600, gen: 1 });
    const freshToken = makeJwt({ exp: Math.floor(Date.now() / 1000) + 1200, gen: 2 });

    localStorage.setItem("token", staleToken);
    localStorage.setItem("refreshToken", "refresh-token-1");

    const attempts: Array<{ auth: string | null; requestId: string | null }> = [];

    server.use(
      http.get(`${apiGatewayUrl}/api/v1/admin/protected-resource`, ({ request }) => {
        const auth = request.headers.get("authorization");
        const requestId = request.headers.get("x-request-id");
        attempts.push({ auth, requestId });

        if (auth === `Bearer ${staleToken}`) {
          return HttpResponse.json({ message: "expired" }, { status: 401 });
        }
        return HttpResponse.json({ ok: true, data: "verified" });
      }),
      http.post(`${apiGatewayUrl}/api/v1/auth/refresh-token`, () =>
        HttpResponse.json({
          accessToken: freshToken,
          refreshToken: "refresh-token-2",
          user: { role: "MODERATOR" },
        }),
      ),
    );

    const res = await fetchWithAuth(`${apiGatewayUrl}/api/v1/admin/protected-resource`);
    expect(res.status).toBe(200);
    expect(attempts).toHaveLength(2);
    expect(attempts[0].auth).toBe(`Bearer ${staleToken}`);
    expect(attempts[1].auth).toBe(`Bearer ${freshToken}`);
    expect(attempts[0].requestId).not.toBe(attempts[1].requestId);
    expect(localStorage.getItem("token")).toBe(freshToken);
    expect(localStorage.getItem("refreshToken")).toBe("refresh-token-2");
    expect(localStorage.getItem("role")).toBe("MODERATOR");
  });
});
