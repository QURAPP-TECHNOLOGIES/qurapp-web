import { createRequestId, recordWebHttpFailure } from "@/lib/telemetry";

export const apiGatewayUrl = import.meta.env.VITE_API_URL || "http://localhost:8080";

export const AUTH_STORAGE_KEYS = [
  "token",
  "refreshToken",
  "role",
  "roles",
  "adminUser",
] as const;

export const TRUSTED_DEVICE_STORAGE_KEY = "qurapp_admin_trusted_device";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

let refreshPromise: Promise<boolean> | null = null;

export function clearAuthStorage(): void {
  for (const key of AUTH_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }
}

/**
 * Inspects JWT `exp` claim solely for proactive client refresh timing.
 * Never used as an authorization check (signatures are always verified server-side).
 */
export function isJwtExpired(token: string, skewSeconds = 30): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    if (typeof payload.exp !== "number") return false;
    return payload.exp * 1000 <= Date.now() + skewSeconds * 1000;
  } catch {
    return false;
  }
}

function shouldAttachIdempotencyKey(url: string, method: string, body?: BodyInit | null): boolean {
  if (!MUTATING_METHODS.has(method)) return false;
  if (url.includes("/api/v1/auth/")) return false;
  if (typeof FormData !== "undefined" && body instanceof FormData) return false;
  if (typeof Blob !== "undefined" && body instanceof Blob) return false;
  return true;
}

export async function refreshAuthToken(): Promise<boolean> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const refreshToken = localStorage.getItem("refreshToken");
    if (!refreshToken) {
      handleAuthFailure("expired");
      return false;
    }

    const requestId = createRequestId();
    try {
      const refreshRes = await fetch(`${apiGatewayUrl}/api/v1/auth/refresh-token`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Request-Id": requestId,
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (refreshRes.ok) {
        const data = await refreshRes.json();
        if (data.accessToken) localStorage.setItem("token", data.accessToken);
        if (data.refreshToken) localStorage.setItem("refreshToken", data.refreshToken);
        if (data.user?.role) localStorage.setItem("role", String(data.user.role));
        if (Array.isArray(data.user?.roles)) {
          localStorage.setItem("roles", JSON.stringify(data.user.roles));
        }
        return true;
      }

      if (refreshRes.status >= 500) {
        recordWebHttpFailure({
          method: "POST",
          url: `${apiGatewayUrl}/api/v1/auth/refresh-token`,
          statusCode: refreshRes.status,
          requestId: refreshRes.headers.get("X-Request-Id") || requestId,
        });
      }
      handleAuthFailure("expired");
      return false;
    } catch (e) {
      console.error("Token refresh error", e);
      handleAuthFailure("expired");
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function fetchWithAuth(url: string, init?: RequestInit): Promise<Response> {
  let token = localStorage.getItem("token");

  if (token && isJwtExpired(token)) {
    const refreshed = await refreshAuthToken();
    if (refreshed) {
      token = localStorage.getItem("token");
    }
  }

  const headers = new Headers(init?.headers);
  const requestId = headers.get("X-Request-Id") || createRequestId();
  if (!headers.has("X-Request-Id")) {
    headers.set("X-Request-Id", requestId);
  }

  const method = (init?.method || "GET").toUpperCase();
  if (
    shouldAttachIdempotencyKey(url, method, init?.body) &&
    !headers.has("Idempotency-Key")
  ) {
    headers.set("Idempotency-Key", createRequestId());
  }

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response = await fetch(url, { ...init, headers });

  if (response.status === 401) {
    const refreshed = await refreshAuthToken();
    if (refreshed) {
      token = localStorage.getItem("token");
      if (token) headers.set("Authorization", `Bearer ${token}`);
      headers.set("X-Request-Id", createRequestId());
      response = await fetch(url, { ...init, headers });
    }
  }

  if (response.status >= 500) {
    recordWebHttpFailure({
      method,
      url,
      statusCode: response.status,
      requestId: response.headers.get("X-Request-Id") || headers.get("X-Request-Id"),
    });
  }

  return response;
}

export function handleAuthFailure(reason?: string): void {
  clearAuthStorage();

  if (window.location.pathname !== "/auth") {
    const params = new URLSearchParams();
    if (reason) {
      params.set("reason", reason);
    }
    const currentPath = `${window.location.pathname}${window.location.search}`;
    if (currentPath.startsWith("/dashboard")) {
      params.set("next", currentPath);
    }
    const qs = params.toString();
    window.location.href = qs ? `/auth?${qs}` : "/auth";
  }
}
