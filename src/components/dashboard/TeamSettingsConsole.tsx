import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Flag,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLanguage } from "@/i18n/LanguageContext";
import { adminGet, adminPatch } from "@/lib/adminApi";
import { formatLocaleDateTime, isolateBidi } from "@/lib/localeFormat";
import {
  DASHBOARD_ROLES,
  TAB_ALLOWED_ROLES,
  getRoleMeta,
  type DashboardRole,
} from "@/lib/rbac";

interface RoleAssignmentItem {
  id?: string;
  userId: string;
  roles: string[];
  updatedAt?: string;
}

const MATRIX_TABS = [
  "dashboard",
  "users",
  "scholars",
  "moderation",
  "global-rooms",
  "content",
  "notifications",
  "billing",
  "donations",
  "analytics",
  "audit-logs",
  "settings",
  "settings-flags",
];

export function TeamSettingsConsole() {
  const { language } = useLanguage();
  const queryClient = useQueryClient();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [targetUserId, setTargetUserId] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<DashboardRole[]>([]);

  const rolesQuery = useQuery({
    queryKey: ["admin", "team-roles"],
    queryFn: ({ signal }) =>
      adminGet<{ success: boolean; assignments: RoleAssignmentItem[] }>(
        "/api/v1/admin/roles",
        { limit: 100 },
        signal,
      ),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: { userId: string; roles: DashboardRole[] }) =>
      adminPatch("/api/v1/admin/roles/update", payload),
    onSuccess: () => {
      toast.success("Team role assignment saved and audited.");
      setDialogOpen(false);
      setTargetUserId("");
      setSelectedRoles([]);
      void queryClient.invalidateQueries({ queryKey: ["admin", "team-roles"] });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to save role assignment.",
      );
    },
  });

  const assignments = rolesQuery.data?.assignments ?? [];

  const openEditor = (userId: string, existingRoles: string[]) => {
    setTargetUserId(userId);
    const normalized = existingRoles
      .map((r) => r.toUpperCase())
      .filter((r): r is DashboardRole =>
        (DASHBOARD_ROLES as readonly string[]).includes(r),
      );
    setSelectedRoles(normalized);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Users className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
            <span>Team Access &amp; Platform Settings</span>
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Assign the 6 specialized dashboard roles and manage platform flags.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard/settings/flags">
              <Flag className="h-4 w-4 me-2" aria-hidden="true" />
              Feature Flags
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard/security">
              <KeyRound className="h-4 w-4 me-2" aria-hidden="true" />
              Security &amp; 2FA
            </Link>
          </Button>
          <Button
            size="sm"
            onClick={() => openEditor("", [])}
          >
            <Plus className="h-4 w-4 me-2" aria-hidden="true" />
            Assign Role
          </Button>
        </div>
      </div>

      {/* Team Role Assignments Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="text-base">Role Assignments</CardTitle>
            <CardDescription>
              Backed by{" "}
              <span className="font-mono" dir="ltr">
                GET /api/v1/admin/roles
              </span>
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Refresh role assignments"
            onClick={() => void rolesQuery.refetch()}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {rolesQuery.isError && (
            <div className="p-4 flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Failed to load team role assignments.</span>
            </div>
          )}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-start">User ID</TableHead>
                  <TableHead className="text-start">Assigned Roles</TableHead>
                  <TableHead className="text-start">Updated</TableHead>
                  <TableHead className="text-end">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center py-8 text-sm text-muted-foreground"
                    >
                      No explicit role assignments recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  assignments.map((row) => (
                    <TableRow key={row.id || row.userId}>
                      <TableCell className="font-mono text-xs" dir="ltr">
                        {isolateBidi(row.userId, "ltr")}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {(row.roles || []).map((r) => (
                            <Badge key={r} variant="outline" className="text-[11px]">
                              {r}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {row.updatedAt
                          ? formatLocaleDateTime(row.updatedAt, language)
                          : "—"}
                      </TableCell>
                      <TableCell className="text-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditor(row.userId, row.roles || [])}
                        >
                          Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* 6-Role Permission Matrix */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>6-Role Permission Matrix</span>
          </CardTitle>
          <CardDescription>
            Reference matrix synchronized with backend RBAC guards.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-start">Module</TableHead>
                  {DASHBOARD_ROLES.map((r) => (
                    <TableHead key={r} className="text-center text-xs">
                      {getRoleMeta(r).shortLabel}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {MATRIX_TABS.map((tabId) => {
                  const allowed = TAB_ALLOWED_ROLES[tabId] || [];
                  return (
                    <TableRow key={tabId}>
                      <TableCell className="font-mono text-xs">{tabId}</TableCell>
                      {DASHBOARD_ROLES.map((role) => {
                        const permitted =
                          role === "SUPER_ADMIN" || allowed.includes(role);
                        return (
                          <TableCell key={role} className="text-center text-xs">
                            {permitted ? (
                              <span
                                className="text-emerald-600 dark:text-emerald-400 font-bold"
                                aria-label="Allowed"
                              >
                                ✓
                              </span>
                            ) : (
                              <span
                                className="text-muted-foreground/40"
                                aria-label="Denied"
                              >
                                —
                              </span>
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Assign / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader className="text-start">
            <DialogTitle>Update Dashboard Role Assignment</DialogTitle>
            <DialogDescription>
              Grant or revoke any of the 6 specialized roles. Audited immediately.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="rbac-user-id">Auth User ID</Label>
              <Input
                id="rbac-user-id"
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                placeholder="UUID from user directory"
                className="font-mono"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DASHBOARD_ROLES.map((role) => {
                const checked = selectedRoles.includes(role);
                return (
                  <label
                    key={role}
                    className="flex items-center gap-2 rounded-md border border-border px-2.5 py-2 text-xs cursor-pointer hover:bg-muted/40"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(v) => {
                        setSelectedRoles((prev) =>
                          v === true
                            ? prev.includes(role)
                              ? prev
                              : [...prev, role]
                            : prev.filter((item) => item !== role),
                        );
                      }}
                    />
                    <span>{getRoleMeta(role).label}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={updateMutation.isPending || !targetUserId.trim()}
              onClick={() =>
                updateMutation.mutate({
                  userId: targetUserId.trim(),
                  roles: selectedRoles,
                })
              }
            >
              {updateMutation.isPending ? "Saving..." : "Save Roles"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
