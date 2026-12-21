import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertCircle, Crown, Download, Globe2, UserCheck, Users, UserX } from "lucide-react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AccessibleChartCard } from "@/components/dashboard/shell/AccessibleChartCard";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import {
  AnalyticsEmptyState,
  KpiSparklineCard,
  SourceFreshnessBanner,
} from "@/components/dashboard/analytics/AnalyticsPrimitives";
import { useDashboardFilters } from "@/context/DashboardFilterContext";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  downloadAnalyticsExport,
  useGrowthAnalytics,
} from "@/lib/analyticsApi";
import { formatLocaleNumber } from "@/lib/localeFormat";

function pct(part: number, whole: number, digits = 2): string {
  if (!whole || whole <= 0) return `${(0).toFixed(digits)}%`;
  return `${((part / whole) * 100).toFixed(digits)}%`;
}

export function GrowthAnalyticsPage() {
  const { language } = useLanguage();
  const { filters } = useDashboardFilters();
  const [exporting, setExporting] = useState(false);
  const [exportingDeletions, setExportingDeletions] = useState(false);

  const growthQuery = useGrowthAnalytics();

  if (growthQuery.isLoading && !growthQuery.data) {
    return <PageSkeleton />;
  }

  const growth = growthQuery.data;
  const f = growth?.premiumFunnel ?? {
    registeredUsers: 0,
    onboardingCompleted: 0,
    activeUsersWindow: 0,
    everSubscribed: 0,
    activePremium: 0,
    graceOrPending: 0,
    churnedPremium: 0,
    onboardingRatePct: 0,
    freeToPremiumRatePct: 0,
    onboardingToPremiumRatePct: 0,
  };

  const windowSignups = (growth?.dailySignups ?? []).reduce(
    (sum, item) => sum + Number(item.new_users || 0),
    0,
  );

  const del = growth?.accountDeletions ?? {
    totalInWindow: 0,
    netGrowthInWindow: windowSignups,
    deletionRatePct: 0,
    hardDeleted: 0,
    anonymizedBillingRetained: 0,
    dailyDeletions: [],
    byReauthMethod: [],
    byReason: [],
  };

  const dailyTrendMap = new Map<
    string,
    { day: string; new_users: number; deletions: number }
  >();
  for (const s of growth?.dailySignups ?? []) {
    const day = String(s.day).slice(0, 10);
    const existing = dailyTrendMap.get(day) ?? { day, new_users: 0, deletions: 0 };
    existing.new_users += Number(s.new_users || 0);
    dailyTrendMap.set(day, existing);
  }
  for (const d of del.dailyDeletions ?? []) {
    const day = String(d.day).slice(0, 10);
    const existing = dailyTrendMap.get(day) ?? { day, new_users: 0, deletions: 0 };
    existing.deletions += Number(d.deletions || 0);
    dailyTrendMap.set(day, existing);
  }
  const dailyAcquisitionVsDeletion = Array.from(dailyTrendMap.values()).sort((a, b) =>
    a.day.localeCompare(b.day),
  );

  const handleExportDeletions = async () => {
    setExportingDeletions(true);
    try {
      await downloadAnalyticsExport("deletions", "csv", {
        range: filters.range,
        locale: filters.locale !== "all" ? filters.locale : undefined,
        platform: filters.platform !== "all" ? filters.platform : undefined,
      });
      toast.success("Account deletions CSV exported.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExportingDeletions(false);
    }
  };

  const funnelSteps = [
    { step: "Registered Users", count: f.registeredUsers },
    { step: "Onboarding Completed", count: f.onboardingCompleted },
    { step: "Active in Window", count: f.activeUsersWindow },
    { step: "Ever Subscribed", count: f.everSubscribed },
    { step: "Active Premium", count: f.activePremium },
  ];

  const providerRows = growth?.premiumByProvider ?? [];

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadAnalyticsExport("growth", "csv", {
        range: filters.range,
        locale: filters.locale !== "all" ? filters.locale : undefined,
        platform: filters.platform !== "all" ? filters.platform : undefined,
      });
      toast.success("Growth CSV exported.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Growth, Acquisition &amp; Premium Conversion
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Registered user acquisition, onboarding completion, Free-to-Premium
          conversion funnel, billing rails, and 15-language monetization telemetry.
        </p>
      </div>

      <SourceFreshnessBanner
        source={growth?.source}
        cacheStatus={growth?.cacheStatus}
        generatedAt={growth?.generatedAt}
        onExport={() => void handleExport()}
        exporting={exporting}
      />

      {growthQuery.isError && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Failed to load growth telemetry. Showing available data.</span>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiSparklineCard
          title="Registered Users"
          valueLabel={formatLocaleNumber(f.registeredUsers, language)}
          icon={Users}
          subtitle={`${formatLocaleNumber(windowSignups, language)} new in window`}
        />
        <KpiSparklineCard
          title="Onboarding Completed"
          valueLabel={formatLocaleNumber(f.onboardingCompleted, language)}
          icon={UserCheck}
          subtitle={`${pct(f.onboardingCompleted, f.registeredUsers)} of registered`}
        />
        <KpiSparklineCard
          title="Active Premium"
          valueLabel={formatLocaleNumber(f.activePremium, language)}
          icon={Crown}
          subtitle={`${pct(f.activePremium, f.registeredUsers)} Free → Premium`}
        />
        <KpiSparklineCard
          title="Account Deletions"
          valueLabel={formatLocaleNumber(del.totalInWindow, language)}
          icon={UserX}
          subtitle={`${del.deletionRatePct.toFixed(2)}% churn · Net ${del.netGrowthInWindow >= 0 ? "+" : ""}${formatLocaleNumber(del.netGrowthInWindow, language)}`}
        />
        <KpiSparklineCard
          title="Active Languages"
          valueLabel={`${formatLocaleNumber(growth?.languages?.length ?? 0, language)} / 15`}
          icon={Globe2}
          subtitle="15-language parity target"
        />
      </div>

      {/* Stepwise Registered -> Premium Conversion Funnel */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <AccessibleChartCard
          title="Registered-to-Premium Conversion Funnel"
          tableCaption="Registered-to-Premium Conversion Funnel"
          description="Step-to-step progression from registered accounts to active paid subscriptions."
          columns={[
            { key: "step", label: "Funnel Step" },
            { key: "count", label: "Users" },
            { key: "rate", label: "% of Registered" },
          ]}
          rows={funnelSteps.map((s) => ({
            step: s.step,
            count: formatLocaleNumber(s.count, language),
            rate: pct(s.count, f.registeredUsers),
          }))}
        >
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelSteps} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis type="number" className="text-xs" />
                <YAxis
                  dataKey="step"
                  type="category"
                  width={145}
                  className="text-xs"
                />
                <Tooltip />
                <Bar
                  dataKey="count"
                  fill="hsl(var(--primary))"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </AccessibleChartCard>

        <AccessibleChartCard
          title="Premium Subscribers by Billing Rail"
          tableCaption="Premium Subscribers by Billing Rail"
          description="Active and historical paid subscribers grouped by payment provider."
          columns={[
            { key: "provider", label: "Provider" },
            { key: "activeCount", label: "Active" },
            { key: "totalCount", label: "Total" },
          ]}
          rows={providerRows.map((r) => ({
            provider: r.provider || "internal",
            activeCount: formatLocaleNumber(Number(r.activeCount || 0), language),
            totalCount: formatLocaleNumber(Number(r.totalCount || 0), language),
          }))}
        >
          {providerRows.length === 0 ? (
            <AnalyticsEmptyState title="No paid subscriptions recorded yet" />
          ) : (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={providerRows} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis type="number" className="text-xs" />
                  <YAxis
                    dataKey="provider"
                    type="category"
                    width={90}
                    className="text-xs"
                  />
                  <Tooltip />
                  <Bar
                    dataKey="activeCount"
                    name="Active"
                    fill="hsl(var(--primary))"
                    radius={[0, 4, 4, 0]}
                  />
                  <Bar
                    dataKey="totalCount"
                    name="Total"
                    fill="hsl(38, 92%, 50%)"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span>
              Grace / Pending:{" "}
              <strong className="text-foreground tabular-nums">
                {formatLocaleNumber(f.graceOrPending, language)}
              </strong>
            </span>
            <span>
              Churned:{" "}
              <strong className="text-foreground tabular-nums">
                {formatLocaleNumber(f.churnedPremium, language)}
              </strong>
            </span>
          </div>
        </AccessibleChartCard>
      </div>

      {/* Daily Registered Signups + Onboarding Drop-off */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Daily Signups vs Account Deletions
            </CardTitle>
            <CardDescription>
              Registered account creations overlaid with permanent account deletions across the selected window.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dailyAcquisitionVsDeletion.length === 0 ? (
              <AnalyticsEmptyState title="No signup or deletion series recorded yet" />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyAcquisitionVsDeletion}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="day" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="new_users"
                      name="Signups"
                      stroke="hsl(var(--primary))"
                      fill="hsl(var(--primary))"
                      fillOpacity={0.18}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="deletions"
                      name="Account Deletions"
                      stroke="hsl(var(--destructive))"
                      fill="hsl(var(--destructive))"
                      fillOpacity={0.15}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Onboarding &amp; Waitlist Breakdown</CardTitle>
            <CardDescription>
              Breakdown by onboardingStatus and waitlist platform requests.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-muted-foreground uppercase">
                Onboarding Status
              </div>
              <div className="flex flex-wrap gap-2">
                {(growth?.onboardingFunnel ?? []).length === 0 ? (
                  <span className="text-xs text-muted-foreground">No records</span>
                ) : (
                  (growth?.onboardingFunnel ?? []).map((item) => (
                    <Badge key={item.status} variant="outline" className="gap-1.5">
                      <span>{item.status}</span>
                      <span className="font-bold tabular-nums">
                        {formatLocaleNumber(item.count, language)}
                      </span>
                    </Badge>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-muted-foreground uppercase">
                Waitlist by Platform
              </div>
              <div className="flex flex-wrap gap-2">
                {(growth?.waitlistByPlatform ?? []).length === 0 ? (
                  <span className="text-xs text-muted-foreground">No records</span>
                ) : (
                  (growth?.waitlistByPlatform ?? []).map((item) => (
                    <Badge key={item.platform} variant="secondary" className="gap-1.5 uppercase">
                      <span>{item.platform}</span>
                      <span className="font-bold tabular-nums">
                        {formatLocaleNumber(item.count, language)}
                      </span>
                    </Badge>
                  ))
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Account Deletions & Store Compliance Telemetry */}
      <AccessibleChartCard
        title="Account Deletions & Compliance Breakdown"
        tableCaption="Account Deletions by Re-authentication Method"
        description="Zero-PII ClickHouse telemetry for permanent account deletions (Apple 5.1.1(v) / Google Play compliance)."
        columns={[
          { key: "method", label: "Re-auth Method" },
          { key: "count", label: "Deletions" },
        ]}
        rows={(del.byReauthMethod ?? []).map((r) => ({
          method: r.method,
          count: formatLocaleNumber(Number(r.count || 0), language),
        }))}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className="gap-1.5">
              <span>Hard-Deleted</span>
              <span className="font-bold tabular-nums">
                {formatLocaleNumber(del.hardDeleted, language)}
              </span>
            </Badge>
            <Badge variant="secondary" className="gap-1.5">
              <span>Billing-Retained (Anonymized)</span>
              <span className="font-bold tabular-nums">
                {formatLocaleNumber(del.anonymizedBillingRetained, language)}
              </span>
            </Badge>
            <Badge variant="outline" className="gap-1.5">
              <span>Net Growth</span>
              <span className="font-bold tabular-nums">
                {del.netGrowthInWindow >= 0 ? "+" : ""}
                {formatLocaleNumber(del.netGrowthInWindow, language)}
              </span>
            </Badge>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleExportDeletions()}
            disabled={exportingDeletions}
            className="gap-1.5"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exportingDeletions ? "Exporting..." : "Export Deletions CSV"}</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-2">
              By Re-authentication Method
            </div>
            {(del.byReauthMethod ?? []).length === 0 ? (
              <AnalyticsEmptyState title="No deletions recorded in this window" />
            ) : (
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={del.byReauthMethod} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis type="number" className="text-xs" allowDecimals={false} />
                    <YAxis
                      dataKey="method"
                      type="category"
                      width={110}
                      className="text-xs"
                    />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Deletions"
                      fill="hsl(var(--destructive))"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase">
              Optional Deletion Reasons
            </div>
            {(del.byReason ?? []).length === 0 ? (
              <span className="text-xs text-muted-foreground">No reasons recorded in this window</span>
            ) : (
              <div className="flex flex-wrap gap-2">
                {del.byReason.map((item) => (
                  <Badge key={item.reason} variant="outline" className="gap-1.5">
                    <span>{item.reason}</span>
                    <span className="font-bold tabular-nums">
                      {formatLocaleNumber(item.count, language)}
                    </span>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </AccessibleChartCard>

      {/* 15-Language & Country Expansion Leaderboard */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">
              15-Language Growth &amp; Premium Leaderboard
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">Locale</TableHead>
                    <TableHead className="text-end">Registered</TableHead>
                    <TableHead className="text-end">Premium</TableHead>
                    <TableHead className="text-end">Premium %</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(growth?.languages ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-6 text-xs text-muted-foreground">
                        No language breakdown available.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (growth?.languages ?? []).map((row) => {
                      const premiumCount = Number(row.premium ?? 0);
                      return (
                        <TableRow key={row.locale}>
                          <TableCell className="uppercase font-mono text-xs">{row.locale}</TableCell>
                          <TableCell className="text-end tabular-nums">
                            {formatLocaleNumber(row.total, language)}
                          </TableCell>
                          <TableCell className="text-end tabular-nums">
                            {formatLocaleNumber(premiumCount, language)}
                          </TableCell>
                          <TableCell className="text-end tabular-nums">
                            {pct(premiumCount, row.total)}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Top Countries</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">Country</TableHead>
                    <TableHead className="text-end">Registered</TableHead>
                    <TableHead className="text-end">Premium</TableHead>
                    <TableHead className="text-end">Premium %</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(growth?.countries ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-6 text-xs text-muted-foreground">
                        No country breakdown available.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (growth?.countries ?? []).map((row) => {
                      const premiumCount = Number(row.premium ?? 0);
                      return (
                        <TableRow key={row.country}>
                          <TableCell className="font-mono text-xs">{row.country}</TableCell>
                          <TableCell className="text-end tabular-nums">
                            {formatLocaleNumber(row.total, language)}
                          </TableCell>
                          <TableCell className="text-end tabular-nums">
                            {formatLocaleNumber(premiumCount, language)}
                          </TableCell>
                          <TableCell className="text-end tabular-nums">
                            {pct(premiumCount, row.total)}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
