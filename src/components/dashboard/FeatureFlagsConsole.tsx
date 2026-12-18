import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Flag, Plus, RefreshCw, Save } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/dashboard/shell/ConfirmDialog";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import { useLanguage } from "@/i18n/LanguageContext";
import { adminGet, adminPatch, adminPost } from "@/lib/adminApi";
import { formatLocaleDateTime } from "@/lib/localeFormat";

interface FeatureFlagItem {
  id: string;
  code: string;
  enabled: boolean;
  description: string | null;
  metadata: Record<string, unknown> | null;
  updatedAt: string;
}

export function FeatureFlagsConsole() {
  const { language } = useLanguage();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newEnabled, setNewEnabled] = useState(false);
  const [newMetadataJson, setNewMetadataJson] = useState("{}");

  const [toggleTarget, setToggleTarget] = useState<{
    flag: FeatureFlagItem;
    nextEnabled: boolean;
  } | null>(null);

  const [editTarget, setEditTarget] = useState<FeatureFlagItem | null>(null);
  const [editDescription, setEditDescription] = useState("");
  const [editMetadataJson, setEditMetadataJson] = useState("{}");

  const flagsQuery = useQuery({
    queryKey: ["admin", "feature-flags"],
    queryFn: ({ signal }) =>
      adminGet<{ ok: boolean; data: FeatureFlagItem[] }>(
        "/api/v1/users/admin/feature-flags",
        undefined,
        signal,
      ),
  });

  const createMutation = useMutation({
    mutationFn: (payload: {
      code: string;
      enabled: boolean;
      description?: string;
      metadata?: Record<string, unknown>;
    }) => adminPost("/api/v1/users/admin/feature-flags", payload),
    onSuccess: () => {
      toast.success("Feature flag created and audited.");
      setCreateOpen(false);
      setNewCode("");
      setNewDescription("");
      setNewEnabled(false);
      setNewMetadataJson("{}");
      void queryClient.invalidateQueries({ queryKey: ["admin", "feature-flags"] });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to create feature flag.",
      );
    },
  });

  const patchMutation = useMutation({
    mutationFn: (payload: {
      code: string;
      enabled?: boolean;
      description?: string | null;
      metadata?: Record<string, unknown> | null;
    }) =>
      adminPatch(
        `/api/v1/users/admin/feature-flags/${encodeURIComponent(payload.code)}`,
        {
          enabled: payload.enabled,
          description: payload.description,
          metadata: payload.metadata,
        },
      ),
    onSuccess: () => {
      toast.success("Feature flag updated and audited.");
      setToggleTarget(null);
      setEditTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "feature-flags"] });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to update feature flag.",
      );
    },
  });

  if (flagsQuery.isLoading && !flagsQuery.data) {
    return <PageSkeleton />;
  }

  const flags = flagsQuery.data?.data ?? [];

  const handleCreate = () => {
    const cleanCode = newCode.trim().toUpperCase();
    if (!/^[A-Z0-9_]{2,64}$/.test(cleanCode)) {
      toast.error("Code must match /^[A-Z0-9_]{2,64}$/.");
      return;
    }
    let metadata: Record<string, unknown> | undefined;
    try {
      const parsed = JSON.parse(newMetadataJson || "{}");
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        metadata = parsed as Record<string, unknown>;
      } else {
        toast.error("Metadata must be a JSON object.");
        return;
      }
    } catch {
      toast.error("Invalid JSON in metadata field.");
      return;
    }
    createMutation.mutate({
      code: cleanCode,
      enabled: newEnabled,
      description: newDescription.trim() || undefined,
      metadata,
    });
  };

  const handleSaveEdit = () => {
    if (!editTarget) return;
    let metadata: Record<string, unknown> | null = null;
    try {
      const parsed = JSON.parse(editMetadataJson || "{}");
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        metadata = parsed as Record<string, unknown>;
      } else {
        toast.error("Metadata must be a JSON object.");
        return;
      }
    } catch {
      toast.error("Invalid JSON in metadata field.");
      return;
    }
    patchMutation.mutate({
      code: editTarget.code,
      description: editDescription.trim() || null,
      metadata,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Flag className="h-6 w-6 text-primary shrink-0" aria-hidden="true" />
            <span>Feature Flags &amp; Remote Config</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            SUPER_ADMIN-only kill switches and rollout metadata backed by{" "}
            <span className="font-mono" dir="ltr">
              user-service
            </span>
            . Every change is audited.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void flagsQuery.refetch()}
          >
            <RefreshCw className="h-4 w-4 me-2" aria-hidden="true" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 me-2" aria-hidden="true" />
            New Flag
          </Button>
        </div>
      </div>

      {flagsQuery.isError && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Failed to load feature flags.</span>
          </CardContent>
        </Card>
      )}

      {flags.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No feature flags exist yet. Create your first flag above.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {flags.map((flag) => (
            <Card key={flag.id} className="min-w-0">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="font-mono text-sm truncate" dir="ltr">
                      {flag.code}
                    </CardTitle>
                    <CardDescription className="mt-1 leading-relaxed">
                      {flag.description || "No description provided."}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      className={
                        flag.enabled
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                          : "bg-muted text-muted-foreground"
                      }
                    >
                      {flag.enabled ? "ON" : "OFF"}
                    </Badge>
                    <Switch
                      checked={flag.enabled}
                      aria-label={`Toggle ${flag.code}`}
                      onCheckedChange={(checked) =>
                        setToggleTarget({ flag, nextEnabled: checked })
                      }
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <pre className="rounded-md border border-border bg-muted/40 p-2 overflow-x-auto max-h-28 text-[11px]">
                  {JSON.stringify(flag.metadata || {}, null, 2)}
                </pre>
                <div className="flex items-center justify-between gap-2 text-muted-foreground">
                  <span>
                    Updated {formatLocaleDateTime(flag.updatedAt, language)}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditTarget(flag);
                      setEditDescription(flag.description || "");
                      setEditMetadataJson(
                        JSON.stringify(flag.metadata || {}, null, 2),
                      );
                    }}
                  >
                    Edit Config
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Flag Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader className="text-start">
            <DialogTitle>Create Feature Flag</DialogTitle>
            <DialogDescription>
              Use uppercase snake case (e.g.{" "}
              <code className="font-mono">RECO_LTR_V1</code>).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="flag-code">Code</Label>
              <Input
                id="flag-code"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="QURAI_STREAM_V2"
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="flag-desc">Description</Label>
              <Input
                id="flag-desc"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Describe rollout scope and rollback criteria"
              />
            </div>
            <label className="flex items-center justify-between rounded-md border border-border p-3 text-sm cursor-pointer">
              <span>Start enabled</span>
              <Switch checked={newEnabled} onCheckedChange={setNewEnabled} />
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="flag-metadata">Metadata JSON</Label>
              <Textarea
                id="flag-metadata"
                value={newMetadataJson}
                onChange={(e) => setNewMetadataJson(e.target.value)}
                className="font-mono text-xs"
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button disabled={createMutation.isPending} onClick={handleCreate}>
              {createMutation.isPending ? "Creating..." : "Create Flag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Metadata Dialog */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader className="text-start">
            <DialogTitle className="font-mono text-base">
              {editTarget?.code}
            </DialogTitle>
            <DialogDescription>
              Update description and JSON rollout metadata.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-flag-desc">Description</Label>
              <Input
                id="edit-flag-desc"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-flag-meta">Metadata JSON</Label>
              <Textarea
                id="edit-flag-meta"
                value={editMetadataJson}
                onChange={(e) => setEditMetadataJson(e.target.value)}
                className="font-mono text-xs"
                rows={5}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button disabled={patchMutation.isPending} onClick={handleSaveEdit}>
              <Save className="h-4 w-4 me-2" aria-hidden="true" />
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Toggle Dialog */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => {
          if (!open) setToggleTarget(null);
        }}
        title={
          toggleTarget?.nextEnabled
            ? `Enable ${toggleTarget.flag.code}?`
            : `Disable ${toggleTarget?.flag.code}?`
        }
        description="Toggling a production feature flag immediately changes runtime behavior for live clients and records an audit event."
        confirmLabel={toggleTarget?.nextEnabled ? "Enable Flag" : "Disable Flag"}
        variant={toggleTarget?.nextEnabled ? "default" : "destructive"}
        loading={patchMutation.isPending}
        onConfirm={async () => {
          if (!toggleTarget) return;
          await patchMutation.mutateAsync({
            code: toggleTarget.flag.code,
            enabled: toggleTarget.nextEnabled,
          });
        }}
      />
    </div>
  );
}
