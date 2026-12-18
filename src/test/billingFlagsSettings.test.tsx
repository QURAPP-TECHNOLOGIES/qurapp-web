import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { BillingAndSubscriptionsConsole } from "@/components/dashboard/BillingAndSubscriptionsConsole";
import { FeatureFlagsConsole } from "@/components/dashboard/FeatureFlagsConsole";
import { TeamSettingsConsole } from "@/components/dashboard/TeamSettingsConsole";
import { apiGatewayUrl } from "@/lib/api";
import { server } from "@/test/mswServer";
import { renderWithProviders } from "@/test/testUtils";

describe("Task #274 — Billing Ops, Feature Flags & Team RBAC Console", () => {
  it("displays billing health, subscriptions, and grants a grace period", async () => {
    const graceSpy = vi.fn();

    server.use(
      http.get(`${apiGatewayUrl}/api/v1/users/billing/health`, () =>
        HttpResponse.json({ ok: true, verification: {} }),
      ),
      http.get(`${apiGatewayUrl}/api/v1/users/admin/subscriptions`, () =>
        HttpResponse.json({
          success: true,
          items: [
            {
              id: "sub-1",
              userId: "u-1",
              status: "ACTIVE",
              provider: "apple",
              productId: "qurapp.plus.monthly",
              originalTransactionId: "tx-1",
              environment: "Production",
              autoRenew: true,
              expiresAt: "2027-01-01T00:00:00.000Z",
              gracePeriodExpiresAt: null,
              createdAt: "2026-12-01T00:00:00.000Z",
              plan: { id: "p-1", code: "PREMIUM", name: "QurApp Plus" },
              user: { id: "u-1", displayName: "Zainab", email: "zainab@qurapp.org" },
            },
          ],
          nextCursor: null,
          hasMore: false,
          summary: {
            byStatus: { ACTIVE: 1, GRACE_PERIOD: 0, EXPIRED: 0, CANCELLED: 0 },
            byProvider: { apple: 1, google: 0, stripe: 0, internal: 0 },
          },
        }),
      ),
      http.get(`${apiGatewayUrl}/api/v1/users/admin/plans`, () =>
        HttpResponse.json({ success: true, items: [] }),
      ),
      http.get(`${apiGatewayUrl}/api/v1/users/admin/billing/webhooks`, () =>
        HttpResponse.json({
          success: true,
          items: [],
          nextCursor: null,
          hasMore: false,
        }),
      ),
      http.post(
        `${apiGatewayUrl}/api/v1/users/admin/subscriptions/sub-1/grant-grace`,
        async ({ request }) => {
          graceSpy(await request.json());
          return HttpResponse.json({ success: true });
        },
      ),
    );

    const user = userEvent.setup();
    renderWithProviders(<BillingAndSubscriptionsConsole />, {
      withAdminAuth: true,
    });

    expect(
      await screen.findByText(/Billing Verification Health: Operational/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Zainab")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /grant grace/i }));
    await user.click(
      screen.getByRole("button", { name: /grant grace period/i }),
    );
    await waitFor(() =>
      expect(graceSpy).toHaveBeenCalledWith(
        expect.objectContaining({ days: 7 }),
      ),
    );
  });

  it("toggles a feature flag only after confirmation modal", async () => {
    const patchSpy = vi.fn();

    server.use(
      http.get(`${apiGatewayUrl}/api/v1/users/admin/feature-flags`, () =>
        HttpResponse.json({
          ok: true,
          data: [
            {
              id: "ff-1",
              code: "RECO_LTR_V1",
              enabled: false,
              description: "LTR ranker",
              metadata: { pct: 10 },
              updatedAt: "2026-12-10T00:00:00.000Z",
            },
          ],
        }),
      ),
      http.patch(
        `${apiGatewayUrl}/api/v1/users/admin/feature-flags/RECO_LTR_V1`,
        async ({ request }) => {
          patchSpy(await request.json());
          return HttpResponse.json({ ok: true });
        },
      ),
    );

    const user = userEvent.setup();
    renderWithProviders(<FeatureFlagsConsole />, { withAdminAuth: true });

    expect(await screen.findByText("RECO_LTR_V1")).toBeInTheDocument();
    await user.click(screen.getByLabelText("Toggle RECO_LTR_V1"));
    expect(
      await screen.findByText("Enable RECO_LTR_V1?"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /enable flag/i }));

    await waitFor(() =>
      expect(patchSpy).toHaveBeenCalledWith(
        expect.objectContaining({ enabled: true }),
      ),
    );
  });

  it("lists team role assignments and updates roles", async () => {
    const updateSpy = vi.fn();
    server.use(
      http.get(`${apiGatewayUrl}/api/v1/admin/roles`, () =>
        HttpResponse.json({
          success: true,
          assignments: [
            {
              id: "r-1",
              userId: "user-admin-9",
              roles: ["ANALYST"],
              updatedAt: "2026-12-15T10:00:00.000Z",
            },
          ],
        }),
      ),
      http.patch(`${apiGatewayUrl}/api/v1/admin/roles/update`, async ({ request }) => {
        updateSpy(await request.json());
        return HttpResponse.json({ success: true });
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<TeamSettingsConsole />, { withAdminAuth: true });

    expect(await screen.findByText(/user-admin-9/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^edit$/i }));
    await user.click(screen.getByRole("button", { name: /save roles/i }));
    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({ userId: "user-admin-9", roles: ["ANALYST"] }),
      ),
    );
  });
});
