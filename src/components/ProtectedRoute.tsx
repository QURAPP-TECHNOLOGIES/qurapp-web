import React from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Loader2, ShieldAlert } from "lucide-react";
import { AdminAuthProvider, useAdminAuth } from "@/context/AdminAuthContext";
import { hasAnyDashboardRole } from "@/lib/rbac";
import { Button } from "@/components/ui/button";

function ProtectedGate({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const { status, roles, error, logout, refreshSession } = useAdminAuth();

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
        <p className="text-sm font-medium">Verifying administrator session...</p>
      </div>
    );
  }

  if (status === "unauthenticated") {
    const nextPath = `${location.pathname}${location.search}`;
    const target = nextPath.startsWith("/dashboard")
      ? `/auth?next=${encodeURIComponent(nextPath)}`
      : "/auth";
    return <Navigate to={target} replace />;
  }

  if (status === "forbidden" || !hasAnyDashboardRole(roles)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-border bg-card p-6 text-center shadow-sm space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-destructive/10 flex items-center justify-center">
            <ShieldAlert className="h-7 w-7 text-destructive" />
          </div>
          <h1 className="text-xl font-bold text-foreground">Access Restricted</h1>
          <p className="text-sm text-muted-foreground">
            {error ||
              "Your account does not hold an administrative dashboard role."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Button variant="outline" onClick={() => void refreshSession()}>
              Retry Verification
            </Button>
            <Button variant="outline" asChild>
              <Link to="/">Return Home</Link>
            </Button>
            <Button variant="destructive" onClick={() => void logout()}>
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  return (
    <AdminAuthProvider>
      <ProtectedGate>{children}</ProtectedGate>
    </AdminAuthProvider>
  );
};
