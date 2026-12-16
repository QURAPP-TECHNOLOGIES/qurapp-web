import { createRequestId, recordWebHttpFailure } from "@/lib/telemetry";

export const apiGatewayUrl = import.meta.env.VITE_API_URL || "http://localhost:8080";

let refreshPromise: Promise<boolean> | null = null;

export async function refreshAuthToken(): Promise<boolean> {
    if (refreshPromise) {
        return refreshPromise;
    }

    refreshPromise = (async () => {
        const refreshToken = localStorage.getItem("refreshToken");
        if (!refreshToken) {
            handleAuthFailure();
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
                return true;
            } else {
                if (refreshRes.status >= 500) {
                    recordWebHttpFailure({
                        method: "POST",
                        url: `${apiGatewayUrl}/api/v1/auth/refresh-token`,
                        statusCode: refreshRes.status,
                        requestId: refreshRes.headers.get("X-Request-Id") || requestId,
                    });
                }
                handleAuthFailure();
                return false;
            }
        } catch (e) {
            console.error("Token refresh error", e);
            handleAuthFailure();
            return false;
        } finally {
            refreshPromise = null;
        }
    })();

    return refreshPromise;
}

export async function fetchWithAuth(url: string, init?: RequestInit): Promise<Response> {
    let token = localStorage.getItem("token");
    const headers = new Headers(init?.headers);
    const requestId = headers.get("X-Request-Id") || createRequestId();
    if (!headers.has("X-Request-Id")) {
        headers.set("X-Request-Id", requestId);
    }

    if (token && !headers.has("Authorization")) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    const method = (init?.method || "GET").toUpperCase();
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

export function handleAuthFailure() {
    localStorage.removeItem("token");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("role");

    // Only redirect if not already on the auth page
    if (window.location.pathname !== '/auth') {
        window.location.href = '/auth';
    }
}
