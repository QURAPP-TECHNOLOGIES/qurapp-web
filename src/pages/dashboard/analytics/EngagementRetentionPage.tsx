import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Flame, Heart, MoonStar, Shield, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
import { useLanguage } from "@/i18n/LanguageContext";
import { useEngagementAnalytics } from "@/lib/analyticsApi";
import { formatLocaleNumber } from "@/lib/localeFormat";

const COHORT_OFFSETS = [1, 3, 7, 14, 30, 60, 90] as const;

function cohortCellBg(rate: number | null): string {
  if (rate === null) return "bg-muted/40 text-muted-foreground";
  if (rate >= 50) return "bg-primary text-primary-foreground";
  if (rate >= 30) return "bg-primary/70 text-primary-foreground";
  if (rate >= 15) return "bg-primary/40 text-foreground";
  if (rate > 0) return "bg-primary/20 text-foreground";
  return "bg-muted/20 text-muted-foreground";
}

export function EngagementRetentionPage() {
  const { language } = useLanguage();
  const query = useEngagementAnalytics();

  if (query.isLoading && !query.data) {
    return <PageSkeleton />;
  }

  const data = query.data;
  const habits = data?.habits ?? {
    totalStreaks: 0,
    ikhlasModeUsers: 0,
    fajrBoundaryUsers: 0,
    activeDuos: 0,
    fastingRecords: 0,
  };

  // Build cohort rows from ClickHouse retention_cohorts_agg (future dates render N/A)
  const cohortMap = new Map<string, Map<number, number>>();
  const todayMs = Date.now();
  for (const row of data?.retentionCohorts ?? []) {
    const startMs = Date.parse(row.cohort_week);
    const actMs = Date.parse(row.activity_day);
    if (Number.isNaN(startMs) || Number.isNaN(actMs)) continue;
    const diffDays = Math.round((actMs - startMs) / 86_400_000);
    const inner = cohortMap.get(row.cohort_week) ?? new Map<number, number>();
    inner.set(diffDays, (inner.get(diffDays) ?? 0) + Number(row.events || 0));
    cohortMap.set(row.cohort_week, inner);
  }
  const cohortWeeks = Array.from(cohortMap.keys()).sort().reverse().slice(0, 8);

  const ikhlasShare =
    habits.totalStreaks > 0
      ? ((habits.ikhlasModeUsers / habits.totalStreaks) * 100).toFixed(1)
      : "0.0";
  const fajrShare =
    habits.totalStreaks > 0
      ? ((habits.fajrBoundaryUsers / habits.totalStreaks) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Engagement, Retention Cohorts &amp; Spiritual Habits
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          D1–D90 retention matrix, stickiness ratios, Streak Shields, Fajr-to-Fajr
          astronomical boundaries, Ikhlas mode, Streak Duos, and Fasting records.
        </p>
      </div>

      <SourceFreshnessBanner
        source={data?.source}
        cacheStatus={data?.cacheStatus}
        generatedAt={data?.generatedAt}
      />

      {/* Habit Psychology KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiSparklineCard
          title="Active Streaks"
          valueLabel={formatLocaleNumber(habits.totalStreaks, language)}
          icon={Flame}
        />
        <KpiSparklineCard
          title="Fajr-to-Fajr Boundary"
          valueLabel={formatLocaleNumber(habits.fajrBoundaryUsers, language)}
          icon={MoonStar}
          subtitle={`${fajrShare}% of streaks`}
        />
        <KpiSparklineCard
          title="Ikhlas Mode (Private)"
          valueLabel={formatLocaleNumber(habits.ikhlasModeUsers, language)}
          icon={Shield}
          subtitle={`${ikhlasShare}% anti-riyaa`}
        />
        <KpiSparklineCard
          title="Active Streak Duos"
          valueLabel={formatLocaleNumber(habits.activeDuos, language)}
          icon={Users}
        />
        <KpiSparklineCard
          title="Fasting Records"
          valueLabel={formatLocaleNumber(habits.fastingRecords, language)}
          icon={Heart}
        />
      </div>

      {/* Retention Cohort Heatmap Table (colorblind-safe sequential ramp + N/A future cells) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Retention Cohort Heatmap</CardTitle>
          <CardDescription>
            Accessible keyboard-navigable matrix across D1–D90. Future windows
            render N/A.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {cohortWeeks.length === 0 ? (
            <div className="p-6">
              <AnalyticsEmptyState title="No retention cohorts ingested yet" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">Cohort Week</TableHead>
                    {COHORT_OFFSETS.map((d) => (
                      <TableHead key={d} className="text-center font-mono text-xs">
                        D{d}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cohortWeeks.map((week) => {
                    const inner = cohortMap.get(week)!;
                    const base = inner.get(0) ?? Math.max(...inner.values(), 1);
                    const weekStartMs = Date.parse(week);
                    return (
                      <TableRow key={week}>
                        <TableCell className="font-mono text-xs whitespace-nowrap">
                          {week}
                        </TableCell>
                        {COHORT_OFFSETS.map((offset) => {
                          const isFuture =
                            weekStartMs + offset * 86_400_000 > todayMs;
                          if (isFuture) {
                            return (
                              <TableCell
                                key={offset}
                                tabIndex={0}
                                className="text-center text-xs bg-muted/40 text-muted-foreground"
                              >
                                N/A
                              </TableCell>
                            );
                          }
                          const count = inner.get(offset) ?? 0;
                          const pctVal =
                            base > 0 ? Math.min(100, Math.round((count / base) * 100)) : 0;
                          return (
                            <TableCell
                              key={offset}
                              tabIndex={0}
                              className={`text-center text-xs font-semibold tabular-nums ${cohortCellBg(pctVal)}`}
                              title={`${week} D${offset}: ${pctVal}%`}
                            >
                              {pctVal}%
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Streak Distribution */}
        <AccessibleChartCard
          title="Streak Distribution"
          tableCaption="Streak Distribution"
          description="Active streak buckets across QurApp users."
          columns={[
            { key: "bucket", label: "Bucket" },
            { key: "count", label: "Users" },
          ]}
          rows={(data?.streakDistribution ?? []).map((b) => ({
            bucket: b.bucket,
            count: formatLocaleNumber(b.count, language),
          }))}
        >
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.streakDistribution ?? []}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="bucket" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip />
                <Bar
                  dataKey="count"
                  fill="hsl(var(--primary))"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </AccessibleChartCard>

        {/* Spiritual Goals Completion */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Spiritual Goal Completion</CardTitle>
            <CardDescription>
              Completion ratios by category (Quran, Dhikr, Community).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {(data?.spiritualGoals ?? []).length === 0 ? (
              <AnalyticsEmptyState title="No spiritual goals tracked yet" />
            ) : (
              (data?.spiritualGoals ?? []).map((g) => {
                const ratio = g.total > 0 ? Math.round((g.completed / g.total) * 100) : 0;
                return (
                  <div key={g.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{g.category}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {formatLocaleNumber(g.completed, language)} /{" "}
                        {formatLocaleNumber(g.total, language)} ({ratio}%)
                      </span>
                    </div>
                    <Progress value={ratio} className="h-2" />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Feature Adoption Matrix */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cross-Feature Adoption</CardTitle>
          <CardDescription>
            Event volume across core worship &amp; social surfaces.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {(data?.featureAdoption ?? []).length === 0 ? (
            <AnalyticsEmptyState title="No feature adoption events yet" />
          ) : (
            <div className="flex flex-wrap gap-2">
              {(data?.featureAdoption ?? []).map((f) => (
                <Badge key={f.surface} variant="outline" className="gap-2 py-1.5 px-3">
                  <span className="capitalize">{f.surface}</span>
                  <span className="font-bold tabular-nums">
                    {formatLocaleNumber(Number(f.events || 0), language)}
                  </span>
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
