import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertCircle, Globe2, TrendingUp, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
  useGuestFunnelAnalytics,
} from "@/lib/analyticsApi";
import { formatLocaleNumber } from "@/lib/localeFormat";

function pct(part: number, whole: number): string {
  if (!whole || whole <= 0) return "0%";
  return `${((part / whole) * 100).toFixed(1)}%`;
}

export function GrowthAnalyticsPage() {
  const { language } = useLanguage();
  const { filters } = useDashboardFilters();
  const [exporting, setExporting] = useState(false);

  const growthQuery = useGrowthAnalytics();
  const guestQuery = useGuestFunnelAnalytics();

  if (
    (growthQuery.isLoading && !growthQuery.data) ||
    (guestQuery.isLoading && !guestQuery.data)
  ) {
    return <PageSkeleton />;
  }

  const g = guestQuery.data?.summary ?? {
    guestSessions: 0,
    uniqueGuests: 0,
    openedFeed: 0,
    enteredKhatmah: 0,
    joinedMajlis: 0,
    restrictedAttempts: 0,
    registrationStarted: 0,
    conversions: 0,
    conversionRate: 0,
  };

  const funnelSteps = [
    { step: "Session Created", count: g.guestSessions },
    { step: "Opened Feed", count: g.openedFeed },
    { step: "Entered Khatmah", count: g.enteredKhatmah },
    { step: "Joined Majlis", count: g.joinedMajlis },
    { step: "Restricted Gate", count: g.restrictedAttempts },
    { step: "Registration Started", count: g.registrationStarted },
    { step: "Converted", count: g.conversions },
  ];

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

  const growth = growthQuery.data;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Growth, Acquisition &amp; Guest Conversion
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          ClickHouse guest-to-registered funnel, restricted-action friction
          Pareto, onboarding drop-off, waitlist velocity, and 15-language expansion.
        </p>
      </div>

      <SourceFreshnessBanner
        source={guestQuery.data?.source ?? growth?.source}
        cacheStatus={guestQuery.data?.cacheStatus ?? growth?.cacheStatus}
        generatedAt={guestQuery.data?.generatedAt ?? growth?.generatedAt}
        onExport={() => void handleExport()}
        exporting={exporting}
      />

      {(growthQuery.isError || guestQuery.isError) && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>One or more growth telemetry queries failed. Showing available data.</span>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiSparklineCard
          title="Guest Sessions"
          valueLabel={formatLocaleNumber(g.guestSessions, language)}
          icon={Users}
          subtitle={`${formatLocaleNumber(g.uniqueGuests, language)} unique`}
        />
        <KpiSparklineCard
          title="Registration Started"
          valueLabel={formatLocaleNumber(g.registrationStarted, language)}
          icon={UserPlus}
          subtitle={`${pct(g.registrationStarted, g.guestSessions)} of sessions`}
        />
        <KpiSparklineCard
          title="Guest Conversions"
          valueLabel={formatLocaleNumber(g.conversions, language)}
          icon={TrendingUp}
          subtitle={`${(g.conversionRate * 100).toFixed(2)}% overall`}
        />
        <KpiSparklineCard
          title="Active Languages"
          valueLabel={formatLocaleNumber(growth?.languages?.length ?? 0, language)}
          icon={Globe2}
          subtitle="of 15 supported locales"
        />
      </div>

      {/* Stepwise Guest Conversion Funnel */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <AccessibleChartCard
          title="Guest-to-Registered Conversion Funnel"
          tableCaption="Guest-to-Registered Conversion Funnel"
          description="Step-to-step progression and drop-off from ClickHouse guest_analytics_events."
          columns={[
            { key: "step", label: "Funnel Step" },
            { key: "count", label: "Events" },
            { key: "rate", label: "Share of Top" },
          ]}
          rows={funnelSteps.map((s) => ({
            step: s.step,
            count: formatLocaleNumber(s.count, language),
            rate: pct(s.count, g.guestSessions),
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
                  width={130}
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
          title="Restricted-Action Friction Pareto"
          tableCaption="Restricted-Action Friction Pareto"
          description="Which guest-restricted gates trigger the most upgrade attempts."
          columns={[
            { key: "action", label: "Restricted Action" },
            { key: "count", label: "Attempts" },
          ]}
          rows={(guestQuery.data?.restrictedActionBreakdown ?? []).map((r) => ({
            action: r.action || "unspecified",
            count: formatLocaleNumber(Number(r.count || 0), language),
          }))}
        >
          {(guestQuery.data?.restrictedActionBreakdown?.length ?? 0) === 0 ? (
            <AnalyticsEmptyState title="No restricted-action friction events yet" />
          ) : (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={(guestQuery.data?.restrictedActionBreakdown ?? []).slice(0, 10)}
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="action" className="text-xs" />
                  <YAxis className="text-xs" />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    fill="hsl(38, 92%, 50%)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </AccessibleChartCard>
      </div>

      {/* Daily Signups + Onboarding Drop-off */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daily Signups Trend</CardTitle>
            <CardDescription>
              Registered account creation trend across the selected window.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(growth?.dailySignups?.length ?? 0) === 0 ? (
              <AnalyticsEmptyState title="No signup series recorded yet" />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={growth?.dailySignups ?? []}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="day" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="new_users"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Onboarding &amp; Waitlist Funnel</CardTitle>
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

      {/* 15-Language & Country Expansion Leaderboard */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">15-Language Growth Leaderboard</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">Locale</TableHead>
                    <TableHead className="text-end">Total Users</TableHead>
                    <TableHead className="text-end">Guests</TableHead>
                    <TableHead className="text-end">Guest Share</TableHead>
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
                    (growth?.languages ?? []).map((row) => (
                      <TableRow key={row.locale}>
                        <TableCell className="uppercase font-mono text-xs">{row.locale}</TableCell>
                        <TableCell className="text-end tabular-nums">
                          {formatLocaleNumber(row.total, language)}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {formatLocaleNumber(row.guests, language)}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {pct(row.guests, row.total)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top Countries</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">Country</TableHead>
                    <TableHead className="text-end">Total Users</TableHead>
                    <TableHead className="text-end">Guests</TableHead>
                    <TableHead className="text-end">Guest Share</TableHead>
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
                    (growth?.countries ?? []).map((row) => (
                      <TableRow key={row.country}>
                        <TableCell className="font-mono text-xs">{row.country}</TableCell>
                        <TableCell className="text-end tabular-nums">
                          {formatLocaleNumber(row.total, language)}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {formatLocaleNumber(row.guests, language)}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {pct(row.guests, row.total)}
                        </TableCell>
                      </TableRow>
                    ))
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
