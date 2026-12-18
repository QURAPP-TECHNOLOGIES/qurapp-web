import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { NotificationManagement } from "@/components/dashboard/NotificationManagement";
import { NotificationsPanel } from "@/components/dashboard/NotificationsPanel";
import { apiGatewayUrl } from "@/lib/api";
import { server } from "@/test/mswServer";
import { renderWithProviders } from "@/test/testUtils";

describe("Task #273 — Notification Campaign Studio & Live Operational Alerts", () => {
  it("estimates reach, previews email HTML in a sandboxed iframe, and schedules a campaign", async () => {
    const createSpy = vi.fn();

    server.use(
      http.get(`${apiGatewayUrl}/api/v1/notifications/admin/campaigns`, () =>
        HttpResponse.json({
          success: true,
          items: [],
          nextCursor: null,
          hasMore: false,
          summary: {
            total: 0,
            scheduled: 0,
            sent: 0,
            totalDelivered: 0,
            totalOpened: 0,
            totalBounced: 0,
          },
        }),
      ),
      http.post(
        `${apiGatewayUrl}/api/v1/notifications/admin/campaigns/estimate`,
        () =>
          HttpResponse.json({
            success: true,
            estimatedReach: 412,
            activeDeviceUsers: 500,
            suppressedEmailCount: 12,
          }),
      ),
      http.post(`${apiGatewayUrl}/api/v1/notifications/emails/preview`, () =>
        HttpResponse.json({
          html: "<html><body><h1>Ramadan Khatmah Preview</h1></body></html>",
        }),
      ),
      http.post(
        `${apiGatewayUrl}/api/v1/notifications/admin/campaigns`,
        async ({ request }) => {
          createSpy(await request.json());
          return HttpResponse.json({
            success: true,
            campaign: {
              id: "cmp-1",
              title: "Ramadan Launch",
              body: "Join the global Khatmah circle.",
              channels: ["in_app", "push", "email"],
              emailTemplate: "ramadan-khatmah",
              segmentFilter: {},
              status: "scheduled",
              scheduledAt: null,
              respectPrayerWindows: true,
              respectUserTimezone: true,
              estimatedAudience: 412,
              sentCount: 0,
              deliveredCount: 0,
              openedCount: 0,
              bouncedCount: 0,
              createdBy: "admin-1",
              createdAt: "2026-12-18T10:00:00.000Z",
            },
          });
        },
      ),
    );

    const user = userEvent.setup();
    renderWithProviders(<NotificationManagement />);

    expect(
      await screen.findByText(/Notification & Email Campaign Studio/i),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/campaign title/i),
      "Ramadan Launch",
    );
    await user.type(
      screen.getByLabelText(/message body/i),
      "Join the global Khatmah circle.",
    );
    await user.click(screen.getByLabelText(/resend email/i));
    await user.click(screen.getByRole("button", { name: /estimate reach/i }));
    expect(await screen.findByText(/estimated reach: 412/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /preview html/i }));
    const iframe = await screen.findByTitle("Email Template Preview");
    expect(iframe).toHaveAttribute("sandbox", "");

    await user.click(screen.getByRole("button", { name: /schedule campaign/i }));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Ramadan Launch",
          emailTemplate: "ramadan-khatmah",
          status: "scheduled",
        }),
      );
    });
  }, 20000);

  it("renders real operational alerts and acknowledges them", async () => {
    const ackSpy = vi.fn();

    server.use(
      http.get(`${apiGatewayUrl}/api/v1/notifications/admin/alerts`, () =>
        HttpResponse.json({
          success: true,
          items: [
            {
              id: "alert-1",
              category: "moderation",
              severity: "critical",
              title: "Velocity spike on room-42",
              message: "5 reports received in 10 minutes.",
              sourceService: "admin-service",
              actionUrl: "/dashboard/moderation",
              acknowledged: false,
              createdAt: "2026-12-18T12:00:00.000Z",
            },
          ],
          unreadCount: 1,
          hasMore: false,
          nextCursor: null,
        }),
      ),
      http.patch(
        `${apiGatewayUrl}/api/v1/notifications/admin/alerts/alert-1/ack`,
        () => {
          ackSpy();
          return HttpResponse.json({ success: true });
        },
      ),
    );

    const user = userEvent.setup();
    renderWithProviders(<NotificationsPanel />);

    expect(
      await screen.findByText("Velocity spike on room-42"),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: /acknowledge velocity spike on room-42/i,
      }),
    );
    await waitFor(() => expect(ackSpy).toHaveBeenCalledTimes(1));
  });
});
