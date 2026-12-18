import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Layers,
  RefreshCw,
  Search,
  Webhook,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import { useLanguage } from "@/i18n/LanguageContext";
import { adminGet, adminPost } from "@/lib/adminApi";
import {
  formatLocaleDate,
  formatLocaleDateTime,
  formatLocaleNumber,
  isolateBidi,
} from "@/lib/localeFormat";

interface SubscriptionItem {
  id: string;
  userId: string;
  status: string;
  provider: string;
  productId: string | null;
  originalTransactionId: string | null;
  environment: string | null;
  autoRenew: boolean;
  expiresAt: string | null;
  gracePeriodExpiresAt: string | null;
  createdAt: string;
  plan?: { id: string; code: string; name: string } | null;
  user?: {
    id: string;
    username?: string | null;
    displayName?: string | null;
    email?: string | null;
    countryCode?: string | null;
  } | null;
}

interface SubscriptionsResponse {
  success: boolean;
  items: SubscriptionItem[];
  nextCursor: string | null;
  hasMore: boolean;
  summary: {
    byStatus: Record<string, number>;
    byProvider: Record<string, number>;
  };
}

interface PlanItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  status: string;
  _count?: { subscriptions: number };
  planEntitlements: Array<{
    id: string;
    limit: number | null;
    period: string | null;
    entitlement: { code: string; name: string; category: string };
  }>;
}

interface WebhookEventItem {
  id: string;
  eventId: string;
  provider: string;
  eventType: string;
  processedAt: string;
}

function subBadgeClass(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
    case "GRACE_PERIOD":
      return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
    case "EXPIRED":
    case "CANCELLED":
    case "SUSPENDED":
      return "bg-destructive/15 text-destructive border-destructive/30";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export function BillingAndSubscriptionsConsole() {
  const { language, dir } = useLanguage();
  const isRtl = dir === "rtl";
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [providerFilter, setProviderFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [cursorStack, setCursorStack] = useState<Array<string | null>>([null]);
  const [whCursorStack, setWhCursorStack] = useState<Array<string | null>>([null]);
  const [whProviderFilter, setWhProviderFilter] = useState("all");

  const [graceTarget, setGraceTarget] = useState<SubscriptionItem | null>(null);
  const [graceDays, setGraceDays] = useState("7");
  const [graceReason, setGraceReason] = useState("");

  const currentCursor = cursorStack[cursorStack.length - 1] ?? null;
  const currentWhCursor = whCursorStack[whCursorStack.length - 1] ?? null;

  const healthQuery = useQuery({
    queryKey: ["admin", "billing-health"],
    queryFn: ({ signal }) =>
      adminGet<{ ok: boolean; verification?: Record<string, unknown> }>(
        "/api/v1/users/billing/health",
        undefined,
        signal,
      ),
    retry: 1,
  });

  const subsQuery = useQuery({
    queryKey: [
      "admin",
      "subscriptions",
      { statusFilter, providerFilter, appliedSearch, currentCursor },
    ],
    queryFn: ({ signal }) =>
      adminGet<SubscriptionsResponse>(
        "/api/v1/users/admin/subscriptions",
        {
          status: statusFilter !== "ALL" ? statusFilter : undefined,
          provider: providerFilter !== "all" ? providerFilter : undefined,
          q: appliedSearch.trim() || undefined,
          limit: 25,
          cursor: currentCursor || undefined,
        },
        signal,
      ),
    placeholderData: (prev) => prev,
  });

  const plansQuery = useQuery({
    queryKey: ["admin", "billing-plans"],
    queryFn: ({ signal }) =>
      adminGet<{ success: boolean; items: PlanItem[] }>(
        "/api/v1/users/admin/plans",
        undefined,
        signal,
      ),
  });

  const webhooksQuery = useQuery({
    queryKey: [
      "admin",
      "billing-webhooks",
      { whProviderFilter, currentWhCursor },
    ],
    queryFn: ({ signal }) =>
      adminGet<{
        success: boolean;
        items: WebhookEventItem[];
        nextCursor: string | null;
        hasMore: boolean;
      }>(
        "/api/v1/users/admin/billing/webhooks",
        {
          provider: whProviderFilter !== "all" ? whProviderFilter : undefined,
          limit: 30,
          cursor: currentWhCursor || undefined,
        },
        signal,
      ),
  });

  const graceMutation = useMutation({
    mutationFn: (payload: { id: string; days: number; reason: string }) =>
      adminPost(
        `/api/v1/users/admin/subscriptions/${encodeURIComponent(payload.id)}/grant-grace`,
        { days: payload.days, reason: payload.reason },
      ),
    onSuccess: () => {
      toast.success("Grace period granted and audited.");
      setGraceTarget(null);
      setGraceDays("7");
      setGraceReason("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "subscriptions"] });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to grant grace period.",
      );
    },
  });

  if (subsQuery.isLoading && !subsQuery.data) {
    return <PageSkeleton />;
  }

  const summary = subsQuery.data?.summary ?? {
    byStatus: {},
    byProvider: {},
  };
  const subs = subsQuery.data?.items ?? [];
  const plans = plansQuery.data?.items ?? [];
  const webhooks = webhooksQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <CreditCard className="h-6 w-6 text-primary shrink-0" aria-hidden="true" />
            <span>Billing, Subscriptions &amp; Entitlements</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            Manage StoreKit 2, Google Play, Stripe, and internal subscriptions,
            grace periods, plan entitlements, and webhook ingestion health.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void subsQuery.refetch();
            void plansQuery.refetch();
            void webhooksQuery.refetch();
            void healthQuery.refetch();
          }}
        >
          <RefreshCw className="h-4 w-4 me-2" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {/* Billing Health Readiness Banner */}
      <Card
        className={
          healthQuery.data?.ok
            ? "border-emerald-500/30 bg-emerald-500/5"
            : "border-amber-500/30 bg-amber-500/5"
        }
      >
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            {healthQuery.data?.ok ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
            ) : (
              <Activity className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
            )}
            <span className="font-semibold text-foreground">
              Billing Verification Health:{" "}
              {healthQuery.data?.ok ? "Operational" : "Degraded / Unavailable"}
            </span>
          </div>
          <span className="font-mono text-muted-foreground" dir="ltr">
            /api/v1/users/billing/health
          </span>
        </CardContent>
      </Card>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {[
          { label: "Active", value: summary.byStatus.ACTIVE ?? 0 },
          { label: "Grace", value: summary.byStatus.GRACE_PERIOD ?? 0 },
          { label: "Expired", value: summary.byStatus.EXPIRED ?? 0 },
          { label: "Cancelled", value: summary.byStatus.CANCELLED ?? 0 },
          { label: "Apple", value: summary.byProvider.apple ?? 0 },
          { label: "Google", value: summary.byProvider.google ?? 0 },
          { label: "Stripe", value: summary.byProvider.stripe ?? 0 },
          { label: "Internal", value: summary.byProvider.internal ?? 0 },
        ].map((kpi) => (
          <Card key={kpi.label} className="min-w-0">
            <CardContent className="p-3">
              <p className="text-[11px] text-muted-foreground truncate">
                {kpi.label}
              </p>
              <p className="text-lg font-bold tabular-nums mt-0.5">
                {formatLocaleNumber(kpi.value, language)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="subscriptions" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="subscriptions" className="gap-1.5">
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            Subscriptions
          </TabsTrigger>
          <TabsTrigger value="plans" className="gap-1.5">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Plans &amp; Entitlements
          </TabsTrigger>
          <TabsTrigger value="webhooks" className="gap-1.5">
            <Webhook className="h-3.5 w-3.5" aria-hidden="true" />
            Webhook Log
          </TabsTrigger>
        </TabsList>

        <TabsContent value="subscriptions" className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-col sm:flex-row gap-2">
              <form
                className="flex flex-1 gap-2 min-w-0"
                onSubmit={(e) => {
                  e.preventDefault();
                  setAppliedSearch(searchInput);
                  setCursorStack([null]);
                }}
              >
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="h-4 w-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <Input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search email, user, productId, or originalTransactionId..."
                    className="ps-9"
                  />
                </div>
                <Button type="submit">Search</Button>
              </form>
              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v);
                  setCursorStack([null]);
                }}
              >
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                  <SelectItem value="GRACE_PERIOD">GRACE_PERIOD</SelectItem>
                  <SelectItem value="EXPIRED">EXPIRED</SelectItem>
                  <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={providerFilter}
                onValueChange={(v) => {
                  setProviderFilter(v);
                  setCursorStack([null]);
                }}
              >
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Providers</SelectItem>
                  <SelectItem value="apple">Apple</SelectItem>
                  <SelectItem value="google">Google</SelectItem>
                  <SelectItem value="stripe">Stripe</SelectItem>
                  <SelectItem value="internal">Internal</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {subsQuery.isError && (
            <Card className="border-destructive/40 bg-destructive/5">
              <CardContent className="p-4 flex items-center gap-2 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Failed to load subscriptions.</span>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-start">Subscriber</TableHead>
                      <TableHead className="text-start">Plan</TableHead>
                      <TableHead className="text-start">Provider</TableHead>
                      <TableHead className="text-start">Status</TableHead>
                      <TableHead className="text-start">Expires / Grace</TableHead>
                      <TableHead className="text-end">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subs.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className="text-center py-8 text-sm text-muted-foreground"
                        >
                          No subscriptions match the active filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      subs.map((sub) => (
                        <TableRow key={sub.id}>
                          <TableCell>
                            <div className="min-w-0">
                              <div className="font-medium truncate">
                                {sub.user?.displayName ||
                                  sub.user?.username ||
                                  sub.userId}
                              </div>
                              <div
                                className="text-xs text-muted-foreground truncate"
                                dir="ltr"
                              >
                                {sub.user?.email
                                  ? isolateBidi(sub.user.email, "ltr")
                                  : "—"}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {sub.plan?.name || sub.plan?.code || "—"}
                            </Badge>
                          </TableCell>
                          <TableCell className="capitalize text-xs">
                            {sub.provider}
                          </TableCell>
                          <TableCell>
                            <Badge className={subBadgeClass(sub.status)}>
                              {sub.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            <div>
                              {sub.expiresAt
                                ? formatLocaleDate(sub.expiresAt, language)
                                : "—"}
                            </div>
                            {sub.gracePeriodExpiresAt && (
                              <div className="text-amber-600 dark:text-amber-400">
                                Grace:{" "}
                                {formatLocaleDate(
                                  sub.gracePeriodExpiresAt,
                                  language,
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-end">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setGraceTarget(sub);
                                setGraceDays("7");
                                setGraceReason("");
                              }}
                            >
                              <Clock className="h-3.5 w-3.5 me-1.5" aria-hidden="true" />
                              Grant Grace
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center justify-between gap-2 p-4 border-t border-border">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setCursorStack((prev) =>
                      prev.length > 1 ? prev.slice(0, -1) : prev,
                    )
                  }
                  disabled={cursorStack.length <= 1}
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
                  disabled={!subsQuery.data?.hasMore}
                  onClick={() => {
                    if (!subsQuery.data?.nextCursor) return;
                    setCursorStack((prev) => [
                      ...prev,
                      subsQuery.data!.nextCursor,
                    ]);
                  }}
                >
                  Next
                  {isRtl ? (
                    <ChevronLeft className="h-4 w-4 ms-1" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-4 w-4 ms-1" aria-hidden="true" />
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="plans" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {plans.length === 0 ? (
            <Card className="lg:col-span-2">
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No subscription plans configured yet.
              </CardContent>
            </Card>
          ) : (
            plans.map((plan) => (
              <Card key={plan.id}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">{plan.name}</CardTitle>
                    <Badge variant="secondary" className="font-mono text-xs">
                      {plan.code}
                    </Badge>
                  </div>
                  <CardDescription>
                    {plan.description || "Plan entitlements matrix"} ·{" "}
                    {formatLocaleNumber(
                      plan._count?.subscriptions ?? 0,
                      language,
                    )}{" "}
                    subscribers
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {plan.planEntitlements.map((pe) => (
                    <div
                      key={pe.id}
                      className="rounded-md border border-border px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-medium">
                          {pe.entitlement.code}
                        </div>
                        <div className="text-muted-foreground">
                          {pe.entitlement.name}
                        </div>
                      </div>
                      <Badge variant="outline">
                        {pe.limit === null
                          ? "Unlimited"
                          : `${formatLocaleNumber(pe.limit, language)} / ${pe.period || "period"}`}
                      </Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="webhooks" className="space-y-3">
          <div className="flex items-center gap-2">
            <Select
              value={whProviderFilter}
              onValueChange={(v) => {
                setWhProviderFilter(v);
                setWhCursorStack([null]);
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Providers</SelectItem>
                <SelectItem value="apple">Apple StoreKit 2</SelectItem>
                <SelectItem value="google">Google Play RTDN</SelectItem>
                <SelectItem value="stripe">Stripe</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-start">Event ID</TableHead>
                      <TableHead className="text-start">Provider</TableHead>
                      <TableHead className="text-start">Event Type</TableHead>
                      <TableHead className="text-start">Processed At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {webhooks.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="text-center py-8 text-sm text-muted-foreground"
                        >
                          No billing webhook events logged yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      webhooks.map((wh) => (
                        <TableRow key={wh.id}>
                          <TableCell className="font-mono text-xs" dir="ltr">
                            {isolateBidi(wh.eventId, "ltr")}
                          </TableCell>
                          <TableCell className="capitalize text-xs">
                            {wh.provider}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="font-mono text-xs">
                              {wh.eventType}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {formatLocaleDateTime(wh.processedAt, language)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center justify-between gap-2 p-4 border-t border-border">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={whCursorStack.length <= 1}
                  onClick={() =>
                    setWhCursorStack((prev) =>
                      prev.length > 1 ? prev.slice(0, -1) : prev,
                    )
                  }
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!webhooksQuery.data?.hasMore}
                  onClick={() => {
                    if (!webhooksQuery.data?.nextCursor) return;
                    setWhCursorStack((prev) => [
                      ...prev,
                      webhooksQuery.data!.nextCursor,
                    ]);
                  }}
                >
                  Next
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Grant Grace Period Dialog */}
      <Dialog
        open={Boolean(graceTarget)}
        onOpenChange={(open) => {
          if (!open) setGraceTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader className="text-start">
            <DialogTitle>Grant Subscription Grace Period</DialogTitle>
            <DialogDescription>
              Extends access between 1 and 30 days and records an audited outbox
              event.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="grace-days">Days (1–30)</Label>
              <Input
                id="grace-days"
                type="text"
                inputMode="numeric"
                value={graceDays}
                onChange={(e) =>
                  setGraceDays(e.target.value.replace(/[^0-9]/g, ""))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="grace-reason">Reason</Label>
              <Textarea
                id="grace-reason"
                value={graceReason}
                onChange={(e) => setGraceReason(e.target.value)}
                placeholder="e.g., StoreKit billing retry delay"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGraceTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={graceMutation.isPending}
              onClick={() => {
                if (!graceTarget) return;
                const parsedDays = Math.min(
                  30,
                  Math.max(1, parseInt(graceDays || "7", 10) || 7),
                );
                graceMutation.mutate({
                  id: graceTarget.id,
                  days: parsedDays,
                  reason: graceReason.trim() || "Granted by finance admin",
                });
              }}
            >
              {graceMutation.isPending ? "Granting..." : "Grant Grace Period"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
