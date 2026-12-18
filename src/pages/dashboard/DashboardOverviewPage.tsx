import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  BookOpen,
  CreditCard,
  Flame,
  Radio,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EngagementChart } from "@/components/dashboard/EngagementChart";
import { LanguageDistributionChart } from "@/components/dashboard/LanguageDistributionChart";
import { NotificationsPanel } from "@/components/dashboard/NotificationsPanel";
import { RecentActivityTable } from "@/components/dashboard/RecentActivityTable";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { TopContentTable } from "@/components/dashboard/TopContentTable";
import { UserGrowthChart } from "@/components/dashboard/UserGrowthChart";
import { SourceFreshnessBanner } from "@/components/dashboard/analytics/AnalyticsPrimitives";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import { WidgetErrorBoundary } from "@/components/dashboard/shell/WidgetErrorBoundary";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  useExecutiveAnalytics,
  useOperationsAnalytics,
} from "@/lib/analyticsApi";
import { formatCompactNumber, formatLocaleNumber } from "@/lib/localeFormat";

function formatDelta(delta: number, suffix: string): string {
  const prefix = delta > 0 ? "+" : "";
  return `${prefix}${delta}% ${suffix}`;
}

export function DashboardOverviewPage() {
  const { t, language } = useLanguage();
  const execQuery = useExecutiveAnalytics();
  const opsQuery = useOperationsAnalytics();

  if (execQuery.isLoading && !execQuery.data) {
    return <PageSkeleton />;
  }

  const exec = execQuery.data;
  const kpis = exec?.kpis;
  const ops = opsQuery.data?.summary;

  const stats = [
    {
      title: t.dashboard.overview.totalUsers,
      value: formatLocaleNumber(kpis?.totalUsers.value ?? 0, language),
      change: formatDelta(
        kpis?.totalUsers.deltaPct ?? 0,
        t.dashboard.overview.fromLastMonthSuffix,
      ),
      changeType:
        (kpis?.totalUsers.deltaPct ?? 0) >= 0 ? ("positive" as const) : ("negative" as const),
      icon: Users,
      iconColor: "text-primary",
      sparkline: kpis?.totalUsers.sparkline ?? [],
      to: "/dashboard/analytics/growth",
    },
    {
      title: "DAU / MAU Stickiness",
      value: `${formatLocaleNumber(kpis?.stickinessPct.value ?? 0, language)}%`,
      change: `${formatCompactNumber(kpis?.dau.value ?? 0, language)} DAU · ${formatCompactNumber(kpis?.mau.value ?? 0, language)} MAU`,
      changeType: "neutral" as const,
      icon: Activity,
      iconColor: "text-emerald-500",
      sparkline: kpis?.dau.sparkline ?? [],
      to: "/dashboard/analytics/engagement",
    },
    {
      title: "Live Rooms",
      value: formatLocaleNumber(kpis?.activeLiveRooms.value ?? 0, language),
      change: `${formatLocaleNumber(kpis?.activeStreaks7d.value ?? 0, language)} 7d+ streaks`,
      changeType: "positive" as const,
      icon: Radio,
      iconColor: "text-sky-500",
      sparkline: kpis?.activeLiveRooms.sparkline ?? [],
      to: "/dashboard/analytics/live-audio",
    },
    {
      title: "Quran & Audio Volume",
      value: formatCompactNumber(kpis?.quranReadingVolume.value ?? 0, language),
      change: formatDelta(
        kpis?.quranReadingVolume.deltaPct ?? 0,
        t.dashboard.overview.fromLastMonthSuffix,
      ),
      changeType: "positive" as const,
      icon: BookOpen,
      iconColor: "text-amber-500",
      sparkline: kpis?.quranReadingVolume.sparkline ?? [],
      to: "/dashboard/analytics/content-ai",
    },
    {
      title: "Active 7d+ Streaks",
      value: formatLocaleNumber(kpis?.activeStreaks7d.value ?? 0, language),
      change: formatDelta(
        kpis?.activeStreaks7d.deltaPct ?? 0,
        t.dashboard.overview.fromLastMonthSuffix,
      ),
      changeType: "positive" as const,
      icon: Flame,
      iconColor: "text-orange-500",
      sparkline: kpis?.activeStreaks7d.sparkline ?? [],
      to: "/dashboard/analytics/engagement",
    },
    {
      title: "Active Subscriptions",
      value: formatLocaleNumber(kpis?.activeSubscriptions.value ?? 0, language),
      change: `${formatCompactNumber(kpis?.quraiSessions.value ?? 0, language)} QurAI sessions`,
      changeType: "neutral" as const,
      icon: CreditCard,
      iconColor: "text-purple-500",
      sparkline: kpis?.activeSubscriptions.sparkline ?? [],
      to: "/dashboard/analytics/revenue-campaigns",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Live System Health Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <span className="font-semibold text-foreground">
            Platform Health:
          </span>
          {ops ? (
            <>
              <Badge
                className={
                  ops.critical === 0
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-destructive/15 text-destructive border-destructive/30"
                }
              >
                {ops.healthy} / {ops.totalServices} Healthy
              </Badge>
              {ops.clickhouseReady && (
                <Badge variant="outline">ClickHouse Ready</Badge>
              )}
            </>
          ) : (
            <Badge variant="outline">Checking probes...</Badge>
          )}
        </div>
        <Button variant="ghost" size="sm" className="h-7 text-xs" asChild>
          <Link to="/dashboard/analytics/operations">View SLO Matrix</Link>
        </Button>
      </div>

      <SourceFreshnessBanner
        source={exec?.source}
        cacheStatus={exec?.cacheStatus}
        generatedAt={exec?.generatedAt}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.04 }}
          >
            <StatsCard {...stat} />
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <WidgetErrorBoundary widgetName={t.dashboard.overview.userGrowthTitle}>
          <UserGrowthChart data={exec?.growthSeries ?? []} />
        </WidgetErrorBoundary>
        <WidgetErrorBoundary
          widgetName={t.dashboard.overview.weeklyEngagementTitle}
        >
          <EngagementChart data={exec?.engagementSurfaces ?? []} />
        </WidgetErrorBoundary>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <WidgetErrorBoundary
          widgetName={t.dashboard.overview.languageDistributionTitle}
        >
          <LanguageDistributionChart data={exec?.languageDistribution ?? []} />
        </WidgetErrorBoundary>
        <WidgetErrorBoundary widgetName={t.dashboard.routes.notifications}>
          <NotificationsPanel />
        </WidgetErrorBoundary>
        <WidgetErrorBoundary widgetName={t.dashboard.overview.topContentTitle}>
          <TopContentTable items={exec?.topContent ?? []} />
        </WidgetErrorBoundary>
      </div>

      <WidgetErrorBoundary
        widgetName={t.dashboard.overview.recentActivityTitle}
      >
        <RecentActivityTable items={exec?.recentActivity ?? []} />
      </WidgetErrorBoundary>
    </div>
  );
}

export default DashboardOverviewPage;
