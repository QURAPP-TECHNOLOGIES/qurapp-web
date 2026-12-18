import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import Auth from "@/pages/Auth";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { apiGatewayUrl, TRUSTED_DEVICE_STORAGE_KEY } from "@/lib/api";
import { server } from "./mswServer";

function LocationEcho() {
  const location = useLocation();
  return <div data-testid="location-echo">{`${location.pathname}${location.search}`}</div>;
}

function renderAuth(initialEntry = "/auth", lang = "en") {
  localStorage.setItem("qurapp-language", lang);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <TooltipProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
              <Route path="/auth" element={<Auth />} />
              <Route path="/dashboard/*" element={<LocationEcho />} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </LanguageProvider>
    </QueryClientProvider>,
  );
}

describe("Admin Email + Resend OTP and mandatory 2FA flow", () => {
  it("completes first-time inline TOTP setup and backup codes handover without persisting challenge token", async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${apiGatewayUrl}/api/v1/auth/verify-otp`, () =>
        HttpResponse.json({
          mfaRequired: true,
          mfaStatus: "setup_required",
          mfaChallengeToken: "ephemeral-setup-jwt",
          expiresInSeconds: 600,
          role: "SUPER_ADMIN",
          roles: ["SUPER_ADMIN"],
        }),
      ),
      http.post(`${apiGatewayUrl}/api/v1/auth/2fa/setup/confirm`, () =>
        HttpResponse.json({
          ok: true,
          isRotation: false,
          backupCodes: [
            "CODE-0001",
            "CODE-0002",
            "CODE-0003",
            "CODE-0004",
            "CODE-0005",
            "CODE-0006",
            "CODE-0007",
            "CODE-0008",
            "CODE-0009",
            "CODE-0010",
          ],
          remainingBackupCodes: 10,
          token: {
            accessToken: "final-setup-jwt",
            refreshToken: "final-setup-refresh",
          },
          role: "SUPER_ADMIN",
          roles: ["SUPER_ADMIN"],
          mfaVerified: true,
          amr: ["otp", "totp"],
          trustedDeviceToken: "trusted-browser-tok-1",
        }),
      ),
    );

    renderAuth("/auth?next=%2Fdashboard%2Faudit-logs");

    const emailInput = await screen.findByLabelText("Work email address");
    await user.type(emailInput, "amina@qurapp.org");
    await user.click(screen.getByRole("button", { name: "Send Verification Code" }));

    const otpInput = await screen.findByLabelText("6-digit email verification code");
    await user.type(otpInput, "492817");
    await user.click(screen.getByRole("button", { name: "Verify Email Code" }));

    // Ephemeral challenge token must never enter localStorage
    expect(
      await screen.findByRole("heading", { name: "Set Up Two-Factor Authentication" }),
    ).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
    expect(await screen.findByAltText(/QR code/i)).toBeInTheDocument();

    // Expand manual key & confirm TOTP
    await user.click(screen.getByRole("button", { name: "Enter setup key manually instead" }));
    expect(screen.getByText("JBSWY3DPEHPK3PXP")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Authenticator verification code"), "123456");
    await user.click(screen.getByLabelText("Trust this browser for 30 days"));
    await user.click(screen.getByRole("button", { name: "Verify & Enable 2FA" }));

    // Backup code handover screen
    expect(
      await screen.findByRole("heading", { name: "Save Your Recovery Backup Codes" }),
    ).toBeInTheDocument();
    expect(screen.getByText("CODE-0001")).toBeInTheDocument();
    expect(screen.getByText("CODE-0010")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Enter Admin Console" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Confirm you have saved your backup codes before continuing.",
    );

    await user.click(screen.getByLabelText("I have securely saved these recovery codes"));
    await user.click(screen.getByRole("button", { name: "Enter Admin Console" }));

    await waitFor(() => {
      expect(screen.getByTestId("location-echo")).toHaveTextContent("/dashboard/audit-logs");
    });
    expect(localStorage.getItem("token")).toBe("final-setup-jwt");
    expect(localStorage.getItem("refreshToken")).toBe("final-setup-refresh");
    expect(localStorage.getItem(TRUSTED_DEVICE_STORAGE_KEY)).toBe("trusted-browser-tok-1");
  });

  it("verifies returning admin with TOTP and stores 30-day trusted device token", async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${apiGatewayUrl}/api/v1/auth/2fa/verify`, async ({ request }) => {
        const body = (await request.json()) as { trustDevice?: boolean; code?: string };
        return HttpResponse.json({
          ok: true,
          method: "totp",
          remainingBackupCodes: 9,
          token: {
            accessToken: body.code === "654321" ? "verified-returning-jwt" : "bad",
            refreshToken: "verified-returning-refresh",
          },
          role: "MODERATOR",
          roles: ["MODERATOR"],
          mfaVerified: true,
          amr: ["otp", "totp"],
          ...(body.trustDevice ? { trustedDeviceToken: "trusted-returning-tok" } : {}),
        });
      }),
    );

    renderAuth("/auth");

    await user.type(await screen.findByLabelText("Work email address"), "mod@qurapp.org");
    await user.click(screen.getByRole("button", { name: "Send Verification Code" }));

    await user.type(await screen.findByLabelText("6-digit email verification code"), "111222");
    await user.click(screen.getByRole("button", { name: "Verify Email Code" }));

    expect(
      await screen.findByRole("heading", { name: "Two-Factor Verification" }),
    ).toBeInTheDocument();
    await user.type(await screen.findByLabelText("6-digit authenticator code"), "654321");
    await user.click(screen.getByLabelText("Trust this browser for 30 days"));
    await user.click(screen.getByRole("button", { name: "Complete Sign-In" }));

    await waitFor(() => {
      expect(screen.getByTestId("location-echo")).toHaveTextContent("/dashboard");
    });
    expect(localStorage.getItem("token")).toBe("verified-returning-jwt");
    expect(localStorage.getItem(TRUSTED_DEVICE_STORAGE_KEY)).toBe("trusted-returning-tok");
  });

  it("supports recovery backup code login for returning admins", async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${apiGatewayUrl}/api/v1/auth/2fa/verify`, async ({ request }) => {
        const body = (await request.json()) as { backupCode?: string };
        expect(body.backupCode).toBe("ABCD-EFGH");
        return HttpResponse.json({
          ok: true,
          method: "backup_code",
          remainingBackupCodes: 8,
          token: {
            accessToken: "backup-login-jwt",
            refreshToken: "backup-login-refresh",
          },
          role: "ANALYST",
          roles: ["ANALYST"],
          mfaVerified: true,
          amr: ["otp", "backup_code"],
        });
      }),
    );

    renderAuth("/auth");

    await user.type(await screen.findByLabelText("Work email address"), "analyst@qurapp.org");
    await user.click(screen.getByRole("button", { name: "Send Verification Code" }));
    await user.type(await screen.findByLabelText("6-digit email verification code"), "123456");
    await user.click(screen.getByRole("button", { name: "Verify Email Code" }));

    await user.click(await screen.findByRole("button", { name: "Backup Code" }));
    await user.type(screen.getByLabelText("Recovery backup code"), "abcd-efgh");
    await user.click(screen.getByRole("button", { name: "Complete Sign-In" }));

    await waitFor(() => {
      expect(screen.getByTestId("location-echo")).toHaveTextContent("/dashboard");
    });
    expect(localStorage.getItem("token")).toBe("backup-login-jwt");
  });

  it("displays accessible role=alert error when non-admin email is rejected with 403", async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${apiGatewayUrl}/api/v1/auth/verify-otp`, () =>
        HttpResponse.json(
          { error: "admin_access_required", message: "Administrator access required" },
          { status: 403 },
        ),
      ),
    );

    renderAuth("/auth");

    await user.type(await screen.findByLabelText("Work email address"), "reader@qurapp.org");
    await user.click(screen.getByRole("button", { name: "Send Verification Code" }));
    await user.type(await screen.findByLabelText("6-digit email verification code"), "123456");
    await user.click(screen.getByRole("button", { name: "Verify Email Code" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This email does not have an authorized QurApp Admin role.");
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("renders Arabic RTL layout while keeping email input LTR", async () => {
    renderAuth("/auth", "ar");
    const heading = await screen.findByRole("heading", { name: "تسجيل دخول المسؤول" });
    expect(heading).toBeInTheDocument();
    expect(document.documentElement.dir).toBe("rtl");
    const emailInput = screen.getByLabelText("عنوان البريد الإلكتروني الإداري");
    expect(emailInput).toHaveAttribute("dir", "ltr");
    expect(emailInput).toHaveAttribute("autocomplete", "email");
  });
});
