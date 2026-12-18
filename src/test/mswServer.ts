import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { apiGatewayUrl } from "@/lib/api";

export const defaultAdminSession = {
  userId: "admin-test-1",
  displayName: "Amina Al-Hafiz",
  email: "amina@qurapp.org",
  phone: null,
  avatarUrl: null,
  role: "SUPER_ADMIN",
  roles: ["SUPER_ADMIN"],
  permissions: ["*"],
  mfaVerified: true,
  amr: ["otp", "totp"],
  exp: Math.floor(Date.now() / 1000) + 3600,
};

export const server = setupServer(
  http.get(`${apiGatewayUrl}/api/v1/admin/session/me`, () =>
    HttpResponse.json({
      success: true,
      session: defaultAdminSession,
    }),
  ),
  http.post(`${apiGatewayUrl}/api/v1/auth/request-otp`, () =>
    HttpResponse.json({
      ok: true,
      channel: "email",
      expiresInSeconds: 300,
      canResendInSeconds: 30,
    }),
  ),
  http.post(`${apiGatewayUrl}/api/v1/auth/verify-otp`, () =>
    HttpResponse.json({
      mfaRequired: true,
      mfaStatus: "verify_required",
      mfaChallengeToken: "challenge-token-verify",
      expiresInSeconds: 300,
      backupCodesRemaining: 9,
      role: "SUPER_ADMIN",
      roles: ["SUPER_ADMIN"],
    }),
  ),
  http.post(`${apiGatewayUrl}/api/v1/auth/2fa/setup/begin`, () =>
    HttpResponse.json({
      ok: true,
      secret: "JBSWY3DPEHPK3PXP",
      otpauthUri: "otpauth://totp/QurApp%20Admin:amina%40qurapp.org?secret=JBSWY3DPEHPK3PXP&issuer=QurApp%20Admin",
      issuer: "QurApp Admin",
      accountName: "amina@qurapp.org",
      isRotation: false,
    }),
  ),
  http.post(`${apiGatewayUrl}/api/v1/auth/2fa/setup/confirm`, () =>
    HttpResponse.json({
      ok: true,
      isRotation: false,
      backupCodes: [
        "ABCD-EFGH",
        "IJKL-MNOP",
        "QRST-UVWX",
        "YZ23-4567",
        "89AB-CDEF",
        "GHJK-LMNP",
        "QRST-2345",
        "6789-ABCD",
        "EFGH-JKLM",
        "NPQR-STUV",
      ],
      remainingBackupCodes: 10,
      token: {
        accessToken: "jwt-mfa-verified",
        refreshToken: "refresh-mfa-verified",
      },
      role: "SUPER_ADMIN",
      roles: ["SUPER_ADMIN"],
      mfaVerified: true,
      amr: ["otp", "totp"],
    }),
  ),
  http.post(`${apiGatewayUrl}/api/v1/auth/2fa/verify`, () =>
    HttpResponse.json({
      ok: true,
      method: "totp",
      remainingBackupCodes: 9,
      token: {
        accessToken: "jwt-mfa-verified",
        refreshToken: "refresh-mfa-verified",
      },
      role: "SUPER_ADMIN",
      roles: ["SUPER_ADMIN"],
      mfaVerified: true,
      amr: ["otp", "totp"],
    }),
  ),
  http.get(`${apiGatewayUrl}/api/v1/auth/2fa/status`, () =>
    HttpResponse.json({
      ok: true,
      isEnabled: true,
      enabledAt: "2026-12-01T10:00:00.000Z",
      lastVerifiedAt: "2026-12-18T10:00:00.000Z",
      backupCodesGeneratedAt: "2026-12-01T10:00:00.000Z",
      backupCodesRemaining: 9,
      trustedDevices: [],
    }),
  ),
  http.get(`${apiGatewayUrl}/api/v1/admin/reports/stats`, () =>
    HttpResponse.json({
      success: true,
      stats: {
        total: 4,
        pending: 2,
        actioned: 1,
        dismissed: 1,
        velocityAlerts: 1,
      },
    }),
  ),
  http.get(`${apiGatewayUrl}/api/v1/admin/audit/logs`, () =>
    HttpResponse.json({
      success: true,
      items: [
        {
          id: "audit-1",
          actorId: "admin-test-1",
          action: "ROLE_UPDATED",
          payload: {
            targetUserId: "user-42",
            nextRole: "MODERATOR",
            _meta: { requestId: "req-audit-1" },
          },
          createdAt: "2026-06-15T12:00:00.000Z",
        },
      ],
      nextCursor: null,
      hasMore: false,
      limit: 40,
      availableActions: ["ROLE_UPDATED"],
    }),
  ),
  http.get(`${apiGatewayUrl}/api/v1/notifications/admin/alerts`, () =>
    HttpResponse.json({
      success: true,
      items: [],
      unreadCount: 0,
      hasMore: false,
      nextCursor: null,
    }),
  ),
  http.get(`${apiGatewayUrl}/api/v1/analytics/stats/executive`, () =>
    HttpResponse.json({
      source: "hybrid",
      cacheStatus: "hit",
      generatedAt: "2026-12-18T12:00:00.000Z",
      range: "30d",
      compare: "previous_period",
      kpis: {
        totalUsers: { value: 1200, deltaPct: 8.2, sparkline: [100, 120, 140] },
        dau: { value: 320, deltaPct: 4.5, sparkline: [290, 305, 320] },
        wau: { value: 780, deltaPct: 3.1, sparkline: [] },
        mau: { value: 1050, deltaPct: 5.0, sparkline: [] },
        stickinessPct: { value: 30.5, deltaPct: 1.2, sparkline: [] },
        activeLiveRooms: { value: 6, deltaPct: 0, sparkline: [] },
        quranReadingVolume: { value: 9400, deltaPct: 11.2, sparkline: [] },
        activeStreaks7d: { value: 210, deltaPct: 6.4, sparkline: [] },
        activeSubscriptions: { value: 84, deltaPct: 2.0, sparkline: [] },
        quraiSessions: { value: 450, deltaPct: 9.0, sparkline: [] },
      },
      growthSeries: [
        { label: "2026-12-17", registered: 1180, active: 300, previousActive: 280 },
        { label: "2026-12-18", registered: 1200, active: 320, previousActive: 295 },
      ],
      engagementSurfaces: [
        { surface: "Quran & Audio", sessions: 540 },
        { surface: "Live Majlis", sessions: 120 },
      ],
      languageDistribution: [
        { locale: "ar", users: 500, sharePct: 41.7 },
        { locale: "en", users: 400, sharePct: 33.3 },
      ],
      recentActivity: [],
      topContent: [],
    }),
  ),
  http.get(`${apiGatewayUrl}/api/v1/analytics/stats/operations`, () =>
    HttpResponse.json({
      source: "hybrid",
      cacheStatus: "miss",
      generatedAt: "2026-12-18T12:00:00.000Z",
      range: "30d",
      compare: "previous_period",
      summary: { totalServices: 5, healthy: 5, warning: 0, critical: 0, clickhouseReady: true },
      services: [],
      cache: { hits: 4, staleHits: 0, misses: 1, hitRatio: 0.8, connected: true },
      slos: { gatewayP50Ms: 20, gatewayP95Ms: 85, gatewayP99Ms: 180, errorRate5xxPct: 0, crashFreeSessionsPct: 99.95, layoutOverflowEvents: 0 },
    }),
  ),
);
