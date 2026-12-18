import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Ban,
  BellRing,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Eye,
  Mail,
  RefreshCw,
  Send,
  Smartphone,
  Sparkles,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import { useLanguage } from "@/i18n/LanguageContext";
import { adminGet, adminPost } from "@/lib/adminApi";
import {
  formatLocaleDateTime,
  formatLocaleNumber,
} from "@/lib/localeFormat";

interface CampaignSegment {
  audience: "all" | "registered" | "guests";
  languages: string[];
  countries: string[];
  subscriptionTier: string;
  inactiveDays: number | null;
}

interface AdminCampaign {
  id: string;
  title: string;
  body: string;
  channels: string[];
  emailTemplate: string | null;
  segmentFilter: CampaignSegment;
  status: string;
  scheduledAt: string | null;
  respectPrayerWindows: boolean;
  respectUserTimezone: boolean;
  estimatedAudience: number;
  sentCount: number;
  deliveredCount: number;
  openedCount: number;
  bouncedCount: number;
  createdBy: string;
  createdAt: string;
}

interface CampaignsResponse {
  success: boolean;
  items: AdminCampaign[];
  nextCursor: string | null;
  hasMore: boolean;
  summary: {
    total: number;
    scheduled: number;
    sent: number;
    totalDelivered: number;
    totalOpened: number;
    totalBounced: number;
  };
}

interface EstimateResponse {
  success: boolean;
  estimatedReach: number;
  activeDeviceUsers: number;
  suppressedEmailCount: number;
}

interface PreviewResponse {
  html?: string;
  subject?: string;
}

const ALL_LANG_CODES = [
  "en",
  "ar",
  "ur",
  "fa",
  "fr",
  "id",
  "ms",
  "tr",
  "de",
  "es",
  "ru",
  "bn",
  "hi",
  "zh",
  "ja",
] as const;

function statusBadgeClass(status: string): string {
  switch (status) {
    case "sent":
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
    case "scheduled":
    case "sending":
      return "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30";
    case "cancelled":
    case "failed":
      return "bg-destructive/15 text-destructive border-destructive/30";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export function NotificationManagement() {
  const { language, dir } = useLanguage();
  const isRtl = dir === "rtl";
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState("all");
  const [cursorStack, setCursorStack] = useState<Array<string | null>>([null]);
  const currentCursor = cursorStack[cursorStack.length - 1] ?? null;

  // Campaign composer state
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [channels, setChannels] = useState<string[]>(["in_app", "push"]);
  const [emailTemplate, setEmailTemplate] = useState("ramadan-khatmah");
  const [audience, setAudience] = useState<"all" | "registered" | "guests">(
    "registered",
  );
  const [selectedLangs, setSelectedLangs] = useState<string[]>([]);
  const [countriesInput, setCountriesInput] = useState("");
  const [subscriptionTier, setSubscriptionTier] = useState("all");
  const [inactiveDays, setInactiveDays] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [respectPrayerWindows, setRespectPrayerWindows] = useState(true);
  const [respectUserTimezone, setRespectUserTimezone] = useState(true);
  const [previewHtml, setPreviewHtml] = useState<string>("");
  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);

  const segmentFilter = useMemo(
    () => ({
      audience,
      languages: selectedLangs,
      countries: countriesInput
        .split(",")
        .map((c) => c.trim().toUpperCase())
        .filter((c) => c.length === 2),
      subscriptionTier,
      inactiveDays: inactiveDays ? Number(inactiveDays) : null,
    }),
    [audience, selectedLangs, countriesInput, subscriptionTier, inactiveDays],
  );

  const campaignsQuery = useQuery({
    queryKey: ["admin", "notification-campaigns", { statusFilter, currentCursor }],
    queryFn: ({ signal }) =>
      adminGet<CampaignsResponse>(
        "/api/v1/notifications/admin/campaigns",
        {
          status: statusFilter !== "all" ? statusFilter : undefined,
          limit: 20,
          cursor: currentCursor || undefined,
        },
        signal,
      ),
    placeholderData: (prev) => prev,
  });

  const estimateMutation = useMutation({
    mutationFn: () =>
      adminPost<EstimateResponse>(
        "/api/v1/notifications/admin/campaigns/estimate",
        { segmentFilter },
      ),
    onSuccess: (data) => {
      setEstimate(data);
      toast.success(
        `Estimated reach: ${formatLocaleNumber(data.estimatedReach, language)} users.`,
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to estimate audience.",
      );
    },
  });

  const previewMutation = useMutation({
    mutationFn: () =>
      adminPost<PreviewResponse>("/api/v1/notifications/emails/preview", {
        template: emailTemplate,
        locale: selectedLangs[0] || language,
        props: {
          title: title || "QurApp Announcement",
          body: body || "Assalamu Alaikum — explore what is new on QurApp.",
          name: "Beloved Learner",
        },
      }),
    onSuccess: (data) => {
      setPreviewHtml(typeof data?.html === "string" ? data.html : "");
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to render email preview.",
      );
    },
  });

  const createMutation = useMutation({
    mutationFn: (mode: "draft" | "scheduled") =>
      adminPost<{ success: boolean; campaign: AdminCampaign }>(
        "/api/v1/notifications/admin/campaigns",
        {
          title: title.trim(),
          body: body.trim(),
          channels,
          emailTemplate: channels.includes("email") ? emailTemplate : null,
          segmentFilter,
          status: mode,
          scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
          respectPrayerWindows,
          respectUserTimezone,
          idempotencyKey: `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
      ),
    onSuccess: (_data, mode) => {
      toast.success(
        mode === "draft"
          ? "Campaign saved as draft."
          : "Campaign scheduled for dispatch.",
      );
      setTitle("");
      setBody("");
      setScheduledAt("");
      setEstimate(null);
      setPreviewHtml("");
      void queryClient.invalidateQueries({
        queryKey: ["admin", "notification-campaigns"],
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to create campaign.",
      );
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (campaignId: string) =>
      adminPost(
        `/api/v1/notifications/admin/campaigns/${encodeURIComponent(campaignId)}/cancel`,
      ),
    onSuccess: () => {
      toast.success("Campaign cancelled.");
      void queryClient.invalidateQueries({
        queryKey: ["admin", "notification-campaigns"],
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to cancel campaign.",
      );
    },
  });

  const toggleChannel = useCallback((channel: string, checked: boolean) => {
    setChannels((prev) =>
      checked
        ? prev.includes(channel)
          ? prev
          : [...prev, channel]
        : prev.filter((c) => c !== channel),
    );
  }, []);

  const toggleLang = useCallback((code: string) => {
    setSelectedLangs((prev) =>
      prev.includes(code) ? prev.filter((l) => l !== code) : [...prev, code],
    );
  }, []);

  if (campaignsQuery.isLoading && !campaignsQuery.data) {
    return <PageSkeleton />;
  }

  const summary = campaignsQuery.data?.summary ?? {
    total: 0,
    scheduled: 0,
    sent: 0,
    totalDelivered: 0,
    totalOpened: 0,
    totalBounced: 0,
  };
  const items = campaignsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <BellRing className="h-6 w-6 text-primary shrink-0" aria-hidden="true" />
            <span>Notification &amp; Email Campaign Studio</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            Segmented In-App, Push, and Resend Email campaigns powered by{" "}
            <span className="font-mono" dir="ltr">
              notification-service
            </span>
            . Prayer-aware and timezone-respecting delivery.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void campaignsQuery.refetch()}
          disabled={campaignsQuery.isFetching}
        >
          <RefreshCw
            className={`h-4 w-4 me-2 ${campaignsQuery.isFetching ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>

      {/* Delivery Telemetry KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Total Campaigns", value: summary.total },
          { label: "Scheduled", value: summary.scheduled },
          { label: "Sent", value: summary.sent },
          { label: "Delivered", value: summary.totalDelivered },
          { label: "Opened", value: summary.totalOpened },
          { label: "Bounced", value: summary.totalBounced },
        ].map((kpi) => (
          <Card key={kpi.label} className="min-w-0">
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground truncate">
                {kpi.label}
              </p>
              <p className="text-xl font-bold text-foreground mt-1 tabular-nums">
                {formatLocaleNumber(kpi.value, language)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="composer" className="space-y-4">
        <TabsList>
          <TabsTrigger value="composer">Campaign Composer</TabsTrigger>
          <TabsTrigger value="history">
            Campaign History ({formatLocaleNumber(summary.total, language)})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="composer" className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <Card className="xl:col-span-7">
              <CardHeader>
                <CardTitle className="text-base">Compose Campaign</CardTitle>
                <CardDescription>
                  Configure copy, channels, audience segmentation, and quiet
                  prayer window rules.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-title">Campaign Title</Label>
                  <Input
                    id="campaign-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Ramadan Khatmah Circle Opens Tonight"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-body">Message Body</Label>
                  <Textarea
                    id="campaign-body"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Write localized, concise guidance..."
                    rows={4}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Delivery Channels</Label>
                  <div className="flex flex-wrap gap-3">
                    {[
                      { id: "in_app", label: "In-App", icon: BellRing },
                      { id: "push", label: "FCM Push", icon: Smartphone },
                      { id: "email", label: "Resend Email", icon: Mail },
                    ].map((ch) => {
                      const Icon = ch.icon;
                      return (
                        <label
                          key={ch.id}
                          className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium cursor-pointer hover:bg-muted/40"
                        >
                          <Checkbox
                            checked={channels.includes(ch.id)}
                            onCheckedChange={(v) =>
                              toggleChannel(ch.id, v === true)
                            }
                          />
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{ch.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {channels.includes("email") && (
                  <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                    <div className="space-y-1.5 flex-1">
                      <Label htmlFor="email-template">Email Template</Label>
                      <Select
                        value={emailTemplate}
                        onValueChange={setEmailTemplate}
                      >
                        <SelectTrigger id="email-template">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ramadan-khatmah">
                            Ramadan Khatmah
                          </SelectItem>
                          <SelectItem value="release-digest">
                            Release Digest
                          </SelectItem>
                          <SelectItem value="majlis-invite">
                            Majlis Invite
                          </SelectItem>
                          <SelectItem value="custom">Custom</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button
                      variant="outline"
                      type="button"
                      disabled={previewMutation.isPending}
                      onClick={() => previewMutation.mutate()}
                    >
                      <Eye className="h-4 w-4 me-2" aria-hidden="true" />
                      {previewMutation.isPending
                        ? "Rendering..."
                        : "Preview HTML"}
                    </Button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Audience</Label>
                    <Select
                      value={audience}
                      onValueChange={(v) =>
                        setAudience(v as "all" | "registered" | "guests")
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="registered">
                          Registered Users
                        </SelectItem>
                        <SelectItem value="all">All Users</SelectItem>
                        <SelectItem value="guests">Guests Only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Subscription Tier</Label>
                    <Select
                      value={subscriptionTier}
                      onValueChange={setSubscriptionTier}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Tiers</SelectItem>
                        <SelectItem value="free">Free</SelectItem>
                        <SelectItem value="supporter">Supporter</SelectItem>
                        <SelectItem value="plus">Plus</SelectItem>
                        <SelectItem value="scholar">Scholar</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inactive-days">Inactive Days</Label>
                    <Input
                      id="inactive-days"
                      type="text"
                      inputMode="numeric"
                      value={inactiveDays}
                      onChange={(e) =>
                        setInactiveDays(e.target.value.replace(/[^0-9]/g, ""))
                      }
                      placeholder="Optional (e.g. 7)"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="countries-input">
                    Countries (ISO-2 comma separated)
                  </Label>
                  <Input
                    id="countries-input"
                    value={countriesInput}
                    onChange={(e) => setCountriesInput(e.target.value)}
                    placeholder="e.g. EG, SA, GB, US, ID"
                  />
                </div>

                <div className="space-y-2">
                  <Label>
                    Target Languages (
                    {selectedLangs.length === 0
                      ? "All 15"
                      : selectedLangs.length}
                    )
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_LANG_CODES.map((code) => {
                      const active = selectedLangs.includes(code);
                      return (
                        <Button
                          key={code}
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          className="h-7 px-2.5 text-[11px] uppercase"
                          onClick={() => toggleLang(code)}
                        >
                          {code}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border">
                  <label className="flex items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs cursor-pointer">
                    <span>Respect Prayer Time Windows</span>
                    <Switch
                      checked={respectPrayerWindows}
                      onCheckedChange={setRespectPrayerWindows}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs cursor-pointer">
                    <span>Respect User Local Timezone</span>
                    <Switch
                      checked={respectUserTimezone}
                      onCheckedChange={setRespectUserTimezone}
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="schedule-at">Schedule Time (optional)</Label>
                  <Input
                    id="schedule-at"
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={estimateMutation.isPending}
                    onClick={() => estimateMutation.mutate()}
                  >
                    <Users className="h-4 w-4 me-2" aria-hidden="true" />
                    {estimateMutation.isPending
                      ? "Estimating..."
                      : "Estimate Reach"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={
                      createMutation.isPending ||
                      !title.trim() ||
                      !body.trim() ||
                      channels.length === 0
                    }
                    onClick={() => createMutation.mutate("draft")}
                  >
                    Save Draft
                  </Button>
                  <Button
                    type="button"
                    disabled={
                      createMutation.isPending ||
                      !title.trim() ||
                      !body.trim() ||
                      channels.length === 0
                    }
                    onClick={() => createMutation.mutate("scheduled")}
                  >
                    <Send className="h-4 w-4 me-2" aria-hidden="true" />
                    {createMutation.isPending
                      ? "Scheduling..."
                      : "Schedule Campaign"}
                  </Button>
                </div>

                {estimate && (
                  <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-medium text-foreground">
                      <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>
                        Estimated Reach:{" "}
                        {formatLocaleNumber(estimate.estimatedReach, language)}
                      </span>
                    </div>
                    <span className="text-muted-foreground">
                      Active Devices:{" "}
                      {formatLocaleNumber(estimate.activeDeviceUsers, language)}{" "}
                      · Suppressed Emails:{" "}
                      {formatLocaleNumber(
                        estimate.suppressedEmailCount,
                        language,
                      )}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="xl:col-span-5 flex flex-col">
              <CardHeader>
                <CardTitle className="text-base">
                  Sandboxed Email Preview
                </CardTitle>
                <CardDescription>
                  Rendered strictly inside an isolated{" "}
                  <code className="font-mono">sandbox=&quot;&quot;</code> iframe.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col">
                {previewHtml ? (
                  <iframe
                    title="Email Template Preview"
                    sandbox=""
                    srcDoc={previewHtml}
                    className="w-full min-h-[420px] flex-1 rounded-lg border border-border bg-white"
                  />
                ) : (
                  <div className="flex-1 min-h-[280px] rounded-lg border border-dashed border-border flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
                    Enable the Resend Email channel and click &ldquo;Preview
                    HTML&rdquo; to inspect the sanitized email layout.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setCursorStack([null]);
              }}
            >
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="sending">Sending</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {campaignsQuery.isError && (
            <Card className="border-destructive/40 bg-destructive/5">
              <CardContent className="p-4 flex items-center gap-2 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {campaignsQuery.error instanceof Error
                    ? campaignsQuery.error.message
                    : "Failed to load campaigns."}
                </span>
              </CardContent>
            </Card>
          )}

          {items.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                No campaigns found for this status filter.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {items.map((c) => (
                <Card key={c.id}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-foreground truncate">
                            {c.title}
                          </h3>
                          <Badge className={statusBadgeClass(c.status)}>
                            {c.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                          {c.body}
                        </p>
                      </div>
                      {(c.status === "draft" || c.status === "scheduled") && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={cancelMutation.isPending}
                          onClick={() => cancelMutation.mutate(c.id)}
                        >
                          <Ban className="h-3.5 w-3.5 me-1.5" aria-hidden="true" />
                          Cancel
                        </Button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-2 border-t border-border">
                      <span>
                        Channels:{" "}
                        <strong className="text-foreground">
                          {c.channels.join(", ")}
                        </strong>
                      </span>
                      <span>
                        Reach Est.:{" "}
                        <strong className="text-foreground tabular-nums">
                          {formatLocaleNumber(c.estimatedAudience, language)}
                        </strong>
                      </span>
                      <span>
                        Delivered:{" "}
                        <strong className="text-foreground tabular-nums">
                          {formatLocaleNumber(c.deliveredCount, language)}
                        </strong>
                      </span>
                      <span>
                        Opened:{" "}
                        <strong className="text-foreground tabular-nums">
                          {formatLocaleNumber(c.openedCount, language)}
                        </strong>
                      </span>
                      {c.scheduledAt && (
                        <span className="flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatLocaleDateTime(c.scheduledAt, language)}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setCursorStack((prev) =>
                  prev.length > 1 ? prev.slice(0, -1) : prev,
                )
              }
              disabled={cursorStack.length <= 1 || campaignsQuery.isFetching}
            >
              {isRtl ? (
                <ChevronRight className="h-4 w-4 me-1" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4 me-1" aria-hidden="true" />
              )}
              Previous
            </Button>
            <span className="text-xs text-muted-foreground">
              Page {formatLocaleNumber(cursorStack.length, language)}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (
                  !campaignsQuery.data?.hasMore ||
                  !campaignsQuery.data?.nextCursor
                ) {
                  return;
                }
                setCursorStack((prev) => [
                  ...prev,
                  campaignsQuery.data!.nextCursor,
                ]);
              }}
              disabled={
                !campaignsQuery.data?.hasMore || campaignsQuery.isFetching
              }
            >
              Next
              {isRtl ? (
                <ChevronLeft className="h-4 w-4 ms-1" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4 ms-1" aria-hidden="true" />
              )}
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
