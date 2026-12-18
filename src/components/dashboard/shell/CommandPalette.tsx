import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Calendar, LogOut, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { useDashboardFilters } from "@/context/DashboardFilterContext";
import type { DashboardDateRange } from "@/context/DashboardFilterContext";
import { useLanguage } from "@/i18n/LanguageContext";
import type { DashboardTranslations } from "@/i18n/dashboardTranslations";
import { DASHBOARD_SECTIONS } from "@/lib/dashboardRoutes";
import { canAccessTab } from "@/lib/rbac";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useLanguage();
  const { roles, logout } = useAdminAuth();
  const { setRange, buildLinkWithFilters } = useDashboardFilters();

  const dateRangeActions: Array<{ value: DashboardDateRange; label: string }> = [
    { value: "24h", label: t.dashboard.shell.setRange24h },
    { value: "7d", label: t.dashboard.shell.setRange7d },
    { value: "30d", label: t.dashboard.shell.setRange30d },
    { value: "90d", label: t.dashboard.shell.setRange90d },
  ];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const navigateTo = (path: string) => {
    onOpenChange(false);
    navigate(buildLinkWithFilters(path));
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder={t.dashboard.shell.commandPlaceholder} />
      <CommandList>
        <CommandEmpty>{t.dashboard.shell.commandEmpty}</CommandEmpty>

        {DASHBOARD_SECTIONS.map((section) => {
          const allowedRoutes = section.routes.filter((r) =>
            canAccessTab(roles, r.id),
          );
          if (allowedRoutes.length === 0) return null;

          const sectionLabel =
            t.dashboard.sections[
              section.id as keyof DashboardTranslations["sections"]
            ] ?? section.label;

          return (
            <CommandGroup key={section.id} heading={sectionLabel}>
              {allowedRoutes.map((route) => {
                const Icon = route.icon;
                const routeLabel =
                  t.dashboard.routes[
                    route.id as keyof DashboardTranslations["routes"]
                  ] ?? route.label;
                return (
                  <CommandItem
                    key={route.id}
                    value={`${routeLabel} ${route.label} ${sectionLabel} ${route.keywords.join(" ")}`}
                    onSelect={() => navigateTo(route.path)}
                  >
                    <Icon className="me-2 h-4 w-4 text-primary" aria-hidden="true" />
                    <span>{routeLabel}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          );
        })}

        <CommandSeparator />

        <CommandGroup heading={t.dashboard.shell.quickActions}>
          <CommandItem
            value={`refresh cache reload data ${t.dashboard.shell.refreshAllQueries}`}
            onSelect={() => {
              onOpenChange(false);
              void queryClient.invalidateQueries();
              toast.success(t.dashboard.shell.refreshingToast);
            }}
          >
            <RefreshCw className="me-2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <span>{t.dashboard.shell.refreshAllQueries}</span>
          </CommandItem>

          {dateRangeActions.map((item) => (
            <CommandItem
              key={item.value}
              value={`${item.label} ${item.value}`}
              onSelect={() => {
                setRange(item.value);
                onOpenChange(false);
                toast.success(`${t.dashboard.shell.rangeUpdatedToast}: ${item.value}`);
              }}
            >
              <Calendar className="me-2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <span>{item.label}</span>
            </CommandItem>
          ))}

          <CommandItem
            value={`sign out logout ${t.dashboard.shell.logoutMenuItem}`}
            onSelect={() => {
              onOpenChange(false);
              void logout();
            }}
          >
            <LogOut className="me-2 h-4 w-4 text-destructive" aria-hidden="true" />
            <span>{t.dashboard.shell.logoutMenuItem}</span>
            <CommandShortcut>Exit</CommandShortcut>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
