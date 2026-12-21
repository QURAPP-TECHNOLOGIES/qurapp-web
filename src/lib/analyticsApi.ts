import { useQuery } from "@tanstack/react-query";
import { adminGet } from "@/lib/adminApi";
import { apiGatewayUrl, fetchWithAuth } from "@/lib/api";
import { useDashboardFilters } from "@/context/DashboardFilterContext";

export type AnalyticsSourceKind = "clickhouse" | "hybrid" | "postgres_fallback";
export type AnalyticsCacheStatus = "hit" | "stale" | "miss" | "bypass";

export interface AnalyticsEnvelope {
  source: AnalyticsSourceKind;
  cacheStatus: AnalyticsCacheStatus;
  generatedAt: string;
  range: string;
  compare: string;
}

export interface KpiMetric {
  value: number;
  deltaPct: number;
  sparkline: number[];
}

export interface ExecutiveStatsResponse extends AnalyticsEnvelope {
  kpis: {
    totalUsers: KpiMetric;
    dau: KpiMetric;
    wau: KpiMetric;
    mau: KpiMetric;
    stickinessPct: KpiMetric;
    activeLiveRooms: KpiMetric;
    quranReadingVolume: KpiMetric;
    activeStreaks7d: KpiMetric;
    activeSubscriptions: KpiMetric;
    quraiSessions: KpiMetric;
  };
  growthSeries: Array<{
    label: string;
    registered: number;
    active: number;
    previousActive: number;
  }>;
  engagementSurfaces: Array<{ surface: string; sessions: number }>;
  languageDistribution: Array<{
    locale: string;
    users: number;
    sharePct: number;
  }>;
  recentActivity: Array<{
    id: string;
    actor: string;
    action: string;
    type: string;
    createdAt: string;
  }>;
  topContent: Array<{
    id: string;
    title: string;
    type: string;
    views: number;
    completionPct: number;
  }>;
}

export interface GuestFunnelResponse extends AnalyticsEnvelope {
  windowDays: number;
  summary: {
    guestSessions: number;
    uniqueGuests: number;
    openedFeed: number;
    enteredKhatmah: number;
    joinedMajlis: number;
    restrictedAttempts: number;
    registrationStarted: number;
    conversions: number;
    conversionRate: number;
  };
  dailySeries: Array<{ day: string; sessions: number; conversions: number }>;
  eventBreakdown: Array<{ event_name: string; count: number }>;
  restrictedActionBreakdown: Array<{ action: string; count: number }>;
  countryDistribution: Array<{ country_code: string; sessions: number }>;
}

export interface GrowthStatsResponse extends AnalyticsEnvelope {
  dailySignups: Array<{ day: string; new_users: number }>;
  onboardingFunnel: Array<{ status: string; count: number }>;
  waitlistByPlatform: Array<{ platform: string; count: number }>;
  languages: Array<{ locale: string; total: number; premium?: number; guests?: number }>;
  countries: Array<{ country: string; total: number; premium?: number; guests?: number }>;
  premiumFunnel?: {
    registeredUsers: number;
    onboardingCompleted: number;
    activeUsersWindow: number;
    everSubscribed: number;
    activePremium: number;
    graceOrPending: number;
    churnedPremium: number;
    onboardingRatePct: number;
    freeToPremiumRatePct: number;
    onboardingToPremiumRatePct: number;
  };
  accountDeletions?: {
    totalInWindow: number;
    netGrowthInWindow: number;
    deletionRatePct: number;
    hardDeleted: number;
    anonymizedBillingRetained: number;
    dailyDeletions: Array<{ day: string; deletions: number }>;
    byReauthMethod: Array<{ method: string; count: number }>;
    byReason: Array<{ reason: string; count: number }>;
  };
  premiumByProvider?: Array<{
    provider: string;
    activeCount: number;
    totalCount: number;
  }>;
  dailyPremiumConversions?: Array<{
    day: string;
    conversions: number;
  }>;
  attributionChannels: Array<{
    channel: string;
    installs: number;
    conversionPct: number;
  }>;
}

export interface EngagementStatsResponse extends AnalyticsEnvelope {
  stickiness: {
    dauWauRatio: number;
    dauMauRatio: number;
    l5Of7Pct: number;
    l20Of30Pct: number;
  };
  retentionCohorts: Array<{
    cohort_week: string;
    activity_day: string;
    events: number;
  }>;
  streakDistribution: Array<{ bucket: string; count: number }>;
  habits: {
    totalStreaks: number;
    ikhlasModeUsers: number;
    fajrBoundaryUsers: number;
    activeDuos: number;
    fastingRecords: number;
  };
  spiritualGoals: Array<{
    category: string;
    completed: number;
    total: number;
  }>;
  featureAdoption: Array<{ surface: string; events: number }>;
}

export interface LiveAudioStatsResponse extends AnalyticsEnvelope {
  hourlyConcurrency: Array<{
    hour: string;
    room_type: string;
    events: number;
  }>;
  roomSummary: Array<{ status: string; count: number; total_members: number }>;
  qos: {
    joinLatencyP50Ms: number;
    joinLatencyP95Ms: number;
    reconnectRatePct: number;
    e2eeAdoptionPct: number;
    khatmahCompletions: number;
    sleepingStreamSavingsPct: number;
  };
}

export interface RecommendationStatsResponse extends AnalyticsEnvelope {
  channels: Array<{
    channel: string;
    impressions: number;
    joins: number;
    follows: number;
    dismisses: number;
    ctrPct: number;
  }>;
  experiments: Array<{
    variant: string;
    impressions: number;
    joins: number;
    follows: number;
    joinCtrPct: number;
    followLiftPct: number;
    confidencePct: number;
    pValue: number | null;
  }>;
  cacheHitRatio: number;
}

export interface ContentAiStatsResponse extends AnalyticsEnvelope {
  topSurfaces: Array<{ surface: string; events: number }>;
  zeroResultSearchGaps: Array<{
    domain: string;
    locale: string;
    query_norm: string;
    searches: number;
  }>;
  qurai: {
    sessions: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    safetyIntercepts: number;
    estimatedCostUsd: number;
    providers: Array<{
      provider: string;
      model: string;
      tokens: number;
      costUsd: number;
    }>;
  };
  offlineBundleSyncPct: number;
}

export interface RevenueStatsResponse extends AnalyticsEnvelope {
  subscriptionsByStatus: Array<{ status: string; count: number }>;
  subscriptionsByProvider: Array<{ provider: string; count: number }>;
  donations: { totalAmount: number; completedCount: number };
  mrrUsd: number;
  arrUsd: number;
  conversionRatePct: number;
  graceRecoveryPct: number;
  bannerCtr: Array<{
    bannerId: string;
    title: string;
    impressions: number;
    clicks: number;
    ctrPct: number;
  }>;
}

export interface ServiceProbeRow {
  service: string;
  url: string;
  status: "HEALTHY" | "WARNING" | "CRITICAL";
  httpStatus: number | null;
  latencyMs: number;
  uptimeSec: number | null;
  checkedAt: string;
}

export interface OperationsStatsResponse extends AnalyticsEnvelope {
  summary: {
    totalServices: number;
    healthy: number;
    warning: number;
    critical: number;
    clickhouseReady: boolean;
  };
  services: ServiceProbeRow[];
  cache: {
    hits: number;
    staleHits: number;
    misses: number;
    hitRatio: number;
    connected: boolean;
  };
  slos: {
    gatewayP50Ms: number;
    gatewayP95Ms: number;
    gatewayP99Ms: number;
    errorRate5xxPct: number;
    crashFreeSessionsPct: number;
    layoutOverflowEvents: number;
  };
}

function useAnalyticsQueryParams() {
  const { filters } = useDashboardFilters();
  return {
    range: filters.range,
    compare: filters.compare,
    locale: filters.locale !== "all" ? filters.locale : undefined,
    platform: filters.platform !== "all" ? filters.platform : undefined,
  };
}

export function useExecutiveAnalytics() {
  const params = useAnalyticsQueryParams();
  return useQuery({
    queryKey: ["analytics", "executive", params],
    queryFn: ({ signal }) =>
      adminGet<ExecutiveStatsResponse>(
        "/api/v1/analytics/stats/executive",
        params,
        signal,
      ),
    staleTime: 60_000,
    retry: 1,
  });
}

export function useGrowthAnalytics() {
  const params = useAnalyticsQueryParams();
  return useQuery({
    queryKey: ["analytics", "growth", params],
    queryFn: ({ signal }) =>
      adminGet<GrowthStatsResponse>(
        "/api/v1/analytics/stats/growth",
        params,
        signal,
      ),
    staleTime: 60_000,
    retry: 1,
  });
}

export function useGuestFunnelAnalytics() {
  const params = useAnalyticsQueryParams();
  const days =
    params.range === "24h"
      ? 1
      : params.range === "7d"
        ? 7
        : params.range === "90d"
          ? 90
          : params.range === "1y"
            ? 365
            : 30;
  return useQuery({
    queryKey: ["analytics", "guests", { ...params, days }],
    queryFn: ({ signal }) =>
      adminGet<GuestFunnelResponse>(
        "/api/v1/analytics/stats/guests",
        { ...params, days },
        signal,
      ),
    staleTime: 60_000,
    retry: 1,
  });
}

export function useEngagementAnalytics() {
  const params = useAnalyticsQueryParams();
  return useQuery({
    queryKey: ["analytics", "engagement", params],
    queryFn: ({ signal }) =>
      adminGet<EngagementStatsResponse>(
        "/api/v1/analytics/stats/engagement",
        params,
        signal,
      ),
    staleTime: 120_000,
    retry: 1,
  });
}

export function useLiveAudioAnalytics() {
  const params = useAnalyticsQueryParams();
  return useQuery({
    queryKey: ["analytics", "live-audio", params],
    queryFn: ({ signal }) =>
      adminGet<LiveAudioStatsResponse>(
        "/api/v1/analytics/stats/live-audio",
        params,
        signal,
      ),
    staleTime: 60_000,
    retry: 1,
  });
}

export function useRecommendationAnalytics() {
  const params = useAnalyticsQueryParams();
  return useQuery({
    queryKey: ["analytics", "recommendations", params],
    queryFn: ({ signal }) =>
      adminGet<RecommendationStatsResponse>(
        "/api/v1/analytics/stats/recommendations",
        params,
        signal,
      ),
    staleTime: 120_000,
    retry: 1,
  });
}

export function useContentAiAnalytics() {
  const params = useAnalyticsQueryParams();
  return useQuery({
    queryKey: ["analytics", "content-ai", params],
    queryFn: ({ signal }) =>
      adminGet<ContentAiStatsResponse>(
        "/api/v1/analytics/stats/content-ai",
        params,
        signal,
      ),
    staleTime: 120_000,
    retry: 1,
  });
}

export function useRevenueAnalytics() {
  const params = useAnalyticsQueryParams();
  return useQuery({
    queryKey: ["analytics", "revenue", params],
    queryFn: ({ signal }) =>
      adminGet<RevenueStatsResponse>(
        "/api/v1/analytics/stats/revenue",
        params,
        signal,
      ),
    staleTime: 120_000,
    retry: 1,
  });
}

export function useOperationsAnalytics() {
  const params = useAnalyticsQueryParams();
  return useQuery({
    queryKey: ["analytics", "operations", params],
    queryFn: ({ signal }) =>
      adminGet<OperationsStatsResponse>(
        "/api/v1/analytics/stats/operations",
        params,
        signal,
      ),
    refetchInterval: 30_000,
    retry: 1,
  });
}

export async function downloadAnalyticsExport(
  dataset: string,
  format: "csv" | "json" = "csv",
  params: Record<string, string | undefined> = {},
): Promise<void> {
  const qs = new URLSearchParams({ dataset, format });
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  const res = await fetchWithAuth(
    `${apiGatewayUrl}/api/v1/analytics/export?${qs.toString()}`,
    { method: "GET" },
  );
  if (!res.ok) {
    throw new Error(`Analytics export failed (HTTP ${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `qurapp-analytics-${dataset}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
