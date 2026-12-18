import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  apiGatewayUrl,
  clearAuthStorage,
  fetchWithAuth,
} from "@/lib/api";
import {
  DashboardRole,
  hasAnyDashboardRole,
  normalizeDashboardRoles,
} from "@/lib/rbac";

export interface AdminSession {
  userId: string;
  displayName: string | null;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  role: DashboardRole;
  roles: DashboardRole[];
  permissions: string[];
  exp: number | null;
  mfaVerified: boolean;
  amr?: string[];
}

export type AdminAuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "forbidden";

interface AdminAuthContextValue {
  status: AdminAuthStatus;
  session: AdminSession | null;
  roles: DashboardRole[];
  permissions: string[];
  error: string | null;
  logout: (reason?: string) => Promise<void>;
  refreshSession: () => Promise<void>;
}

const IDLE_WARNING_MS = 28 * 60 * 1000;
const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const ACTIVITY_THROTTLE_MS = 15 * 1000;

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<AdminAuthStatus>("loading");
  const [session, setSession] = useState<AdminSession | null>(null);
  const [error, setError] = useState<string | null>(null);

  const lastActivityRef = useRef<number>(Date.now());
  const warnedIdleRef = useRef<boolean>(false);

  const logout = useCallback(
    async (reason?: string) => {
      const refreshToken = localStorage.getItem("refreshToken");
      const accessToken = localStorage.getItem("token");

      if (refreshToken && accessToken) {
        try {
          await fetch(`${apiGatewayUrl}/api/v1/auth/logout`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({ refreshToken }),
          });
        } catch {
          // Best-effort token revocation
        }
      }

      clearAuthStorage();
      setSession(null);
      setStatus("unauthenticated");
      navigate(reason ? `/auth?reason=${encodeURIComponent(reason)}` : "/auth", {
        replace: true,
      });
    },
    [navigate],
  );

  const refreshSession = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      clearAuthStorage();
      setSession(null);
      setStatus("unauthenticated");
      return;
    }

    setStatus((prev) => (prev === "authenticated" ? prev : "loading"));
    setError(null);

    try {
      const res = await fetchWithAuth(`${apiGatewayUrl}/api/v1/admin/session/me`);
      if (res.status === 401) {
        clearAuthStorage();
        setSession(null);
        setStatus("unauthenticated");
        return;
      }

      if (res.status === 403) {
        const errBody = (await res.json().catch(() => ({}))) as {
          code?: string;
          error?: string;
        };
        if (
          errBody?.code === "MFA_REQUIRED" ||
          errBody?.error === "mfa_required"
        ) {
          clearAuthStorage();
          setSession(null);
          setStatus("unauthenticated");
          const currentPath = `${window.location.pathname}${window.location.search}`;
          const nextParam = currentPath.startsWith("/dashboard")
            ? `&next=${encodeURIComponent(currentPath)}`
            : "";
          navigate(`/auth?reason=mfa_required${nextParam}`, { replace: true });
          return;
        }
        setSession(null);
        setStatus("forbidden");
        setError("Your account does not have administrative permissions for this console.");
        return;
      }

      if (!res.ok) {
        throw new Error(`Session check failed (HTTP ${res.status})`);
      }

      const data = await res.json();
      const rawSession = data?.session;
      const normalizedRoles = normalizeDashboardRoles(
        rawSession?.roles ?? rawSession?.role,
      );

      if (!rawSession?.userId || !hasAnyDashboardRole(normalizedRoles)) {
        setSession(null);
        setStatus("forbidden");
        setError("No authorized dashboard roles are assigned to your account.");
        return;
      }

      if (rawSession.mfaVerified === false) {
        clearAuthStorage();
        setSession(null);
        setStatus("unauthenticated");
        const currentPath = `${window.location.pathname}${window.location.search}`;
        const nextParam = currentPath.startsWith("/dashboard")
          ? `&next=${encodeURIComponent(currentPath)}`
          : "";
        navigate(`/auth?reason=mfa_required${nextParam}`, { replace: true });
        return;
      }

      const verifiedSession: AdminSession = {
        userId: String(rawSession.userId),
        displayName: rawSession.displayName ? String(rawSession.displayName) : null,
        email: rawSession.email ? String(rawSession.email) : null,
        phone: rawSession.phone ? String(rawSession.phone) : null,
        avatarUrl: rawSession.avatarUrl ? String(rawSession.avatarUrl) : null,
        role: normalizedRoles[0],
        roles: normalizedRoles,
        permissions: Array.isArray(rawSession.permissions)
          ? rawSession.permissions.map(String)
          : [],
        exp: typeof rawSession.exp === "number" ? rawSession.exp : null,
        mfaVerified: Boolean(rawSession.mfaVerified ?? true),
        amr: Array.isArray(rawSession.amr) ? rawSession.amr.map(String) : undefined,
      };

      localStorage.setItem("role", verifiedSession.role);
      localStorage.setItem("roles", JSON.stringify(verifiedSession.roles));
      setSession(verifiedSession);
      setStatus("authenticated");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to verify administrator session.";
      setError(message);
      // Fail closed if we don't already hold a verified session from this tab
      setStatus((prev) => (prev === "authenticated" ? prev : "forbidden"));
    }
  }, [navigate]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    if (status !== "authenticated") return;

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastActivityRef.current >= ACTIVITY_THROTTLE_MS) {
        lastActivityRef.current = now;
        warnedIdleRef.current = false;
      }
    };

    const events: Array<keyof WindowEventMap> = [
      "mousemove",
      "keydown",
      "click",
      "focus",
      "scroll",
    ];
    for (const evt of events) {
      window.addEventListener(evt, recordActivity, { passive: true });
    }

    const timer = window.setInterval(() => {
      const idleDuration = Date.now() - lastActivityRef.current;
      if (idleDuration >= IDLE_TIMEOUT_MS) {
        toast.info("Signed out due to 30 minutes of inactivity.");
        void logout("idle");
        return;
      }
      if (idleDuration >= IDLE_WARNING_MS && !warnedIdleRef.current) {
        warnedIdleRef.current = true;
        toast.warning("Your admin session will expire in 2 minutes due to inactivity.");
      }
    }, 30_000);

    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, recordActivity);
      }
      window.clearInterval(timer);
    };
  }, [status, logout]);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      status,
      session,
      roles: session?.roles ?? [],
      permissions: session?.permissions ?? [],
      error,
      logout,
      refreshSession,
    }),
    [status, session, error, logout, refreshSession],
  );

  return (
    <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used within AdminAuthProvider");
  }
  return ctx;
}
