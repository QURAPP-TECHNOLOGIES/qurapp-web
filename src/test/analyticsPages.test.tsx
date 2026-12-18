import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { GrowthAnalyticsPage } from "@/pages/dashboard/analytics/GrowthAnalyticsPage";
import { EngagementRetentionPage } from "@/pages/dashboard/analytics/EngagementRetentionPage";
import { LiveAudioAnalyticsPage } from "@/pages/dashboard/analytics/LiveAudioAnalyticsPage";
import { RecommendationAnalyticsPage } from "@/pages/dashboard/analytics/RecommendationAnalyticsPage";
import { ContentAndAIAnalyticsPage } from "@/pages/dashboard/analytics/ContentAndAIAnalyticsPage";
import { RevenueAndCampaignsPage } from "@/pages/dashboard/analytics/RevenueAndCampaignsPage";
import { OperationsSLOPage } from "@/pages/dashboard/analytics/OperationsSLOPage";
import { apiGatewayUrl } from "@/lib/api";
import { server } from "@/test/mswServer";
import { renderWithProviders } from "@/test/testUtils";

describe("Tasks #277–#280 — Analytics Suite Pages", () => {
  it("handles zero-division safely on Growth & Guest Funnel page", async () => {
    server.use(
      http.get(`${apiGatewayUrl}/api/v1/analytics/stats/growth`, () =>
        HttpResponse.json({
          source: "postgres_fallback",
          cacheStatus: "miss",
          generatedAt: "2026-12-18T12:00:00.000Z",
          range: "30d",
          compare: "previous_period",
          dailySignups: [],
          onboardingFunnel: [],
          waitlistByPlatform: [],
          languages: [],
          countries: [],
          attributionChannels: [],
        }),
      ),
      http.get(`${apiGatewayUrl}/api/v1/analytics/stats/guests`, () =>
        HttpResponse.json({
          source: "clickhouse",
          cacheStatus: "hit",
          generatedAt: "2026-12-18T12:00:00.000Z",
          range: "30d",
          compare: "previous_period",
          windowDays: 30,
          summary: {
            guestSessions: 0,
            uniqueGuests: 0,
            openedFeed: 0,
            enteredKhatmah: 0,
            joinedMajlis: 0,
            restrictedAttempts: 0,
            registrationStarted: 0,
            conversions: 0,
            conversionRate: 0,
          },
          dailySeries: [],
          eventBreakdown: [],
          restrictedActionBreakdown: [],
          countryDistribution: [],
        }),
      ),
    );

    renderWithProviders(<GrowthAnalyticsPage />);
    expect(
      await screen.findByText(/Growth, Acquisition & Guest Conversion/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/0\.00% overall/)).toBeInTheDocument();
  });

  it("renders Retention Cohort heatmap with N/A for future offset cells", async () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    server.use(
      http.get(`${apiGatewayUrl}/api/v1/analytics/stats/engagement`, () =>
        HttpResponse.json({
          source: "hybrid",
          cacheStatus: "miss",
          generatedAt: "2026-12-18T12:00:00.000Z",
          range: "30d",
          compare: "previous_period",
          stickiness: { dauWauRatio: 0.4, dauMauRatio: 0.25, l5Of7Pct: 22, l20Of30Pct: 12 },
          retentionCohorts: [
            { cohort_week: todayIso, activity_day: todayIso, events: 10 },
          ],
          streakDistribution: [{ bucket: "1–3d", count: 5 }],
          habits: {
            totalStreaks: 10,
            ikhlasModeUsers: 3,
            fajrBoundaryUsers: 6,
            activeDuos: 2,
            fastingRecords: 4,
          },
          spiritualGoals: [{ category: "Quran", completed: 4, total: 10 }],
          featureAdoption: [{ surface: "quran", events: 120 }],
        }),
      ),
    );

    renderWithProviders(<EngagementRetentionPage />);
    expect(
      await screen.findByText(/Retention Cohort Heatmap/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText("N/A").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("60.0% of streaks")).toBeInTheDocument();
  });

  it("renders Live Audio & Recommendations analytics pages cleanly", async () => {
    server.use(
      http.get(`${apiGatewayUrl}/api/v1/analytics/stats/live-audio`, () =>
        HttpResponse.json({
          source: "hybrid",
          cacheStatus: "hit",
          generatedAt: "2026-12-18T12:00:00.000Z",
          range: "30d",
          compare: "previous_period",
          hourlyConcurrency: [],
          roomSummary: [{ status: "LIVE", count: 3, total_members: 41 }],
          qos: {
            joinLatencyP50Ms: 120,
            joinLatencyP95Ms: 310,
            reconnectRatePct: 1.2,
            e2eeAdoptionPct: 68,
            khatmahCompletions: 12,
            sleepingStreamSavingsPct: 44,
          },
        }),
      ),
      http.get(`${apiGatewayUrl}/api/v1/analytics/stats/recommendations`, () =>
        HttpResponse.json({
          source: "clickhouse",
          cacheStatus: "hit",
          generatedAt: "2026-12-18T12:00:00.000Z",
          range: "30d",
          compare: "previous_period",
          channels: [
            { channel: "ltr_two_tower", impressions: 1000, joins: 120, follows: 30, dismisses: 5, ctrPct: 12 },
          ],
          experiments: [
            { variant: "ltr_v1", impressions: 500, joins: 65, follows: 18, joinCtrPct: 13, followLiftPct: 27.7, confidencePct: 96, pValue: 0.021 },
          ],
          cacheHitRatio: 0.84,
        }),
      ),
    );

    const { unmount } = renderWithProviders(<LiveAudioAnalyticsPage />);
    expect(await screen.findByText("LIVE")).toBeInTheDocument();
    expect(screen.getByText("120 ms")).toBeInTheDocument();
    unmount();

    renderWithProviders(<RecommendationAnalyticsPage />);
    expect(await screen.findByText("ltr_two_tower")).toBeInTheDocument();
    expect(screen.getByText("p=0.021")).toBeInTheDocument();
  });

  it("filters zero-result search gaps, renders revenue empty state, and shows SLO badges", async () => {
    server.use(
      http.get(`${apiGatewayUrl}/api/v1/analytics/stats/content-ai`, () =>
        HttpResponse.json({
          source: "clickhouse",
          cacheStatus: "miss",
          generatedAt: "2026-12-18T12:00:00.000Z",
          range: "30d",
          compare: "previous_period",
          topSurfaces: [],
          zeroResultSearchGaps: [
            { domain: "quran", locale: "ar", query_norm: "تفسير السورة", searches: 14 },
            { domain: "hadith", locale: "fr", query_norm: "invocation matin", searches: 8 },
          ],
          qurai: {
            sessions: 50,
            avgLatencyMs: 600,
            p95LatencyMs: 1200,
            safetyIntercepts: 2,
            estimatedCostUsd: 12.5,
            providers: [],
          },
          offlineBundleSyncPct: 72,
        }),
      ),
      http.get(`${apiGatewayUrl}/api/v1/analytics/stats/revenue`, () =>
        HttpResponse.json({
          source: "postgres_fallback",
          cacheStatus: "miss",
          generatedAt: "2026-12-18T12:00:00.000Z",
          range: "30d",
          compare: "previous_period",
          subscriptionsByStatus: [],
          subscriptionsByProvider: [],
          donations: { totalAmount: 0, completedCount: 0 },
          mrrUsd: 0,
          arrUsd: 0,
          conversionRatePct: 0,
          graceRecoveryPct: 0,
          bannerCtr: [],
        }),
      ),
      http.get(`${apiGatewayUrl}/api/v1/analytics/stats/operations`, () =>
        HttpResponse.json({
          source: "hybrid",
          cacheStatus: "miss",
          generatedAt: "2026-12-18T12:00:00.000Z",
          range: "30d",
          compare: "previous_period",
          summary: {
            totalServices: 3,
            healthy: 1,
            warning: 1,
            critical: 1,
            clickhouseReady: true,
          },
          services: [
            { service: "api-gateway", url: "", status: "HEALTHY", httpStatus: 200, latencyMs: 15, uptimeSec: 500, checkedAt: "2026-12-18T12:00:00.000Z" },
            { service: "user-service", url: "", status: "WARNING", httpStatus: 200, latencyMs: 920, uptimeSec: 500, checkedAt: "2026-12-18T12:00:00.000Z" },
            { service: "chat-service", url: "", status: "CRITICAL", httpStatus: null, latencyMs: 1500, uptimeSec: null, checkedAt: "2026-12-18T12:00:00.000Z" },
          ],
          cache: { hits: 9, staleHits: 1, misses: 2, hitRatio: 0.8333, connected: true },
          slos: { gatewayP50Ms: 25, gatewayP95Ms: 110, gatewayP99Ms: 290, errorRate5xxPct: 0.1, crashFreeSessionsPct: 99.95, layoutOverflowEvents: 0 },
        }),
      ),
    );

    const user = userEvent.setup();
    const { unmount } = renderWithProviders(<ContentAndAIAnalyticsPage />);
    expect(await screen.findByText("تفسير السورة")).toBeInTheDocument();
    expect(screen.getByText("invocation matin")).toBeInTheDocument();
    await user.type(
      screen.getByLabelText(/filter zero-result search terms/i),
      "invocation",
    );
    expect(screen.queryByText("تفسير السورة")).not.toBeInTheDocument();
    unmount();

    const { unmount: unmountRev } = renderWithProviders(<RevenueAndCampaignsPage />);
    expect(
      await screen.findByText(/No subscription records yet/i),
    ).toBeInTheDocument();
    unmountRev();

    renderWithProviders(<OperationsSLOPage />);
    expect(await screen.findByText("HEALTHY")).toBeInTheDocument();
    expect(screen.getByText("WARNING")).toBeInTheDocument();
    expect(screen.getByText("CRITICAL")).toBeInTheDocument();
  });
});
