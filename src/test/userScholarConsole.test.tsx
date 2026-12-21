import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { UserManagement } from "@/components/dashboard/UserManagement";
import { ScholarVerificationConsole } from "@/components/dashboard/ScholarVerificationConsole";
import { apiGatewayUrl } from "@/lib/api";
import { server } from "@/test/mswServer";
import { renderWithProviders } from "@/test/testUtils";

function wrapWithDashboard(ui: React.ReactElement) {
  return renderWithProviders(ui, { withAdminAuth: true });
}

describe("Task #272 — User Directory & Scholar Verification Console", () => {
  it("loads users from backend with search filters and keyset Next/Previous pagination", async () => {
    const requestedCursors: Array<string | null> = [];
    const requestedQueries: Array<string | null> = [];

    server.use(
      http.get(`${apiGatewayUrl}/api/v1/users/admin/list`, ({ request }) => {
        const url = new URL(request.url);
        const cursor = url.searchParams.get("cursor");
        const q = url.searchParams.get("q");
        requestedCursors.push(cursor);
        requestedQueries.push(q);

        if (cursor === "cursor-page-2") {
          return HttpResponse.json({
            success: true,
            items: [
              {
                id: "u-page-2",
                authUserId: "auth-2",
                username: "bilal",
                name: "Bilal Qari",
                displayName: "Bilal Qari",
                email: "bilal@qurapp.org",
                phoneNumber: null,
                profilePictureUrl: null,
                privacy: "public",
                onboardingStatus: "COMPLETED",
                preferredLanguage: "en",
                countryCode: "GB",
                isGuest: false,
                isScholar: false,
                isVerified: false,
                isFeatured: false,
                featuredRank: null,
                featuredCategory: null,
                role: "USER",
                userType: "Member",
                followersCount: 12,
                followingCount: 5,
                majaalisJoined: 3,
                khatmahRoomJoined: 1,
                rejectionReason: null,
                createdAt: "2026-12-01T10:00:00.000Z",
                updatedAt: "2026-12-01T10:00:00.000Z",
                subscriptions: [],
                scholarVerification: null,
              },
            ],
            nextCursor: null,
            hasMore: false,
            limit: 25,
            summary: {
              totalUsers: 2,
              registeredUsers: 2,
              guestUsers: 0,
              verifiedScholars: 1,
              suspendedUsers: 0,
            },
          });
        }

        return HttpResponse.json({
          success: true,
          items: [
            {
              id: "u-1",
              authUserId: "auth-1",
              username: "tariq",
              name: "Tariq Al-Mansur",
              displayName: "Tariq Al-Mansur",
              email: "tariq@qurapp.org",
              phoneNumber: null,
              profilePictureUrl: null,
              privacy: "public",
              onboardingStatus: "COMPLETED",
              preferredLanguage: "ar",
              countryCode: "EG",
              isGuest: false,
              isScholar: true,
              isVerified: true,
              isFeatured: true,
              featuredRank: 1,
              featuredCategory: "Tafsir",
              role: "SCHOLAR",
              userType: "Scholar",
              followersCount: 420,
              followingCount: 18,
              majaalisJoined: 14,
              khatmahRoomJoined: 9,
              rejectionReason: null,
              createdAt: "2026-12-10T10:00:00.000Z",
              updatedAt: "2026-12-10T10:00:00.000Z",
              subscriptions: [],
              scholarVerification: {
                id: "sv-1",
                status: "VERIFIED",
                expeditedByEndorsements: false,
              },
            },
          ],
          nextCursor: "cursor-page-2",
          hasMore: true,
          limit: 25,
          summary: {
            totalUsers: 2,
            registeredUsers: 2,
            guestUsers: 0,
            verifiedScholars: 1,
            suspendedUsers: 0,
          },
        });
      }),
      http.get(`${apiGatewayUrl}/api/v1/users/admin/u-1`, () =>
        HttpResponse.json({
          success: true,
          user: {
            id: "u-1",
            authUserId: "auth-1",
            username: "tariq",
            name: "Tariq Al-Mansur",
            displayName: "Tariq Al-Mansur",
            email: "tariq@qurapp.org",
            phoneNumber: null,
            profilePictureUrl: null,
            privacy: "public",
            onboardingStatus: "COMPLETED",
            preferredLanguage: "ar",
            countryCode: "EG",
            isGuest: false,
            isScholar: true,
            isVerified: true,
            isFeatured: true,
            featuredRank: 1,
            featuredCategory: "Tafsir",
            role: "MODERATOR",
            userType: "Scholar",
            followersCount: 420,
            followingCount: 18,
            majaalisJoined: 14,
            khatmahRoomJoined: 9,
            rejectionReason: null,
            createdAt: "2026-12-10T10:00:00.000Z",
            updatedAt: "2026-12-10T10:00:00.000Z",
            _count: {
              followers: 420,
              following: 18,
              blocksSent: 0,
              blocksReceived: 0,
              mutesSent: 0,
              mutesReceived: 0,
              endorsementsReceived: 3,
              officeHourBookings: 7,
            },
          },
        }),
      ),
      http.patch(`${apiGatewayUrl}/api/v1/admin/roles/update`, () =>
        HttpResponse.json({ success: true }),
      ),
    );

    const user = userEvent.setup();
    wrapWithDashboard(<UserManagement />);

    expect(await screen.findByText("Tariq Al-Mansur")).toBeInTheDocument();
    expect(screen.queryByText("Guest Accounts")).toBeNull();
    expect(screen.queryByLabelText("Account type filter")).toBeNull();

    // Advance via keyset cursor
    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(await screen.findByText("Bilal Qari")).toBeInTheDocument();
    expect(requestedCursors).toContain("cursor-page-2");

    // Go back
    await user.click(screen.getByRole("button", { name: /previous/i }));
    expect(await screen.findByText("Tariq Al-Mansur")).toBeInTheDocument();
    expect(screen.queryByText("Guest Accounts")).toBeNull();
    expect(screen.queryByLabelText("Account type filter")).toBeNull();

    // Search
    await user.type(screen.getByLabelText(/search users/i), "tariq");
    await user.click(screen.getByRole("button", { name: /^search$/i }));
    await waitFor(() => expect(requestedQueries).toContain("tariq"));

    // Open detail drawer and save role update
    await user.click(screen.getByRole("button", { name: /inspect/i }));
    expect(await screen.findByText("User Profile Details")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /save role changes/i }));
    await waitFor(() => {
      expect(screen.getByText("Dashboard Role Assignment")).toBeInTheDocument();
    });
  }, 20000);

  it("reviews scholar verification application and approves with admin sync", async () => {
    const reviewSpy = vi.fn();
    const approveSpy = vi.fn();

    server.use(
      http.get(
        `${apiGatewayUrl}/api/v1/users/admin/scholar-verifications`,
        () =>
          HttpResponse.json({
            success: true,
            items: [
              {
                id: "sv-100",
                userId: "u-scholar-1",
                status: "PENDING",
                institutionName: "Al-Azhar University",
                academicDegree: "Ijazah in Hafs",
                madhhab: "Shafi'i",
                specializations: ["Tajweed", "Tafsir"],
                sanadDetails: "Connected chain via Sheikh Ibrahim",
                ijazahDetails: "Hafs an Asim",
                documentUrls: ["https://cdn.qurapp.org/ijazah/1.pdf"],
                expeditedByEndorsements: true,
                adminNotes: null,
                rejectionReason: null,
                reviewedAt: null,
                createdAt: "2026-12-12T08:00:00.000Z",
                user: {
                  id: "u-scholar-1",
                  username: "ustadh_zaid",
                  displayName: "Ustadh Zaid",
                  email: "zaid@qurapp.org",
                  profilePictureUrl: null,
                  countryCode: "EG",
                  preferredLanguage: "ar",
                  isScholar: true,
                  isVerified: false,
                  isFeatured: false,
                  followersCount: 95,
                  officeHours: [],
                  endorsementsReceived: [],
                },
              },
            ],
            nextCursor: null,
            hasMore: false,
            limit: 20,
            counts: {
              pending: 1,
              underReview: 0,
              verified: 0,
              rejected: 0,
              revoked: 0,
              expedited: 1,
            },
          }),
      ),
      http.post(
        `${apiGatewayUrl}/api/v1/users/scholar-verification/review`,
        async ({ request }) => {
          reviewSpy(await request.json());
          return HttpResponse.json({ success: true, status: "VERIFIED" });
        },
      ),
      http.post(
        `${apiGatewayUrl}/api/v1/admin/scholars/approve`,
        async ({ request }) => {
          approveSpy(await request.json());
          return HttpResponse.json({ success: true });
        },
      ),
    );

    const user = userEvent.setup();
    wrapWithDashboard(<ScholarVerificationConsole />);

    expect(await screen.findByText("Ustadh Zaid")).toBeInTheDocument();
    expect(screen.getByText("Al-Azhar University")).toBeInTheDocument();
    expect(screen.getByText("Expedited")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^approve$/i }));
    await user.click(screen.getByRole("button", { name: /confirm decision/i }));

    await waitFor(() => {
      expect(reviewSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          verificationId: "sv-100",
          userId: "u-scholar-1",
          decision: "APPROVED",
        }),
      );
      expect(approveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          scholarId: "u-scholar-1",
        }),
      );
    });
  });
});
