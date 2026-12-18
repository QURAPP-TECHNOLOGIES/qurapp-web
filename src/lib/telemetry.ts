import * as Sentry from "@sentry/react";

const UUID_PATTERN =
  /\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/g;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;
const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_PATTERN = /(?<!\w)\+?\d[\d\s\-().]{7,}\d(?!\w)/g;
const SECRET_PAIR_PATTERN =
  /\b(otp|verification_code|pin|password|passwd|secret|access_token|refresh_token|id_token|api_key)\b([\s"'=:]+)([^\s,"}'']+)/gi;

const SENSITIVE_KEYS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "x-auth-token",
  "proxy-authorization",
  "password",
  "passwd",
  "otp",
  "verification_code",
  "pin",
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "secret",
  "phone",
  "phone_number",
  "email",
]);

let telemetryInitialized = false;

function scrubSpan(segment: string): string {
  return segment
    .replace(BEARER_PATTERN, "Bearer [REDACTED]")
    .replace(JWT_PATTERN, "[REDACTED_JWT]")
    .replace(EMAIL_PATTERN, "[REDACTED_EMAIL]")
    .replace(PHONE_PATTERN, "[REDACTED_PHONE]")
    .replace(SECRET_PAIR_PATTERN, "$1$2[REDACTED]");
}

function isSensitiveKey(key: string): boolean {
  const normalized = key.trim().toLowerCase();
  return (
    SENSITIVE_KEYS.has(normalized) ||
    normalized.includes("password") ||
    normalized.includes("token") ||
    normalized.includes("secret") ||
    normalized.includes("otp")
  );
}

/**
 * Redacts JWTs, Bearer credentials, emails, phone numbers, and secret fields
 * while leaving UUID correlation IDs intact.
 */
export function scrubSensitiveText(value: string): string {
  if (!value) return value;
  const matches = Array.from(value.matchAll(UUID_PATTERN));
  if (matches.length === 0) {
    return scrubSpan(value);
  }
  let out = "";
  let cursor = 0;
  for (const match of matches) {
    const start = match.index ?? 0;
    if (start > cursor) {
      out += scrubSpan(value.slice(cursor, start));
    }
    out += match[0];
    cursor = start + match[0].length;
  }
  if (cursor < value.length) {
    out += scrubSpan(value.slice(cursor));
  }
  return out;
}

export function scrubHeaders(
  headers?: Record<string, string>,
): Record<string, string> | undefined {
  if (!headers) return headers;
  const sanitized: Record<string, string> = {};
  for (const [key, val] of Object.entries(headers)) {
    sanitized[key] = isSensitiveKey(key) ? "[REDACTED]" : scrubSensitiveText(val);
  }
  return sanitized;
}

function scrubUnknown(value: unknown): unknown {
  if (typeof value === "string") {
    return scrubSensitiveText(value);
  }
  if (Array.isArray(value)) {
    return value.map(scrubUnknown);
  }
  if (value && typeof value === "object") {
    const sanitized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      sanitized[k] = isSensitiveKey(k) ? "[REDACTED]" : scrubUnknown(v);
    }
    return sanitized;
  }
  return value;
}

export function createRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
}

export function initWebTelemetry(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN?.trim();
  if (!dsn || telemetryInitialized) {
    return;
  }

  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_APP_ENV || import.meta.env.MODE || "production",
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    beforeSend(event) {
      if (event.message) {
        event.message = scrubSensitiveText(event.message);
      }
      if (event.exception?.values) {
        for (const item of event.exception.values) {
          if (item.value) {
            item.value = scrubSensitiveText(item.value);
          }
        }
      }
      if (event.breadcrumbs) {
        for (const crumb of event.breadcrumbs) {
          if (crumb.message) {
            crumb.message = scrubSensitiveText(crumb.message);
          }
          if (crumb.data) {
            crumb.data = scrubUnknown(crumb.data) as Record<string, unknown>;
          }
        }
      }
      if (event.request) {
        event.request.headers = scrubHeaders(event.request.headers);
        if (event.request.url) {
          event.request.url = scrubSensitiveText(event.request.url);
        }
        if (event.request.query_string) {
          event.request.query_string = "[REDACTED]";
        }
        if (event.request.cookies) {
          event.request.cookies = { redacted: "[REDACTED]" };
        }
        if (event.request.data !== undefined) {
          event.request.data = scrubUnknown(event.request.data);
        }
      }
      if (event.user) {
        const opaqueId = event.user.id;
        event.user = opaqueId
          ? { id: scrubSensitiveText(String(opaqueId)) }
          : undefined;
      }
      return event;
    },
  });

  telemetryInitialized = true;
}

export function captureWebException(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  const scrubbedContext = context
    ? (scrubUnknown(context) as Record<string, unknown>)
    : undefined;
  if (!telemetryInitialized) {
    console.error("[WebTelemetry]", error, scrubbedContext);
    return;
  }
  Sentry.captureException(error, {
    extra: scrubbedContext,
  });
}

export function recordWebHttpFailure(params: {
  method: string;
  url: string;
  statusCode: number;
  requestId?: string | null;
}): void {
  let sanitizedEndpoint = params.url;
  try {
    const parsed = new URL(params.url, window.location.origin);
    sanitizedEndpoint = `${parsed.host}${parsed.pathname}`;
  } catch {
    sanitizedEndpoint = scrubSensitiveText(params.url.split("?")[0]);
  }

  if (!telemetryInitialized) {
    console.error("[WebHttpFailure]", {
      method: params.method,
      endpoint: sanitizedEndpoint,
      statusCode: params.statusCode,
      requestId: params.requestId || undefined,
    });
    return;
  }

  Sentry.addBreadcrumb({
    category: "http.error",
    level: params.statusCode >= 500 ? "error" : "warning",
    message: `${params.method} ${sanitizedEndpoint} -> HTTP ${params.statusCode}`,
    data: {
      method: params.method,
      endpoint: sanitizedEndpoint,
      statusCode: params.statusCode,
      ...(params.requestId ? { requestId: params.requestId } : {}),
    },
  });
}
