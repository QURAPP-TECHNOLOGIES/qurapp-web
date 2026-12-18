import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AuditLogViewer } from "@/components/dashboard/AuditLogViewer";
import { UserGrowthChart } from "@/components/dashboard/UserGrowthChart";
import { DashboardLayout } from "@/components/dashboard/shell/DashboardLayout";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DashboardFilterProvider } from "@/context/DashboardFilterContext";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { apiGatewayUrl } from "@/lib/api";
import { server } from "./mswServer";

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
}

function LocationEcho() {
  const location = useLocation();
  return <div data-testid="location-echo">{`${location.pathname}${location.search}`}</div>;
}

function TestProviders({
  children,
  initialEntries = ["/dashboard"],
}: {
  children: ReactNode;
  initialEntries?: string[];
}) {
  const queryClient = createTestQueryClient();
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <TooltipProvider>
          <MemoryRouter initialEntries={initialEntries}>
            <DashboardFilterProvider>{children}</DashboardFilterProvider>
          </MemoryRouter>
        </TooltipProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

describe("dashboard component integration with MSW", () => {
  it("redirects unauthenticated ProtectedRoute traffic to /auth with safe next parameter", async () => {
    render(
      <TestProviders initialEntries={["/dashboard/audit-logs"]}>
        <Routes>
          <Route
            path="/dashboard/audit-logs"
            element={
              <ProtectedRoute>
                <div>Protected Content</div>
              </ProtectedRoute>
            }
          />
          <Route path="/auth" element={<LocationEcho />} />
        </Routes>
      </TestProviders>,
    );

    expect(await screen.findByTestId("location-echo")).toHaveTextContent(
      "/auth?next=%2Fdashboard%2Faudit-logs",
    );
  });

  it("renders ProtectedRoute children for verified SUPER_ADMIN and fails closed on 403", async () => {
    localStorage.setItem("token", "valid-admin-token");

    const { unmount } = render(
      <TestProviders initialEntries={["/dashboard"]}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <div>Executive Console Loaded</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </TestProviders>,
    );

    expect(await screen.findByText("Executive Console Loaded")).toBeInTheDocument();
    unmount();

    server.use(
      http.get(`${apiGatewayUrl}/api/v1/admin/session/me`, () =>
        HttpResponse.json({ message: "Forbidden" }, { status: 403 }),
      ),
    );

    render(
      <TestProviders initialEntries={["/dashboard"]}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <div>Should Not Render</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </TestProviders>,
    );

    expect(await screen.findByText("Access Restricted")).toBeInTheDocument();
    expect(screen.queryByText("Should Not Render")).not.toBeInTheDocument();
  });

  it("renders AuditLogViewer rows from MSW and expands JSON payload details", async () => {
    const user = userEvent.setup();

    render(
      <TestProviders initialEntries={["/dashboard/audit-logs"]}>
        <AuditLogViewer />
      </TestProviders>,
    );

    expect(await screen.findByText(/admin-test-1/)).toBeInTheDocument();
    expect(screen.getAllByText("ROLE_UPDATED").length).toBeGreaterThanOrEqual(1);

    const expandButton = screen.getByRole("button", { name: "Expand payload" });
    await user.click(expandButton);

    expect(await screen.findByText(/"targetUserId": "user-42"/)).toBeInTheDocument();
  });

  it("provides semantic data-table alternative on UserGrowthChart", async () => {
    const user = userEvent.setup();

    render(
      <TestProviders>
        <UserGrowthChart />
      </TestProviders>,
    );

    const toggleButton = screen.getByRole("button", { name: "Data Table" });
    expect(toggleButton).toHaveAttribute("aria-pressed", "false");

    const hiddenTable = screen.getByRole("table", { name: "User Growth" });
    expect(hiddenTable.parentElement).toHaveClass("sr-only");

    await user.click(toggleButton);

    const chartButton = screen.getByRole("button", { name: "Chart" });
    expect(chartButton).toHaveAttribute("aria-pressed", "true");
    const visibleTable = screen.getByRole("table", { name: "User Growth" });
    expect(visibleTable.parentElement).not.toHaveClass("sr-only");
  });

  it("renders DashboardLayout landmarks and switches document dir to RTL in Arabic", async () => {
    const user = userEvent.setup();
    localStorage.setItem("token", "valid-admin-token");
    localStorage.setItem("qurapp-language", "en");

    render(
      <TestProviders initialEntries={["/dashboard"]}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<div>Overview Child Ready</div>} />
          </Route>
        </Routes>
      </TestProviders>,
    );

    expect(await screen.findByText("Overview Child Ready")).toBeInTheDocument();

    const skipLink = screen.getByRole("link", { name: "Skip to main content" });
    expect(skipLink).toHaveAttribute("href", "#dashboard-main-content");

    const mainEl = screen.getByRole("main");
    expect(mainEl).toHaveAttribute("id", "dashboard-main-content");
    expect(mainEl).toHaveAttribute("tabindex", "-1");

    const statusRegion = screen.getByRole("status");
    expect(statusRegion).toHaveAttribute("aria-live", "polite");

    const langTrigger = screen.getByRole("button", { name: "Switch interface language" });
    await user.click(langTrigger);

    const arabicItem = await screen.findByRole("menuitem", { name: /العربية/ });
    await user.click(arabicItem);

    await waitFor(() => {
      expect(document.documentElement.dir).toBe("rtl");
      expect(document.documentElement.lang).toBe("ar");
    });

    expect(
      screen.getByRole("link", { name: "تخطي إلى المحتوى الرئيسي" }),
    ).toBeInTheDocument();
  });
});
