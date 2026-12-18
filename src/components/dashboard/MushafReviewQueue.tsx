import { useState, useEffect } from "react";
import {
  CheckCircle2,
  XCircle,
  Eye,
  RefreshCw,
  Loader2,
  AlertTriangle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  BookOpenCheck,
  ShieldCheck,
  Trophy,
  Unlock,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiGatewayUrl, fetchWithAuth } from "@/lib/api";

interface MushafTask {
  id: string;
  slug: string;
  riwayah: string;
  name: string;
  source_type: string;
  status: string;
  resolution: string;
  r2_staging_prefix: string;
  r2_production_prefix?: string | null;
  total_pages: number;
  info_pages_count: number;
  verified_pages_count: number;
  verified_pages: number[];
  anomalous_pages: number[];
  validation_summary: {
    total_glyphs?: number;
    total_surahs_detected?: number;
    inverted_boxes_count?: number;
    missing_pages_count?: number;
  };
  submitted_by?: string | null;
  reviewer_notes?: string | null;
  updated_at: string;
}

interface AdminAuditLogEntry {
  id: string;
  actor_email: string;
  action_type: string;
  target_slug?: string | null;
  ip_address?: string | null;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

interface AdminAuditLogPage {
  items: AdminAuditLogEntry[];
  next_cursor?: string | null;
  has_more: boolean;
  total_returned: number;
}

interface VerifierLeaderboardEntry {
  rank: number;
  email: string;
  name: string;
  role: string;
  is_active: boolean;
  pages_verified_total: number;
  pages_verified_manual: number;
  pages_verified_auto_heal: number;
  pages_verified_last_7d: number;
  pages_verified_last_30d: number;
  active_claimed_mushafs: number;
  in_review_mushafs: number;
  approved_mushafs: number;
  rejected_reviews_count: number;
  approval_accuracy_pct?: number | null;
  avg_pages_per_active_day: number;
  last_verified_at?: string | null;
  mushafs_contributed: string[];
}

interface VerifierLeaderboardResponse {
  generated_at: string;
  stale_claim_hours: number;
  total_verifiers: number;
  total_verified_pages: number;
  total_mushafs: number;
  approved_mushafs: number;
  in_review_mushafs: number;
  active_claims_count: number;
  stale_claims_at_risk: number;
  entries: VerifierLeaderboardEntry[];
}

interface StaleClaimSweepResult {
  stale_hours: number;
  released_count: number;
  checked_at: string;
}

interface GlyphBox {
  glyph_id: number;
  page_number: number;
  line_number: number;
  sura_number: number;
  ayah_number: number;
  position: number;
  min_x: number;
  max_x: number;
  min_y: number;
  max_y: number;
}

interface OcrMarkerResult {
  marker_id?: string | number;
  sura_number?: number;
  expected_ayah?: number | null;
  ayah_number?: number | null;
  ocr_ayah?: number | null;
  ocr_status?: string | null;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

interface MarkerData {
  marker_id: string;
  sura_number: number;
  expected_ayah?: number | null;
  ayah_number: number;
  x: number;
  y: number;
  width: number;
  height: number;
  ocr_ayah?: number | null;
  ocr_status?: string | null;
}

interface PagePreviewData {
  page_number: number;
  width: number;
  height: number;
  image_url: string;
  glyphs: GlyphBox[];
  markers?: MarkerData[];
  ocr_report?: {
    page_number: number;
    total_markers: number;
    verified_markers: number;
    mismatched_markers: number;
    results: OcrMarkerResult[];
  } | null;
}

export function MushafReviewQueue() {
  const [tasks, setTasks] = useState<MushafTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"queue" | "leaderboard" | "audit">("queue");
  const [statusFilter, setStatusFilter] = useState<string>("IN_REVIEW");
  const [processingSlug, setProcessingSlug] = useState<string | null>(null);
  const [riwayahOverrides, setRiwayahOverrides] = useState<Record<string, string>>({});
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});

  // Verifier Progress Leaderboard state
  const [leaderboard, setLeaderboard] = useState<VerifierLeaderboardResponse | null>(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardWindowDays, setLeaderboardWindowDays] = useState<number | null>(null);
  const [releasingStale, setReleasingStale] = useState(false);

  // Immutable Admin Audit Log state
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>([]);
  const [auditNextCursor, setAuditNextCursor] = useState<string | null>(null);
  const [auditHasMore, setAuditHasMore] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditActionFilter, setAuditActionFilter] = useState<string>("ALL");

  // Spot-check preview modal state
  const [previewTask, setPreviewTask] = useState<MushafTask | null>(null);
  const [previewPage, setPreviewPage] = useState<number>(1);
  const [previewData, setPreviewData] = useState<PagePreviewData | null>(null);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [baseServiceUrl, setBaseServiceUrl] = useState<string>("");
  const [ocrLoading, setOcrLoading] = useState<boolean>(false);
  const [pageOcrReport, setPageOcrReport] = useState<{
    verified_markers: number;
    mismatched_markers: number;
    total_markers: number;
    results: OcrMarkerResult[];
  } | null>(null);

  const { toast } = useToast();

  const resolveEndpoint = async () => {
    if (import.meta.env.DEV) {
      const customUrl = localStorage.getItem("mushafProcessorUrl");
      if (customUrl) return customUrl;
    }
    return `${apiGatewayUrl}/api/v1/mushaf-processor`;
  };

  const fetchTasks = async () => {
    setIsLoading(true);
    try {
      const endpoint = await resolveEndpoint();
      setBaseServiceUrl(endpoint);

      const res = await fetchWithAuth(`${endpoint}/tasks`);
      if (!res.ok) {
        throw new Error(`Failed to load Mushaf processor tasks (HTTP ${res.status})`);
      }
      const data: MushafTask[] = await res.json();
      setTasks(data);

      // Default to ALL if no tasks are currently IN_REVIEW
      if (
        statusFilter === "IN_REVIEW" &&
        !data.some((t) => t.status === "IN_REVIEW")
      ) {
        setStatusFilter("ALL");
      }
    } catch (err: unknown) {
      toast({
        title: "Could not load Mushaf Review Queue",
        description:
          err instanceof Error
            ? err.message
            : "Ensure mushaf-processor-service is running.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAuditLogs = async (reset = true, actionOverride?: string) => {
    setAuditLoading(true);
    try {
      const { fetchWithAuth } = await import("@/lib/api");
      const endpoint = baseServiceUrl || (await resolveEndpoint());
      const params = new URLSearchParams({ limit: "25" });
      const activeAction = actionOverride ?? auditActionFilter;
      if (activeAction && activeAction !== "ALL") {
        params.set("action_type", activeAction);
      }
      if (!reset && auditNextCursor) {
        params.set("cursor", auditNextCursor);
      }

      const res = await fetchWithAuth(`${endpoint}/admin/audit-logs?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching admin audit logs`);
      }
      const page: AdminAuditLogPage = await res.json();
      setAuditLogs((prev) => (reset ? page.items : [...prev, ...page.items]));
      setAuditNextCursor(page.next_cursor ?? null);
      setAuditHasMore(Boolean(page.has_more));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : undefined;
      toast({
        title: "Could not load Admin Audit Log",
        description: msg || "Admin Bearer token required to view audit logs.",
        variant: "destructive",
      });
    } finally {
      setAuditLoading(false);
    }
  };

  const fetchLeaderboard = async (windowDaysOverride?: number | null) => {
    setLeaderboardLoading(true);
    try {
      const { fetchWithAuth } = await import("@/lib/api");
      const endpoint = baseServiceUrl || (await resolveEndpoint());
      const targetWindow =
        windowDaysOverride !== undefined ? windowDaysOverride : leaderboardWindowDays;
      const params = new URLSearchParams();
      if (targetWindow !== null) {
        params.set("window_days", String(targetWindow));
      }
      const suffix = params.toString() ? `?${params.toString()}` : "";
      const res = await fetchWithAuth(`${endpoint}/analytics/verifier-leaderboard${suffix}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} loading verifier leaderboard`);
      }
      const data: VerifierLeaderboardResponse = await res.json();
      setLeaderboard(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : undefined;
      toast({
        title: "Could not load Verifier Leaderboard",
        description: msg || "Ensure mushaf-processor-service is running and you are authenticated.",
        variant: "destructive",
      });
    } finally {
      setLeaderboardLoading(false);
    }
  };

  const handleReleaseStaleClaims = async () => {
    setReleasingStale(true);
    try {
      const { fetchWithAuth } = await import("@/lib/api");
      const endpoint = baseServiceUrl || (await resolveEndpoint());
      const staleHours = leaderboard?.stale_claim_hours ?? 72;
      const res = await fetchWithAuth(`${endpoint}/admin/release-stale-claims`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stale_hours: staleHours }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} releasing stale claims`);
      }
      const report: StaleClaimSweepResult = await res.json();
      toast({
        title: "Stale Claim Sweep Complete",
        description:
          report.released_count > 0
            ? `Released ${report.released_count} stale lock(s) idle >= ${report.stale_hours}h while preserving all verified pages.`
            : `No claims have been idle for >= ${report.stale_hours}h.`,
      });
      fetchTasks();
      fetchLeaderboard();
      if (activeTab === "audit") {
        fetchAuditLogs(true);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : undefined;
      toast({
        title: "Stale Claim Release Failed",
        description: msg || "Admin Bearer token required to release stale locks.",
        variant: "destructive",
      });
    } finally {
      setReleasingStale(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  const loadPreviewPage = async (task: MushafTask, pageNum: number) => {
    setPreviewTask(task);
    setPreviewPage(pageNum);
    setPreviewLoading(true);
    setPageOcrReport(null);
    try {
      const { fetchWithAuth } = await import("@/lib/api");
      const res = await fetchWithAuth(`${baseServiceUrl}/tasks/${task.slug}/pages/${pageNum}?verify_ocr=true`);
      if (!res.ok) throw new Error(`Failed to load page ${pageNum}`);
      const data = await res.json();
      setPreviewData(data);
      if (data.ocr_report) {
        setPageOcrReport(data.ocr_report);
      }
    } catch (err: unknown) {
      toast({
        title: "Preview failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const runPageOcr = async () => {
    if (!previewTask) return;
    setOcrLoading(true);
    try {
      const { fetchWithAuth } = await import("@/lib/api");
      const res = await fetchWithAuth(`${baseServiceUrl}/tasks/${previewTask.slug}/pages/${previewPage}/ocr`);
      if (!res.ok) throw new Error("OCR verification request failed");
      const report = await res.json();
      setPageOcrReport(report);
      toast({
        title: "OCR Verification Complete",
        description: `${report.verified_markers}/${report.total_markers} markers verified on Page ${previewPage}.`,
      });
    } catch (err: unknown) {
      toast({
        title: "OCR Check Failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setOcrLoading(false);
    }
  };

  const handleApproveAndFinalize = async (task: MushafTask) => {
    setProcessingSlug(task.slug);
    try {
      const { fetchWithAuth } = await import("@/lib/api");
      const targetRiwayah = (riwayahOverrides[task.slug] || task.riwayah).trim();
      const notes =
        adminNotes[task.slug] ||
        "Approved and finalized to production R2 for QurApp client.";

      const res = await fetchWithAuth(`${baseServiceUrl}/tasks/${task.slug}/admin/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_riwayah: targetRiwayah,
          reviewer_notes: notes,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(errBody || "Approval failed");
      }

      const result = await res.json();
      const prod = result.production_r2 || {};
      const emailNotif = result.email_notification;
      const emailSuffix = emailNotif?.recipient
        ? ` Notification sent to ${emailNotif.recipient}.`
        : "";
      toast({
        title: "Mushaf Approved & Finalized to R2!",
        description: `Copied ${prod.page_count || 604} pages & database to riwayahs/${targetRiwayah}/ and registered in Quran Assets.${emailSuffix}`,
      });
      fetchTasks();
      if (activeTab === "audit") {
        fetchAuditLogs(true);
      }
    } catch (err: unknown) {
      toast({
        title: "Finalization Error",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setProcessingSlug(null);
    }
  };

  const handleReject = async (task: MushafTask) => {
    setProcessingSlug(task.slug);
    try {
      const { fetchWithAuth } = await import("@/lib/api");
      const notes =
        adminNotes[task.slug] || "Changes requested during Admin verification.";
      const res = await fetchWithAuth(`${baseServiceUrl}/tasks/${task.slug}/admin/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewer_notes: notes,
        }),
      });

      if (!res.ok) throw new Error("Failed to reject task");
      const updated = await res.json();
      const rejNotif = updated?.validation_summary?.rejection_email_notification;
      const emailSuffix = rejNotif?.recipient
        ? ` Feedback email sent to ${rejNotif.recipient}.`
        : "";
      toast({
        title: "Returned for Changes",
        description: `${task.name} has been marked REJECTED with feedback.${emailSuffix}`,
      });
      fetchTasks();
      if (activeTab === "audit") {
        fetchAuditLogs(true);
      }
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setProcessingSlug(null);
    }
  };

  const handleAutoRepair = async (task: MushafTask) => {
    setProcessingSlug(task.slug);
    try {
      const { fetchWithAuth } = await import("@/lib/api");
      const res = await fetchWithAuth(
        `${baseServiceUrl}/tasks/${task.slug}/repair-coordinates`,
        { method: "POST" }
      );
      if (!res.ok) throw new Error("Auto-repair failed");
      const data = await res.json();
      const fixed = data.repair_report?.fixed_inverted_boxes ?? 0;
      toast({
        title: "Coordinates Auto-Repaired",
        description: `Fixed ${fixed} inverted bounding boxes and rebuilt Pages 1–3 for ${task.slug}.`,
      });
      fetchTasks();
    } catch (err: unknown) {
      toast({
        title: "Repair Failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setProcessingSlug(null);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    if (statusFilter === "ALL") return true;
    return t.status === statusFilter;
  });

  const formatAuditMetadata = (meta: Record<string, unknown>) => {
    const entries = Object.entries(meta || {}).filter(
      ([, v]) => v !== null && v !== undefined && v !== ""
    );
    if (entries.length === 0) return "—";
    return entries
      .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
      .join(" • ");
  };

  const getAuditBadgeVariant = (
    actionType: string
  ): "default" | "secondary" | "destructive" | "outline" => {
    if (actionType.startsWith("APPROVE")) return "default";
    if (actionType === "REJECT_TASK" || actionType === "USER_REMOVE") return "destructive";
    if (actionType === "USER_INVITE" || actionType === "TASK_UPLOAD") return "secondary";
    return "outline";
  };

  const inReviewCount = tasks.filter((t) => t.status === "IN_REVIEW").length;
  const approvedCount = tasks.filter((t) => t.status === "APPROVED").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <BookOpenCheck className="w-6 h-6 text-primary" />
            Mushaf Verification & R2 Finalization Queue
          </h2>
          <p className="text-muted-foreground text-sm">
            Review verified Mushafs from qurapp-tools, spot-check verse coordinates, finalize approved packages into production R2, and audit Admin governance actions.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant={activeTab === "queue" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("queue")}
          >
            Review Queue ({tasks.length})
          </Button>
          <Button
            variant={activeTab === "leaderboard" ? "default" : "outline"}
            size="sm"
            onClick={() => {
              setActiveTab("leaderboard");
              fetchLeaderboard();
            }}
          >
            <Trophy className="w-4 h-4 me-1.5" />
            Verifier Leaderboard
          </Button>
          <Button
            variant={activeTab === "audit" ? "default" : "outline"}
            size="sm"
            onClick={() => {
              setActiveTab("audit");
              fetchAuditLogs(true);
            }}
          >
            <ShieldCheck className="w-4 h-4 me-1.5" />
            Admin Audit Log
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Refresh Mushaf queue, leaderboard, and audit logs"
            onClick={() => {
              fetchTasks();
              if (activeTab === "leaderboard") fetchLeaderboard();
              if (activeTab === "audit") fetchAuditLogs(true);
            }}
            disabled={isLoading || auditLoading || leaderboardLoading}
          >
            <RefreshCw className={`w-4 h-4 ${isLoading || auditLoading || leaderboardLoading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {activeTab === "queue" && (
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant={statusFilter === "IN_REVIEW" ? "default" : "outline"}
            size="sm"
            onClick={() => setStatusFilter("IN_REVIEW")}
          >
            In Review ({inReviewCount})
          </Button>
          <Button
            variant={statusFilter === "APPROVED" ? "default" : "outline"}
            size="sm"
            onClick={() => setStatusFilter("APPROVED")}
          >
            Approved ({approvedCount})
          </Button>
          <Button
            variant={statusFilter === "ALL" ? "default" : "outline"}
            size="sm"
            onClick={() => setStatusFilter("ALL")}
          >
            All Staging ({tasks.length})
          </Button>
        </div>
      )}

      {activeTab === "leaderboard" ? (
        <Card>
          <CardHeader className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-primary" />
                Verifier Progress Leaderboard
              </CardTitle>
              <CardDescription>
                Per-page contributor throughput, manual vs. auto-heal coverage, approval accuracy, and 72-hour stale claim health.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {[
                { label: "All Time", value: null as number | null },
                { label: "Last 7d", value: 7 },
                { label: "Last 30d", value: 30 },
              ].map((opt) => (
                <Button
                  key={opt.label}
                  variant={leaderboardWindowDays === opt.value ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setLeaderboardWindowDays(opt.value);
                    fetchLeaderboard(opt.value);
                  }}
                >
                  {opt.label}
                </Button>
              ))}
              <Button
                variant="outline"
                size="sm"
                disabled={releasingStale || leaderboardLoading}
                onClick={handleReleaseStaleClaims}
              >
                {releasingStale ? (
                  <Loader2 className="w-4 h-4 me-1.5 animate-spin" />
                ) : (
                  <Unlock className="w-4 h-4 me-1.5" />
                )}
                Release Stale Claims ({Math.round(leaderboard?.stale_claim_hours ?? 72)}h)
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {leaderboard && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg border bg-muted/20">
                  <div className="text-xs text-muted-foreground">Total Verified Pages</div>
                  <div className="text-xl font-bold mt-0.5">{leaderboard.total_verified_pages}</div>
                </div>
                <div className="p-3 rounded-lg border bg-muted/20">
                  <div className="text-xs text-muted-foreground">Approved Mushafs</div>
                  <div className="text-xl font-bold mt-0.5">
                    {leaderboard.approved_mushafs} / {leaderboard.total_mushafs}
                  </div>
                </div>
                <div className="p-3 rounded-lg border bg-muted/20">
                  <div className="text-xs text-muted-foreground">Active Claims</div>
                  <div className="text-xl font-bold mt-0.5">{leaderboard.active_claims_count}</div>
                </div>
                <div className="p-3 rounded-lg border bg-muted/20">
                  <div className="text-xs text-muted-foreground">At-Risk Locks (&ge;54h)</div>
                  <div className={`text-xl font-bold mt-0.5 ${leaderboard.stale_claims_at_risk > 0 ? "text-amber-600" : ""}`}>
                    {leaderboard.stale_claims_at_risk}
                  </div>
                </div>
              </div>
            )}

            {leaderboardLoading && !leaderboard ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="w-7 h-7 animate-spin mb-2 text-primary" />
                <p className="text-sm">Loading verifier leaderboard...</p>
              </div>
            ) : !leaderboard || leaderboard.entries.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
                <p>No verifier contributions recorded yet.</p>
              </div>
            ) : (
              <>
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="mushaf-verifier-leaderboard-caption"
                  className="hidden md:block overflow-auto max-h-[520px] rounded-lg border"
                >
                  <table className="w-full text-sm border-collapse">
                    <caption id="mushaf-verifier-leaderboard-caption" className="sr-only">
                      Mushaf Studio Verifier Progress Leaderboard
                    </caption>
                    <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur border-b">
                      <tr className="text-start text-xs uppercase tracking-wider text-muted-foreground">
                        <th scope="col" className="py-3 px-4 font-semibold">Rank</th>
                        <th scope="col" className="py-3 px-4 font-semibold">Verifier</th>
                        <th scope="col" className="py-3 px-4 font-semibold">Pages</th>
                        <th scope="col" className="py-3 px-4 font-semibold">Manual / Auto</th>
                        <th scope="col" className="py-3 px-4 font-semibold">Approved</th>
                        <th scope="col" className="py-3 px-4 font-semibold">Accuracy</th>
                        <th scope="col" className="py-3 px-4 font-semibold">Active Claims</th>
                        <th scope="col" className="py-3 px-4 font-semibold">Last Active</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {leaderboard.entries.map((entry) => {
                        const shownPages =
                          leaderboardWindowDays === 7
                            ? entry.pages_verified_last_7d
                            : leaderboardWindowDays === 30
                            ? entry.pages_verified_last_30d
                            : entry.pages_verified_total;
                        return (
                          <tr key={entry.email} className="hover:bg-muted/30 align-top">
                            <th scope="row" className="py-3 px-4 font-mono text-xs font-bold text-start whitespace-nowrap">
                              #{entry.rank}
                            </th>
                            <td className="py-3 px-4 text-xs">
                              <div dir="auto" className="font-semibold text-foreground">
                                {entry.name}
                              </div>
                              <div className="text-muted-foreground font-mono break-all">
                                {entry.email}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs font-bold whitespace-nowrap">
                              {shownPages}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-muted-foreground whitespace-nowrap">
                              {entry.pages_verified_manual} / {entry.pages_verified_auto_heal}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                              {entry.approved_mushafs}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                              {entry.approval_accuracy_pct !== null && entry.approval_accuracy_pct !== undefined
                                ? `${entry.approval_accuracy_pct}%`
                                : "—"}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                              {entry.active_claimed_mushafs}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-muted-foreground whitespace-nowrap">
                              {entry.last_verified_at
                                ? new Date(entry.last_verified_at).toLocaleString()
                                : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Responsive stacked cards for narrow viewports */}
                <div className="md:hidden space-y-3">
                  {leaderboard.entries.map((entry) => {
                    const shownPages =
                      leaderboardWindowDays === 7
                        ? entry.pages_verified_last_7d
                        : leaderboardWindowDays === 30
                        ? entry.pages_verified_last_30d
                        : entry.pages_verified_total;
                    return (
                      <div key={entry.email} className="p-3.5 rounded-lg border bg-card space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 min-w-0">
                            <Badge variant="default" className="font-mono">#{entry.rank}</Badge>
                            <span dir="auto" className="font-semibold truncate">{entry.name}</span>
                          </div>
                          <span className="font-mono font-bold text-primary">{shownPages} pages</span>
                        </div>
                        <div className="font-mono text-muted-foreground break-all">{entry.email}</div>
                        <div className="flex flex-wrap gap-2 text-muted-foreground">
                          <span>Manual: {entry.pages_verified_manual}</span>
                          <span>• Auto-heal: {entry.pages_verified_auto_heal}</span>
                          <span>• Approved: {entry.approved_mushafs}</span>
                          <span>
                            • Accuracy:{" "}
                            {entry.approval_accuracy_pct !== null && entry.approval_accuracy_pct !== undefined
                              ? `${entry.approval_accuracy_pct}%`
                              : "—"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "audit" ? (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                Immutable Admin Audit Log
              </CardTitle>
              <CardDescription>
                Append-only cryptographic governance trail of approvals, change requests, team invites, and manual R2 package operations.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {[
                { label: "All Actions", value: "ALL" },
                { label: "Approvals", value: "APPROVE_FINALIZE" },
                { label: "Rejections", value: "REJECT_TASK" },
                { label: "Team Invites", value: "USER_INVITE" },
                { label: "Uploads", value: "TASK_UPLOAD" },
                { label: "Stale Releases", value: "STALE_CLAIM_RELEASED" },
              ].map((opt) => (
                <Button
                  key={opt.value}
                  variant={auditActionFilter === opt.value ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setAuditActionFilter(opt.value);
                    fetchAuditLogs(true, opt.value);
                  }}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {auditLoading && auditLogs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="w-7 h-7 animate-spin mb-2 text-primary" />
                <p className="text-sm">Loading immutable audit log...</p>
              </div>
            ) : auditLogs.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
                <p>No Admin audit events recorded for this filter yet.</p>
              </div>
            ) : (
              <>
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="mushaf-audit-log-caption"
                  className="hidden md:block overflow-auto max-h-[520px] rounded-lg border"
                >
                  <table className="w-full text-sm border-collapse">
                    <caption id="mushaf-audit-log-caption" className="sr-only">
                      Immutable Mushaf Studio Admin Audit Trail
                    </caption>
                    <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur border-b">
                      <tr className="text-start text-xs uppercase tracking-wider text-muted-foreground">
                        <th scope="col" className="py-3 px-4 font-semibold">Timestamp (UTC)</th>
                        <th scope="col" className="py-3 px-4 font-semibold">Actor</th>
                        <th scope="col" className="py-3 px-4 font-semibold">Action</th>
                        <th scope="col" className="py-3 px-4 font-semibold">Target</th>
                        <th scope="col" className="py-3 px-4 font-semibold">IP</th>
                        <th scope="col" className="py-3 px-4 font-semibold">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {auditLogs.map((entry) => (
                        <tr key={entry.id} className="hover:bg-muted/30 align-top">
                          <th scope="row" className="py-3 px-4 font-mono text-xs font-normal whitespace-nowrap text-start">
                            {new Date(entry.created_at).toLocaleString()}
                          </th>
                          <td className="py-3 px-4 text-xs font-medium break-all">
                            {entry.actor_email}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <Badge variant={getAuditBadgeVariant(entry.action_type)} className="font-mono text-[11px]">
                              {entry.action_type}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs break-all">
                            {entry.target_slug || "—"}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-muted-foreground whitespace-nowrap">
                            {entry.ip_address || "unknown"}
                          </td>
                          <td dir="auto" className="py-3 px-4 text-xs text-muted-foreground max-w-sm break-words">
                            {formatAuditMetadata(entry.metadata_json)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Responsive stacked cards for narrow viewports */}
                <div className="md:hidden space-y-3">
                  {auditLogs.map((entry) => (
                    <div key={entry.id} className="p-3.5 rounded-lg border bg-card space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <Badge variant={getAuditBadgeVariant(entry.action_type)} className="font-mono text-[11px]">
                          {entry.action_type}
                        </Badge>
                        <span className="font-mono text-muted-foreground">
                          {new Date(entry.created_at).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold">Actor:</span>{" "}
                        <span className="break-all">{entry.actor_email}</span>
                      </div>
                      {entry.target_slug && (
                        <div>
                          <span className="font-semibold">Target:</span>{" "}
                          <code className="font-mono break-all">{entry.target_slug}</code>
                        </div>
                      )}
                      <div className="text-muted-foreground font-mono">
                        IP: {entry.ip_address || "unknown"}
                      </div>
                      <div dir="auto" className="text-muted-foreground bg-muted/40 rounded p-2 break-words">
                        {formatAuditMetadata(entry.metadata_json)}
                      </div>
                    </div>
                  ))}
                </div>

                {auditHasMore && (
                  <div className="flex justify-center pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={auditLoading}
                      onClick={() => fetchAuditLogs(false)}
                    >
                      {auditLoading ? (
                        <Loader2 className="w-4 h-4 me-1.5 animate-spin" />
                      ) : null}
                      Load Older Logs
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "queue" && previewTask && (
        <Card className="border-primary/40 shadow-lg">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg">
                Spot-Check Coordinate Preview: {previewTask.name} (Page {previewPage}/604)
              </CardTitle>
              <CardDescription>
                Inspecting live SQLite glyph bounding boxes over the sanitized Mushaf page.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={previewPage <= 1 || previewLoading}
                onClick={() => loadPreviewPage(previewTask, previewPage - 1)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadPreviewPage(previewTask, 1)}
              >
                P.1
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadPreviewPage(previewTask, 2)}
              >
                P.2
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadPreviewPage(previewTask, 3)}
              >
                P.3
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={previewPage >= 604 || previewLoading}
                onClick={() => loadPreviewPage(previewTask, previewPage + 1)}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPreviewTask(null);
                  setPreviewData(null);
                }}
              >
                Close
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {previewLoading || !previewData ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : (
              <div className="flex justify-center bg-muted/30 p-4 rounded-lg overflow-auto">
                <div
                  className="relative bg-[#FFFDF8] shadow-md border"
                  style={{ width: 420, height: 629 }}
                >
                  <img
                    src={`${baseServiceUrl.replace(/\/api(\/v1\/mushaf-processor)?$/, "")}${previewData.image_url}`}
                    alt={`Page ${previewPage}`}
                    className="w-full h-full object-fill"
                  />
                  <svg
                    viewBox={`0 0 ${previewData.width} ${previewData.height}`}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    {previewData.glyphs.map((g) => {
                      const x = Math.min(g.min_x, g.max_x);
                      const w = Math.max(4, Math.abs(g.max_x - g.min_x));
                      const y = Math.min(g.min_y, g.max_y);
                      const h = Math.max(4, Math.abs(g.max_y - g.min_y));
                      const isBad = g.min_x >= g.max_x;
                      return (
                        <rect
                          key={g.glyph_id}
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          fill={
                            isBad
                              ? "rgba(239, 68, 68, 0.35)"
                              : "rgba(16, 185, 129, 0.18)"
                          }
                          stroke={isBad ? "#ef4444" : "#10b981"}
                          strokeWidth={2}
                        />
                      );
                    })}
                  </svg>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "queue" && (
        <Card>
          <CardHeader>
          <CardTitle>Mushaf Tasks ({filteredTasks.length})</CardTitle>
          <CardDescription>
            Once approved, pages and databases are copied to{" "}
            <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
              riwayahs/&#123;riwayah&#125;/pages/&#123;resolution&#125;/
            </code>{" "}
            and{" "}
            <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
              riwayahs/&#123;riwayah&#125;/databases/
            </code>{" "}
            in production R2.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="w-8 h-8 animate-spin mb-3 text-primary" />
              <p>Loading Mushaf tasks...</p>
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
              <p>No Mushaf tasks in this filter state.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTasks.map((task) => {
                const isBusy = processingSlug === task.slug;
                const surahsCount =
                  task.validation_summary?.total_surahs_detected ?? 0;
                const invertedCount =
                  task.validation_summary?.inverted_boxes_count ?? 0;

                return (
                  <div
                    key={task.id}
                    className="p-4 rounded-xl border bg-card hover:bg-muted/30 transition-colors space-y-3"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-base">
                            {task.name}
                          </span>
                          <Badge
                            variant={
                              task.status === "APPROVED"
                                ? "default"
                                : task.status === "IN_REVIEW"
                                ? "secondary"
                                : "outline"
                            }
                          >
                            {task.status}
                          </Badge>
                          <Badge variant="outline" className="font-mono text-xs">
                            {task.source_type}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground font-mono mt-1">
                          Staging: {task.r2_staging_prefix} • Res: {task.resolution}
                          {task.r2_production_prefix
                            ? ` • Production: ${task.r2_production_prefix}`
                            : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="secondary" className="text-xs">
                          Verified: {task.verified_pages_count}/{task.total_pages}
                        </Badge>
                        {task.source_type !== "UNPROCESSED" && (
                          <>
                            <Badge
                              variant={surahsCount >= 114 ? "secondary" : "destructive"}
                              className="text-xs"
                            >
                              Surahs: {surahsCount}/114
                            </Badge>
                            <Badge
                              variant={
                                task.anomalous_pages.length === 0
                                  ? "secondary"
                                  : "destructive"
                              }
                              className="text-xs"
                            >
                              Anomalous Pages: {task.anomalous_pages.length} ({invertedCount} inverted)
                            </Badge>
                          </>
                        )}
                      </div>
                    </div>

                    {(task.submitted_by || task.reviewer_notes) && (
                      <div className="text-xs bg-muted/50 p-2.5 rounded-lg border">
                        {task.submitted_by && (
                          <span className="font-semibold me-2">
                            Submitted by {task.submitted_by}:
                          </span>
                        )}
                        <span>{task.reviewer_notes}</span>
                      </div>
                    )}

                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-border/50">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-muted-foreground">
                          Production Riwayah Key:
                        </span>
                        <Input
                          value={riwayahOverrides[task.slug] ?? task.riwayah}
                          onChange={(e) =>
                            setRiwayahOverrides((prev) => ({
                              ...prev,
                              [task.slug]: e.target.value,
                            }))
                          }
                          className="h-8 w-36 text-xs font-mono"
                          placeholder="e.g. bazzi"
                        />
                        <Input
                          value={adminNotes[task.slug] ?? ""}
                          onChange={(e) =>
                            setAdminNotes((prev) => ({
                              ...prev,
                              [task.slug]: e.target.value,
                            }))
                          }
                          className="h-8 w-56 text-xs"
                          placeholder="Reviewer notes (optional)..."
                        />
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => loadPreviewPage(task, 1)}
                        >
                          <Eye className="w-4 h-4 me-1.5" />
                          Spot-Check Pages
                        </Button>

                        {task.anomalous_pages.length > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleAutoRepair(task)}
                          >
                            <Sparkles className="w-4 h-4 me-1.5 text-amber-500" />
                            Auto-Repair
                          </Button>
                        )}

                        {task.status !== "APPROVED" && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive border-destructive/40 hover:bg-destructive/10"
                            disabled={isBusy}
                            onClick={() => handleReject(task)}
                          >
                            <XCircle className="w-4 h-4 me-1.5" />
                            Request Changes
                          </Button>
                        )}

                        <Button
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleApproveAndFinalize(task)}
                        >
                          {isBusy ? (
                            <Loader2 className="w-4 h-4 me-1.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 me-1.5" />
                          )}
                          Approve & Finalize to R2
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      )}

      {/* Spot-Check Preview Modal */}
      <Dialog
        open={!!previewTask}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewTask(null);
            setPreviewData(null);
            setPageOcrReport(null);
          }
        }}
      >
        <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-4">
          <DialogHeader className="flex flex-row items-center justify-between space-y-0 pb-3 border-b">
            <div>
              <DialogTitle className="text-base flex items-center gap-2">
                <Eye className="w-4 h-4 text-primary" />
                Spot-Check: {previewTask?.name}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Page {previewPage} of {previewTask?.total_pages || 604} | {previewTask?.riwayah}
              </DialogDescription>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous Mushaf page"
                className="h-8 w-8"
                disabled={previewPage <= 1 || previewLoading}
                onClick={() => previewTask && loadPreviewPage(previewTask, previewPage - 1)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-xs font-mono font-medium px-1">
                {previewPage} / {previewTask?.total_pages || 604}
              </span>
              <Button
                variant="outline"
                size="icon"
                aria-label="Next Mushaf page"
                className="h-8 w-8"
                disabled={
                  previewPage >= (previewTask?.total_pages || 604) ||
                  previewLoading
                }
                onClick={() => previewTask && loadPreviewPage(previewTask, previewPage + 1)}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>

              <Button
                size="sm"
                variant={
                  pageOcrReport?.mismatched_markers
                    ? "destructive"
                    : "secondary"
                }
                className="h-8 text-xs ms-2"
                disabled={ocrLoading || previewLoading}
                onClick={runPageOcr}
              >
                {ocrLoading ? (
                  <Loader2 className="w-3.5 h-3.5 me-1.5 animate-spin" />
                ) : (
                  <BookOpenCheck className="w-3.5 h-3.5 me-1.5" />
                )}
                OCR Ayah Check
              </Button>

              {pageOcrReport && (
                <Badge
                  variant={
                    pageOcrReport.mismatched_markers === 0
                      ? "secondary"
                      : "destructive"
                  }
                  className="text-xs font-mono"
                >
                  {pageOcrReport.mismatched_markers === 0
                    ? `✓ ${pageOcrReport.verified_markers}/${pageOcrReport.total_markers} Verified`
                    : `⚠️ ${pageOcrReport.mismatched_markers} Mismatch`}
                </Badge>
              )}
            </div>
          </DialogHeader>

          {/* Page Image & Overlays */}
          <div className="relative border rounded-lg overflow-auto flex-1 min-h-[400px] max-h-[65vh] flex justify-center bg-muted/20 p-2">
            {previewLoading ? (
              <div className="py-24 flex flex-col items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary mb-2" />
                <p className="text-sm text-muted-foreground">
                  Loading Page {previewPage}...
                </p>
              </div>
            ) : previewData ? (
              <div className="relative inline-block max-h-full">
                <img
                  src={
                    previewData.image_url.startsWith("http")
                      ? previewData.image_url
                      : `${baseServiceUrl.replace(/\/api\/v1\/mushaf-processor\/?$/, "")}${previewData.image_url}`
                  }
                  alt={`Page ${previewPage}`}
                  className="max-h-[62vh] w-auto object-contain select-none shadow-md rounded"
                />
                {/* SVG Overlay for verse markers & OCR status */}
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  viewBox={`0 0 ${previewData.width} ${previewData.height}`}
                >
                  {(pageOcrReport?.results || previewData.markers || []).map(
                    (m: OcrMarkerResult | MarkerData, idx: number) => {
                      const isVerified =
                        m.ocr_status === "VERIFIED" ||
                        (m.expected_ayah != null &&
                          m.ocr_ayah != null &&
                          m.expected_ayah === m.ocr_ayah);
                      const isMismatch = m.ocr_status === "MISMATCH";
                      const strokeColor = isMismatch
                        ? "#ef4444"
                        : isVerified
                        ? "#22c55e"
                        : "#3b82f6";
                      const fillColor = isMismatch
                        ? "rgba(239, 68, 68, 0.25)"
                        : isVerified
                        ? "rgba(34, 197, 94, 0.25)"
                        : "rgba(59, 130, 246, 0.2)";

                      const mw = m.width || 40;
                      const mh = m.height || 40;
                      const cx = m.x + mw / 2;
                      const cy = m.y + mh / 2;
                      const r = Math.max(mw, mh) / 2;

                      return (
                        <g
                          key={m.marker_id || idx}
                          className="pointer-events-auto cursor-pointer"
                        >
                          <title>{`Marker: Sura ${m.sura_number || "?"}, Ayah ${m.expected_ayah ?? m.ayah_number ?? "?"} | OCR: ${m.ocr_ayah ?? "N/A"} (${m.ocr_status || "UNVERIFIED"})`}</title>
                          <circle
                            cx={cx}
                            cy={cy}
                            r={r}
                            stroke={strokeColor}
                            strokeWidth="4"
                            fill={fillColor}
                          />
                          <text
                            x={cx}
                            y={cy + 6}
                            textAnchor="middle"
                            fill={strokeColor}
                            fontSize="20"
                            fontWeight="bold"
                          >
                            {m.ocr_ayah ?? m.expected_ayah ?? m.ayah_number ?? ""}
                          </text>
                        </g>
                      );
                    }
                  )}
                </svg>
              </div>
            ) : null}
          </div>

          {/* OCR Mismatch details if present */}
          {pageOcrReport && pageOcrReport.mismatched_markers > 0 && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 text-xs text-destructive mt-2">
              <div className="font-semibold flex items-center gap-1.5 mb-1">
                <AlertTriangle className="w-4 h-4" />
                OCR Ayah Numeral Mismatch Detected:
              </div>
              <div className="flex flex-wrap gap-2">
                {pageOcrReport.results
                  .filter((r: OcrMarkerResult) => r.ocr_status === "MISMATCH")
                  .map((r: OcrMarkerResult, i: number) => (
                    <span
                      key={i}
                      className="bg-background/80 px-2 py-0.5 rounded border border-destructive/20 font-mono"
                    >
                      Sura {r.sura_number}: Expected Ayah {r.expected_ayah} vs OCR read {r.ocr_ayah}
                    </span>
                  ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
