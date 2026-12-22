import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/testUtils";
import Terms from "@/pages/Terms";
import Privacy from "@/pages/Privacy";
import DeleteAccount from "@/pages/DeleteAccount";
import CommunityGuidelines from "@/pages/CommunityGuidelines";

describe("Upgraded Legal & Compliance Pages (Task #368)", () => {
  it("renders upgraded Terms of Service with entity, Nigeria law, 3+, subscriptions, donations, and zero password copy", () => {
    renderWithProviders(<Terms />, {
      initialEntries: ["/terms"],
      withFilters: false,
    });

    expect(screen.getByRole("heading", { level: 1, name: /Terms of Service/i })).toBeInTheDocument();
    expect(screen.getAllByText(/QURAPP TECHNOLOGIES LTD/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Federal Republic of Nigeria/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/December 22, 2026/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /Family-Friendly Access \(3\+\)/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/7-day free trial/i)).toBeInTheDocument();
    expect(screen.getByText(/not tax-deductible charitable donations/i)).toBeInTheDocument();
    expect(screen.getByText(/QurAI is an automated artificial intelligence/i)).toBeInTheDocument();
    expect(screen.getByText(/Apple Inc\. and its subsidiaries are third-party beneficiaries/i)).toBeInTheDocument();
    expect(screen.queryByText(/safeguarding your account password/i)).not.toBeInTheDocument();
  });

  it("renders upgraded Privacy Policy with subprocessors table, retention schedule, AR Niqab clarity, and email export", () => {
    renderWithProviders(<Privacy />, {
      initialEntries: ["/privacy"],
      withFilters: false,
    });

    expect(screen.getByRole("heading", { level: 1, name: /Privacy Policy/i })).toBeInTheDocument();
    expect(screen.getByText(/Special Category Data/i)).toBeInTheDocument();
    expect(screen.getByText(/strictly on-device/i)).toBeInTheDocument();
    expect(screen.getByText(/Cloudflare \(CDN, R2, Edge\)/i)).toBeInTheDocument();
    expect(screen.getByText(/LiveKit Cloud/i)).toBeInTheDocument();
    expect(screen.getByText(/OpenAI & Anthropic/i)).toBeInTheDocument();
    expect(screen.getByText(/OneSignal/i)).toBeInTheDocument();
    expect(screen.getByText(/Sentry/i)).toBeInTheDocument();
    expect(screen.getByText(/5–7 years \(statutory\)/i)).toBeInTheDocument();
    expect(screen.getByText(/NSPrivacyTracking = false/i)).toBeInTheDocument();
    expect(screen.getAllByText(/privacy@qurapp\.com/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/export.*via Profile Settings/i)).not.toBeInTheDocument();
  });

  it("renders public /delete-account page with in-app steps, web form, subscription warning, and data summary", () => {
    renderWithProviders(<DeleteAccount />, {
      initialEntries: ["/delete-account"],
      withFilters: false,
    });

    expect(screen.getByRole("heading", { level: 1, name: /Account & Data Deletion/i })).toBeInTheDocument();
    expect(screen.getByText(/Option 1: Instant In-App Deletion/i)).toBeInTheDocument();
    expect(screen.getByText(/Option 2: Request Deletion on the Web/i)).toBeInTheDocument();
    expect(screen.getByText(/does not automatically cancel an active Apple App Store/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Submit Deletion Request/i })).toBeDisabled();
  });

  it("renders public /community-guidelines page with all 4 pillars and 24-hour moderation target", () => {
    renderWithProviders(<CommunityGuidelines />, {
      initialEntries: ["/community-guidelines"],
      withFilters: false,
    });

    expect(screen.getByRole("heading", { level: 1, name: /Community Guidelines/i })).toBeInTheDocument();
    expect(screen.getByText(/Respectful Engagement \(Adab\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Zero-Tolerance Enforcement & Appeals/i)).toBeInTheDocument();
    expect(screen.getByText(/within 24 hours/i)).toBeInTheDocument();
  });
});
