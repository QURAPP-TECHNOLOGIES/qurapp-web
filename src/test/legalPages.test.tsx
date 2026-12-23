import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { Navigate, Route, Routes } from "react-router-dom";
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
    expect(screen.getByText(/December 23, 2026/i)).toBeInTheDocument();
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
    expect(screen.getByText(/Cloud Infrastructure, Storage & Content Delivery/i)).toBeInTheDocument();
    expect(screen.getByText(/Real-Time Audio & Video Streaming/i)).toBeInTheDocument();
    expect(screen.getByText(/AI Language Processing & Speech Transcription/i)).toBeInTheDocument();
    expect(screen.getByText(/Apple App Store & Google Play/i)).toBeInTheDocument();
    expect(screen.getByText(/Sign in with Apple & Google Sign-In/i)).toBeInTheDocument();
    expect(screen.getByText(/5–7 years \(statutory\)/i)).toBeInTheDocument();
    expect(screen.getByText(/NSPrivacyTracking = false/i)).toBeInTheDocument();
    expect(screen.getAllByText(/privacy@qurapp\.com/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/export.*via Profile Settings/i)).not.toBeInTheDocument();

    // Ensure internal vendor, SDK, database, and bank names are not exposed.
    const bodyText = document.body.textContent ?? "";
    for (const forbidden of [
      "Cloudflare",
      "LiveKit",
      "OpenAI",
      "Anthropic",
      "OneSignal",
      "Sentry",
      "Resend",
      "Stripe",
      "Paystack",
      "NOWPayments",
      "Vercel",
      "Kuda",
      "Taj Bank",
      "ip-api",
      "ipwho",
      "FlutterSecureStorage",
      "SharedPreferences",
      "Hive",
    ]) {
      expect(bodyText, `Unexpected internal vendor leak: ${forbidden}`).not.toContain(forbidden);
    }
  });

  it("does not expose internal vendor, SDK, or bank names in Terms of Service", () => {
    renderWithProviders(<Terms />, {
      initialEntries: ["/terms"],
      withFilters: false,
    });
    const bodyText = document.body.textContent ?? "";
    for (const forbidden of [
      "Cloudflare",
      "LiveKit",
      "OpenAI",
      "Anthropic",
      "OneSignal",
      "Sentry",
      "Resend",
      "Stripe",
      "Paystack",
      "NOWPayments",
      "Vercel",
      "Kuda",
      "Taj Bank",
      "ip-api",
      "ipwho",
      "FlutterSecureStorage",
      "SharedPreferences",
      "Hive",
    ]) {
      expect(bodyText, `Unexpected internal vendor leak: ${forbidden}`).not.toContain(forbidden);
    }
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

  it("renders public /community-guidelines page with TOC, all 4 pillars, AR Niqab, QurAI rules, safety email, and zero vendor leaks", () => {
    renderWithProviders(<CommunityGuidelines />, {
      initialEntries: ["/community-guidelines"],
      withFilters: false,
    });

    expect(screen.getByRole("heading", { level: 1, name: /Community Guidelines/i })).toBeInTheDocument();
    expect(screen.getByText(/December 23, 2026/i)).toBeInTheDocument();
    expect(screen.getAllByText(/QURAPP TECHNOLOGIES LTD/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("navigation", { name: /Table of contents/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: /Respectful Engagement \(Adab\)/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: /Zero-Tolerance Enforcement & Appeals/i })).toBeInTheDocument();
    expect(screen.getByText(/AR Digital Niqab/i)).toBeInTheDocument();
    expect(screen.getByText(/in-app Report button/i)).toBeInTheDocument();
    expect(screen.getAllByText(/safety@qurapp\.com/i).length).toBeGreaterThan(0);
    const deleteLinks = screen.getAllByRole("link", { name: /Delete Account/i });
    expect(deleteLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of deleteLinks) {
      expect(link).toHaveAttribute("href", "/delete-account");
    }
    expect(screen.getByText(/within 24 hours/i)).toBeInTheDocument();

    const bodyText = document.body.textContent ?? "";
    for (const forbidden of [
      "Cloudflare",
      "LiveKit",
      "OpenAI",
      "Anthropic",
      "OneSignal",
      "Sentry",
      "Resend",
      "Stripe",
      "Paystack",
      "NOWPayments",
      "Vercel",
      "Kuda",
      "Taj Bank",
      "ip-api",
      "ipwho",
      "FlutterSecureStorage",
      "SharedPreferences",
      "Hive",
    ]) {
      expect(bodyText, `Unexpected internal vendor leak: ${forbidden}`).not.toContain(forbidden);
    }
  });

  it("redirects /guidelines alias route to /community-guidelines", () => {
    renderWithProviders(
      <Routes>
        <Route path="/community-guidelines" element={<CommunityGuidelines />} />
        <Route path="/guidelines" element={<Navigate to="/community-guidelines" replace />} />
      </Routes>,
      {
        initialEntries: ["/guidelines"],
        withFilters: false,
      },
    );

    expect(screen.getByRole("heading", { level: 1, name: /Community Guidelines/i })).toBeInTheDocument();
  });
});
