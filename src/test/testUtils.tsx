import type { ReactElement, ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderOptions } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AdminAuthProvider } from "@/context/AdminAuthContext";
import { DashboardFilterProvider } from "@/context/DashboardFilterContext";
import { LanguageProvider } from "@/i18n/LanguageContext";

export interface RenderWithProvidersOptions
  extends Omit<RenderOptions, "wrapper"> {
  initialEntries?: string[];
  withAdminAuth?: boolean;
  withFilters?: boolean;
}

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

export function renderWithProviders(
  ui: ReactElement,
  options: RenderWithProvidersOptions = {},
) {
  const {
    initialEntries = ["/dashboard"],
    withAdminAuth = false,
    withFilters = true,
    ...renderOptions
  } = options;

  if (withAdminAuth && !localStorage.getItem("token")) {
    localStorage.setItem("token", "valid-admin-token");
  }

  const queryClient = createTestQueryClient();

  function Wrapper({ children }: { children: ReactNode }) {
    let content = children;
    if (withFilters) {
      content = <DashboardFilterProvider>{content}</DashboardFilterProvider>;
    }
    if (withAdminAuth) {
      content = <AdminAuthProvider>{content}</AdminAuthProvider>;
    }
    return (
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <TooltipProvider>
            <MemoryRouter initialEntries={initialEntries}>
              {content}
            </MemoryRouter>
          </TooltipProvider>
        </LanguageProvider>
      </QueryClientProvider>
    );
  }

  return render(ui, { wrapper: Wrapper, ...renderOptions });
}
