import { expect, test, type Page } from "@playwright/test";

function encodeBase64Url(input: string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function makeFakeToken(): string {
  const header = encodeBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = encodeBase64Url(
    JSON.stringify({
      sub: "admin-e2e-1",
      role: "SUPER_ADMIN",
      roles: ["SUPER_ADMIN"],
      mfaVerified: true,
      amr: ["otp", "totp"],
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  );
  return `${header}.${payload}.sig`;
}

async function installAdminApiMocks(page: Page) {
  await page.route("**/api/v1/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true }),
    });
  });

  await page.route("**/api/v1/admin/session/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        session: {
          userId: "admin-e2e-1",
          displayName: "E2E Super Admin",
          email: "admin-e2e@qurapp.org",
          phone: null,
          avatarUrl: null,
          role: "SUPER_ADMIN",
          roles: ["SUPER_ADMIN"],
          permissions: ["*"],
          mfaVerified: true,
          amr: ["otp", "totp"],
          exp: Math.floor(Date.now() / 1000) + 3600,
        },
      }),
    });
  });

  await page.route("**/api/v1/admin/reports/stats", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        stats: {
          total: 4,
          pending: 2,
          actioned: 1,
          dismissed: 1,
          velocityAlerts: 1,
        },
      }),
    });
  });

  await page.route("**/api/v1/admin/audit/logs*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        items: [
          {
            id: "audit-e2e-1",
            actorId: "admin-e2e-1",
            action: "ROLE_UPDATED",
            payload: {
              targetUserId: "user-99",
              nextRole: "ANALYST",
              _meta: { requestId: "req-e2e-1" },
            },
            createdAt: "2026-06-15T12:00:00.000Z",
          },
        ],
        nextCursor: null,
        hasMore: false,
        limit: 40,
        availableActions: ["ROLE_UPDATED"],
      }),
    });
  });

  await page.route("**/api/v1/notifications/admin/alerts*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, items: [], unreadCount: 0, hasMore: false, nextCursor: null }),
    });
  });

  await page.route("**/api/v1/analytics/stats/executive*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        source: "hybrid",
        cacheStatus: "hit",
        generatedAt: "2026-12-18T12:00:00.000Z",
        range: "30d",
        compare: "previous_period",
        kpis: {
          totalUsers: { value: 1200, deltaPct: 5.2, sparkline: [100, 120, 140] },
          dau: { value: 300, deltaPct: 2.1, sparkline: [280, 290, 300] },
          wau: { value: 700, deltaPct: 1.5, sparkline: [] },
          mau: { value: 1000, deltaPct: 4.0, sparkline: [] },
          stickinessPct: { value: 30, deltaPct: 0.5, sparkline: [] },
          activeLiveRooms: { value: 4, deltaPct: 0, sparkline: [] },
          quranReadingVolume: { value: 8400, deltaPct: 7.4, sparkline: [] },
          activeStreaks7d: { value: 190, deltaPct: 3.3, sparkline: [] },
          activeSubscriptions: { value: 42, deltaPct: 1.2, sparkline: [] },
          quraiSessions: { value: 210, deltaPct: 6.0, sparkline: [] },
        },
        growthSeries: [
          { label: "2026-12-17", registered: 1190, active: 290, previousActive: 270 },
          { label: "2026-12-18", registered: 1200, active: 300, previousActive: 280 },
        ],
        engagementSurfaces: [{ surface: "Quran & Audio", sessions: 400 }],
        languageDistribution: [{ locale: "ar", users: 500, sharePct: 50 }],
        recentActivity: [],
        topContent: [],
      }),
    });
  });

  await page.route("**/api/v1/analytics/stats/growth*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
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
    });
  });

  await page.route("**/api/v1/analytics/stats/guests*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        source: "clickhouse",
        cacheStatus: "hit",
        generatedAt: "2026-12-18T12:00:00.000Z",
        range: "30d",
        compare: "previous_period",
        windowDays: 30,
        summary: {
          guestSessions: 100,
          uniqueGuests: 80,
          openedFeed: 75,
          enteredKhatmah: 30,
          joinedMajlis: 20,
          restrictedAttempts: 18,
          registrationStarted: 12,
          conversions: 8,
          conversionRate: 0.08,
        },
        dailySeries: [],
        eventBreakdown: [],
        restrictedActionBreakdown: [],
        countryDistribution: [],
      }),
    });
  });

  await page.route("**/api/v1/analytics/stats/operations*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        source: "hybrid",
        cacheStatus: "miss",
        generatedAt: "2026-12-18T12:00:00.000Z",
        range: "30d",
        compare: "previous_period",
        summary: { totalServices: 2, healthy: 2, warning: 0, critical: 0, clickhouseReady: true },
        services: [
          { service: "api-gateway", url: "", status: "HEALTHY", httpStatus: 200, latencyMs: 12, uptimeSec: 500, checkedAt: "2026-12-18T12:00:00.000Z" },
          { service: "user-service", url: "", status: "HEALTHY", httpStatus: 200, latencyMs: 18, uptimeSec: 500, checkedAt: "2026-12-18T12:00:00.000Z" },
        ],
        cache: { hits: 4, staleHits: 0, misses: 1, hitRatio: 0.8, connected: true },
        slos: { gatewayP50Ms: 20, gatewayP95Ms: 80, gatewayP99Ms: 150, errorRate5xxPct: 0, crashFreeSessionsPct: 99.95, layoutOverflowEvents: 0 },
      }),
    });
  });

  await page.route("**/api/v1/users/admin/list*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        items: [],
        nextCursor: null,
        hasMore: false,
        limit: 25,
        summary: { totalUsers: 0, registeredUsers: 0, guestUsers: 0, verifiedScholars: 0, suspendedUsers: 0 },
      }),
    });
  });

  await page.route("**/api/v1/users/admin/scholar-verifications*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        items: [],
        nextCursor: null,
        hasMore: false,
        limit: 20,
        counts: { pending: 0, underReview: 0, verified: 0, rejected: 0, revoked: 0, expedited: 0 },
      }),
    });
  });

  await page.route("**/api/v1/users/admin/subscriptions*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        items: [],
        nextCursor: null,
        hasMore: false,
        summary: { byStatus: {}, byProvider: {} },
      }),
    });
  });

  await page.route("**/api/v1/users/admin/plans*", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, items: [] }) });
  });

  await page.route("**/api/v1/users/admin/billing/webhooks*", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, items: [], nextCursor: null, hasMore: false }) });
  });

  await page.route("**/api/v1/users/billing/health*", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, verification: {} }) });
  });
}

async function seedAuthSession(page: Page) {
  const token = makeFakeToken();
  await page.addInitScript((jwt: string) => {
    localStorage.setItem("token", jwt);
    localStorage.setItem("qurapp-language", "en");
  }, token);
}

test.describe("Dashboard E2E smoke flows", () => {
  test("redirects unauthenticated dashboard traffic to /auth with safe next parameter", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/auth\?next=%2Fdashboard/);
  });

  test("supports keyboard skip-link, accessible chart table toggle, and Command Palette navigation", async ({
    page,
  }) => {
    await installAdminApiMocks(page);
    await seedAuthSession(page);

    await page.goto("/dashboard");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeAttached();

    await page.keyboard.press("Tab");
    await expect(skipLink).toBeFocused();

    const dataTableButton = page.getByRole("button", { name: "Data Table" }).first();
    await dataTableButton.click();

    const chartButton = page.getByRole("button", { name: "Chart" }).first();
    await expect(chartButton).toHaveAttribute("aria-pressed", "true");
    const table = page.getByRole("table", { name: "User Growth" });
    await expect(table).toBeVisible();
    await expect(table.locator("th[scope='col']").first()).toBeVisible();

    await page.keyboard.press("Control+k");
    const searchInput = page.getByPlaceholder("Jump to dashboard page, analytics, or quick action...");
    await expect(searchInput).toBeVisible();
    await searchInput.fill("Audit Logs");

    const auditOption = page.getByRole("option", { name: /Audit Logs/i }).first();
    await auditOption.click();

    await expect(page).toHaveURL(/\/dashboard\/audit-logs/);
    await expect(page.locator("code", { hasText: "admin-e2e-1" })).toBeVisible();
    await expect(page.getByText("ROLE_UPDATED").last()).toBeVisible();
  });

  test("switches to Arabic RTL without horizontal overflow on desktop or 375px mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await installAdminApiMocks(page);
    await seedAuthSession(page);

    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Executive Overview" })).toBeVisible();

    await page.getByRole("button", { name: "Switch interface language" }).click();
    await page.getByRole("menuitem", { name: /العربية/ }).click();

    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(
      page.getByRole("link", { name: "تخطي إلى المحتوى الرئيسي" }),
    ).toBeAttached();

    const desktopOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(desktopOverflow.scrollWidth).toBeLessThanOrEqual(desktopOverflow.clientWidth);

    await page.setViewportSize({ width: 375, height: 812 });
    const mobileOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(mobileOverflow.scrollWidth).toBeLessThanOrEqual(mobileOverflow.clientWidth);
  });

  test("completes Email -> Resend OTP -> 2FA flow with Dark Obsidian Gold theme toggle and navigates to /dashboard", async ({
    page,
  }) => {
    await installAdminApiMocks(page);
    await page.route("**/api/v1/auth/request-otp", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          channel: "email",
          expiresInSeconds: 300,
          canResendInSeconds: 30,
        }),
      });
    });
    await page.route("**/api/v1/auth/verify-otp", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          mfaRequired: true,
          mfaStatus: "verify_required",
          mfaChallengeToken: "e2e-challenge-token",
          expiresInSeconds: 300,
          backupCodesRemaining: 9,
          role: "SUPER_ADMIN",
          roles: ["SUPER_ADMIN"],
        }),
      });
    });
    await page.route("**/api/v1/auth/2fa/verify", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          method: "totp",
          remainingBackupCodes: 9,
          token: {
            accessToken: makeFakeToken(),
            refreshToken: "e2e-refresh-token",
          },
          role: "SUPER_ADMIN",
          roles: ["SUPER_ADMIN"],
          mfaVerified: true,
          amr: ["otp", "totp"],
          trustedDeviceToken: "e2e-trusted-device",
        }),
      });
    });

    await page.addInitScript(() => {
      localStorage.setItem("qurapp-language", "en");
    });

    await page.goto("/auth");
    await expect(page.getByRole("heading", { name: "Administrator Sign-In" })).toBeVisible();

    // Toggle Dark Obsidian Gold theme
    await page.getByRole("button", { name: "Change color theme" }).click();
    await page.getByRole("menuitem", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.getByLabel("Work email address").fill("admin-e2e@qurapp.org");
    await page.getByRole("button", { name: "Send Verification Code" }).click();

    await expect(page.getByRole("heading", { name: "Enter Email Verification Code" })).toBeVisible();
    await page.getByLabel("6-digit email verification code").fill("492817");
    await page.getByRole("button", { name: "Verify Email Code" }).click();

    await expect(page.getByRole("heading", { name: "Two-Factor Verification" })).toBeVisible();
    await page.getByLabel("6-digit authenticator code").fill("654321");
    await page.getByLabel("Trust this browser for 30 days").click();
    await page.getByRole("button", { name: "Complete Sign-In" }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Executive Overview" })).toBeVisible();
  });

  test("renders /auth in Arabic RTL on 375px mobile without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() => {
      localStorage.setItem("qurapp-language", "ar");
    });

    await page.goto("/auth");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { name: "تسجيل دخول المسؤول" })).toBeVisible();

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
  });

  test("navigates across Users, Scholars, Billing, Growth Analytics, and Operations SLO pages", async ({
    page,
  }) => {
    await installAdminApiMocks(page);
    await seedAuthSession(page);

    for (const [path, heading] of [
      ["/dashboard/users", "User Directory"],
      ["/dashboard/scholars", "Scholar Verification & Curation"],
      ["/dashboard/billing", "Billing, Subscriptions & Entitlements"],
      ["/dashboard/analytics/growth", "Growth, Acquisition & Guest Conversion"],
      ["/dashboard/analytics/operations", "Platform Operations, SLOs & Service Health"],
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    }
  });
});
