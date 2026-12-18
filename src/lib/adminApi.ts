import { apiGatewayUrl, fetchWithAuth } from "@/lib/api";

export class AdminApiError extends Error {
  status: number;
  code?: string;
  requestId?: string | null;

  constructor(
    message: string,
    status: number,
    options?: { code?: string; requestId?: string | null },
  ) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = options?.code;
    this.requestId = options?.requestId;
  }
}

export interface AdminRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  params?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

function buildUrl(
  path: string,
  params?: Record<string, string | number | boolean | null | undefined>,
): string {
  const base = path.startsWith("http") ? path : `${apiGatewayUrl}${path}`;
  if (!params) return base;
  const search = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val === undefined || val === null || val === "") continue;
    search.set(key, String(val));
  }
  const qs = search.toString();
  if (!qs) return base;
  return base.includes("?") ? `${base}&${qs}` : `${base}?${qs}`;
}

export async function adminRequest<T = unknown>(
  path: string,
  options: AdminRequestOptions = {},
): Promise<T> {
  const method = options.method || "GET";
  const url = buildUrl(path, options.params);
  const headers = new Headers(options.headers);

  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    if (
      typeof FormData !== "undefined" &&
      options.body instanceof FormData
    ) {
      body = options.body;
    } else if (
      typeof Blob !== "undefined" &&
      options.body instanceof Blob
    ) {
      body = options.body;
    } else if (typeof options.body === "string") {
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      body = options.body;
    } else {
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      body = JSON.stringify(options.body);
    }
  }

  const res = await fetchWithAuth(url, {
    method,
    headers,
    body,
    signal: options.signal,
  });

  const requestId = res.headers.get("X-Request-Id");

  if (!res.ok) {
    const errPayload = (await res.json().catch(() => ({}))) as {
      message?: string;
      error?: string;
      code?: string;
    };
    const msg =
      errPayload.message ||
      errPayload.error ||
      `Request failed with HTTP ${res.status}`;
    throw new AdminApiError(msg, res.status, {
      code: errPayload.code || errPayload.error,
      requestId,
    });
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return (await res.json()) as T;
  }

  const text = await res.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}

export function adminGet<T = unknown>(
  path: string,
  params?: Record<string, string | number | boolean | null | undefined>,
  signal?: AbortSignal,
): Promise<T> {
  return adminRequest<T>(path, { method: "GET", params, signal });
}

export function adminPost<T = unknown>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  return adminRequest<T>(path, { method: "POST", body, signal });
}

export function adminPut<T = unknown>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  return adminRequest<T>(path, { method: "PUT", body, signal });
}

export function adminPatch<T = unknown>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  return adminRequest<T>(path, { method: "PATCH", body, signal });
}

export function adminDelete<T = unknown>(
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  return adminRequest<T>(path, { method: "DELETE", signal });
}

export const adminQueryKeys = {
  all: ["admin"] as const,
  auditLogs: (filters?: Record<string, unknown>) =>
    ["admin", "audit-logs", filters ?? {}] as const,
  reports: (filters?: Record<string, unknown>) =>
    ["admin", "reports", filters ?? {}] as const,
  reportStats: () => ["admin", "report-stats"] as const,
  roomsOverview: () => ["admin", "rooms-overview"] as const,
  rooms: (filters?: Record<string, unknown>) =>
    ["admin", "rooms", filters ?? {}] as const,
  donations: (filters?: Record<string, unknown>) =>
    ["admin", "donations", filters ?? {}] as const,
  donationAnalytics: (period: string, region: string) =>
    ["admin", "donation-analytics", { period, region }] as const,
  quraiTelemetry: () => ["admin", "qurai-telemetry"] as const,
  contactInquiries: () => ["admin", "contact-inquiries"] as const,
  waitlist: () => ["admin", "waitlist"] as const,
  hisnulConfig: () => ["admin", "hisnul-config"] as const,
  hisnulFeedback: () => ["admin", "hisnul-feedback"] as const,
  hisnulAudio: () => ["admin", "hisnul-audio"] as const,
  banners: (filters?: Record<string, unknown>) =>
    ["admin", "banners", filters ?? {}] as const,
  quranAssets: (filters?: Record<string, unknown>) =>
    ["admin", "quran-assets", filters ?? {}] as const,
  gallery: (isGallery: boolean) => ["admin", "gallery", { isGallery }] as const,
  users: (filters?: Record<string, unknown>) =>
    ["admin", "users", filters ?? {}] as const,
  userDetail: (userId: string) => ["admin", "user-detail", userId] as const,
  scholarVerifications: (filters?: Record<string, unknown>) =>
    ["admin", "scholar-verifications", filters ?? {}] as const,
};
