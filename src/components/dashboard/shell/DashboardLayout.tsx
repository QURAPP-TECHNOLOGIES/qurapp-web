import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  Calendar,
  ChevronDown,
  ChevronRight,
  Download,
  Filter,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { QurAppEmblem } from "@/components/QurAppLogo";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/dashboard/ThemeToggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAdminAuth } from "@/context/AdminAuthContext";
import {
  useDashboardFilters,
  type DashboardCompareMode,
  type DashboardDateRange,
  type DashboardEnvFilter,
  type DashboardLocaleFilter,
  type DashboardPlatformFilter,
} from "@/context/DashboardFilterContext";
import { useLanguage } from "@/i18n/LanguageContext";
import type { DashboardTranslations } from "@/i18n/dashboardTranslations";
import { languages } from "@/i18n/types";
import { adminGet, adminQueryKeys } from "@/lib/adminApi";
import {
  DASHBOARD_SECTIONS,
  getRouteByPathname,
  type DashboardSectionId,
} from "@/lib/dashboardRoutes";
import { canAccessTab, getRoleMeta } from "@/lib/rbac";
import { CommandPalette } from "./CommandPalette";
import { PageSkeleton } from "./DashboardSkeleton";
import { WidgetErrorBoundary } from "./WidgetErrorBoundary";

interface ReportStatsResponse {
  success?: boolean;
  stats?: {
    pending?: number;
    urgent?: number;
    velocityAlerts?: number;
  };
}

export function DashboardLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { dir, t } = useLanguage();
  const { session, roles, logout } = useAdminAuth();
  const {
    filters,
    activeFilterCount,
    setRange,
    setCompare,
    setLocale,
    setPlatform,
    setEnv,
    resetFilters,
    buildLinkWithFilters,
    triggerExport,
    hasExportHandler,
  } = useDashboardFilters();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [collapsedSections, setCollapsedSections] = useState<Set<DashboardSectionId>>(
    () => new Set(),
  );

  const activeRoute = getRouteByPathname(location.pathname);
  const getSectionLabel = (id: DashboardSectionId, fallback: string) =>
    t.dashboard.sections[id as keyof DashboardTranslations["sections"]] ?? fallback;
  const getRouteLabel = (id: string, fallback: string) =>
    t.dashboard.routes[id as keyof DashboardTranslations["routes"]] ?? fallback;
  const activeRouteLabel = getRouteLabel(activeRoute.id, activeRoute.label);
  const activeSectionLabel = getSectionLabel(
    activeRoute.section,
    activeRoute.sectionLabel,
  );
  const canReadModeration = canAccessTab(roles, "moderation");

  useEffect(() => {
    setLiveAnnouncement(`${activeRouteLabel}`);
  }, [activeRouteLabel]);

  const reportStatsQuery = useQuery({
    queryKey: adminQueryKeys.reportStats(),
    queryFn: ({ signal }) =>
      adminGet<ReportStatsResponse>("/api/v1/admin/reports/stats", undefined, signal),
    enabled: canReadModeration,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  const pendingAlertsCount =
    (reportStatsQuery.data?.stats?.pending ?? 0) +
    (reportStatsQuery.data?.stats?.velocityAlerts ?? 0);

  const toggleSection = (sectionId: DashboardSectionId) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  };

  const identityLabel =
    session?.displayName ||
    session?.email ||
    session?.phone ||
    (session?.userId ? `Admin ${session.userId.slice(0, 6)}` : "Admin");
  const initials =
    identityLabel
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "AD";
  const primaryRoleMeta = roles[0] ? getRoleMeta(roles[0]) : null;

  const handleGlobalRefresh = () => {
    void queryClient.invalidateQueries();
    toast.success(t.dashboard.shell.refreshingToast);
    setLiveAnnouncement(t.dashboard.shell.refreshingToast);
  };

  const handleGlobalExport = () => {
    const exported = triggerExport();
    if (!exported) {
      toast.info(t.dashboard.shell.exportUnavailableToast);
    } else {
      setLiveAnnouncement(t.dashboard.shell.exportTriggeredAnnouncement);
    }
  };

  const handleResetFilters = () => {
    resetFilters();
    setLiveAnnouncement(t.dashboard.shell.filtersResetAnnouncement);
  };

  const drawerOffscreenX = dir === "rtl" ? "100%" : "-100%";

  const renderNavSections = (isMobile: boolean) => (
    <div className="space-y-4">
      {DASHBOARD_SECTIONS.map((section) => {
        const visibleRoutes = section.routes.filter((r) => canAccessTab(roles, r.id));
        if (visibleRoutes.length === 0) return null;

        const sectionLabel = getSectionLabel(section.id, section.label);
        const isSectionCollapsed = !isMobile && sidebarOpen && collapsedSections.has(section.id);

        return (
          <div key={section.id} className="space-y-1">
            {(isMobile || sidebarOpen) && (
              <button
                type="button"
                aria-expanded={!isSectionCollapsed}
                onClick={() => toggleSection(section.id)}
                className="w-full flex items-center justify-between px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 hover:text-foreground transition-colors"
              >
                <span className="truncate">{sectionLabel}</span>
                {isSectionCollapsed ? (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
            )}

            {!isSectionCollapsed &&
              visibleRoutes.map((item) => {
                const Icon = item.icon;
                const itemLabel = getRouteLabel(item.id, item.label);
                const targetTo = buildLinkWithFilters(item.path);
                const linkNode = (
                  <NavLink
                    key={item.id}
                    to={targetTo}
                    end={item.path === "/dashboard"}
                    onClick={() => {
                      if (isMobile) setMobileSidebarOpen(false);
                    }}
                    className={({ isActive }) =>
                      `w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-start ${
                        isActive
                          ? "bg-primary/10 text-primary font-semibold"
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      } ${!isMobile && !sidebarOpen ? "justify-center px-2" : ""}`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {(isMobile || sidebarOpen) && (
                      <span className="text-sm font-medium truncate">{itemLabel}</span>
                    )}
                  </NavLink>
                );

                if (!isMobile && !sidebarOpen) {
                  return (
                    <Tooltip key={item.id}>
                      <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
                      <TooltipContent side={dir === "rtl" ? "left" : "right"}>
                        {itemLabel}
                      </TooltipContent>
                    </Tooltip>
                  );
                }

                return linkNode;
              })}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex">
      <a
        href="#dashboard-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        {t.dashboard.shell.skipToContent}
      </a>

      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {liveAnnouncement}
      </div>

      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />

      {/* Mobile Backdrop */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <motion.aside
            initial={{ x: drawerOffscreenX }}
            animate={{ x: 0 }}
            exit={{ x: drawerOffscreenX }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 start-0 z-50 w-72 bg-card border-e border-border/50 flex flex-col py-5 shadow-2xl md:hidden"
          >
            <div className="px-4 mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <QurAppEmblem
                  variant="badge"
                  className="h-8 w-8 shrink-0"
                  aria-hidden="true"
                />
                <span className="font-bold text-lg text-foreground">QurApp</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileSidebarOpen(false)}
                className="text-muted-foreground hover:text-foreground"
                aria-label={t.dashboard.shell.closeMenu}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>

            <nav className="flex-1 px-3 overflow-y-auto" aria-label={t.dashboard.shell.mobileNav}>
              {renderNavSections(true)}
            </nav>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <motion.aside
        initial={{ width: sidebarOpen ? 256 : 76 }}
        animate={{ width: sidebarOpen ? 256 : 76 }}
        className="hidden md:flex bg-card border-e border-border/50 flex-col py-5 transition-all duration-300 shrink-0 h-screen sticky top-0"
      >
        <div className="px-4 mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <QurAppEmblem
              variant="badge"
              className="h-9 w-9 shrink-0"
              aria-hidden="true"
            />
            {sidebarOpen && (
              <span className="font-bold text-lg text-foreground truncate">QurApp</span>
            )}
          </div>
        </div>

        <nav className="flex-1 px-3 overflow-y-auto" aria-label={t.dashboard.shell.primaryNav}>
          {renderNavSections(false)}
        </nav>

        <div className="px-3 pt-3 border-t border-border/40">
          <Button
            variant="ghost"
            size="sm"
            className={`w-full gap-3 text-muted-foreground ${
              sidebarOpen ? "justify-start" : "justify-center px-2"
            }`}
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label={
              sidebarOpen
                ? t.dashboard.shell.collapseSidebar
                : t.dashboard.shell.expandSidebar
            }
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            )}
            {sidebarOpen && <span className="text-sm">{t.dashboard.shell.collapseLabel}</span>}
          </Button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="min-h-16 bg-card/50 backdrop-blur-sm border-b border-border/50 flex items-center justify-between px-3 sm:px-6 py-2 gap-2 sticky top-0 z-30">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden text-foreground hover:bg-muted/50 shrink-0"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label={t.dashboard.shell.openMenu}
            >
              <Menu className="h-6 w-6" aria-hidden="true" />
            </Button>

            <div className="min-w-0">
              <Breadcrumb className="hidden lg:block mb-0.5">
                <BreadcrumbList className="text-[11px]">
                  <BreadcrumbItem>
                    <BreadcrumbLink asChild>
                      <NavLink to={buildLinkWithFilters("/dashboard")}>
                        {t.dashboard.shell.dashboardRoot}
                      </NavLink>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  {activeRoute.id !== "dashboard" && (
                    <>
                      <BreadcrumbSeparator className="rtl:rotate-180" />
                      <BreadcrumbItem>
                        <span className="text-muted-foreground">{activeSectionLabel}</span>
                      </BreadcrumbItem>
                      <BreadcrumbSeparator className="rtl:rotate-180" />
                      <BreadcrumbItem>
                        <BreadcrumbPage>{activeRouteLabel}</BreadcrumbPage>
                      </BreadcrumbItem>
                    </>
                  )}
                </BreadcrumbList>
              </Breadcrumb>
              <h1 className="text-base sm:text-lg font-semibold text-foreground truncate">
                {activeRouteLabel}
              </h1>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:flex items-center justify-between gap-3 w-44 lg:w-60 bg-muted/40 border-border/50 text-muted-foreground hover:text-foreground font-normal"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate text-xs">{t.dashboard.shell.jumpOrSearch}</span>
              </span>
              <kbd className="pointer-events-none hidden md:inline-flex h-5 select-none items-center gap-1 rounded border bg-background px-1.5 font-mono text-[10px] font-medium text-muted-foreground" dir="ltr">
                ⌘K
              </kbd>
            </Button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Select
              value={filters.range}
              onValueChange={(val) => setRange(val as DashboardDateRange)}
            >
              <SelectTrigger
                className="hidden lg:flex h-8 w-[150px] text-xs bg-background"
                aria-label={t.dashboard.shell.dateRangeAria}
              >
                <Calendar className="h-3.5 w-3.5 me-1.5 text-muted-foreground shrink-0" aria-hidden="true" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="24h">{t.dashboard.shell.range24h}</SelectItem>
                <SelectItem value="7d">{t.dashboard.shell.range7d}</SelectItem>
                <SelectItem value="30d">{t.dashboard.shell.range30d}</SelectItem>
                <SelectItem value="90d">{t.dashboard.shell.range90d}</SelectItem>
                <SelectItem value="1y">{t.dashboard.shell.range1y}</SelectItem>
              </SelectContent>
            </Select>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="hidden sm:flex gap-1.5 h-8 text-xs"
                  aria-label={t.dashboard.shell.filtersAria}
                >
                  <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">{t.dashboard.shell.filterButton}</span>
                  {activeFilterCount > 0 && (
                    <Badge variant="secondary" className="h-4 px-1 text-[10px]">
                      {activeFilterCount}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    {t.dashboard.shell.globalFiltersTitle}
                  </span>
                  {activeFilterCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs gap-1"
                      onClick={handleResetFilters}
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      {t.dashboard.shell.resetFilters}
                    </Button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t.dashboard.shell.comparisonPeriod}</Label>
                  <Select
                    value={filters.compare}
                    onValueChange={(v) => setCompare(v as DashboardCompareMode)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="prev_period">{t.dashboard.shell.comparePrevPeriod}</SelectItem>
                      <SelectItem value="prev_year">{t.dashboard.shell.comparePrevYear}</SelectItem>
                      <SelectItem value="none">{t.dashboard.shell.compareNone}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t.dashboard.shell.languageLocale}</Label>
                  <Select
                    value={filters.locale}
                    onValueChange={(v) => setLocale(v as DashboardLocaleFilter)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t.dashboard.shell.allLanguages}</SelectItem>
                      {languages.map((lang) => (
                        <SelectItem key={lang.code} value={lang.code}>
                          {lang.flag} {lang.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t.dashboard.shell.platform}</Label>
                  <Select
                    value={filters.platform}
                    onValueChange={(v) => setPlatform(v as DashboardPlatformFilter)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t.dashboard.shell.allPlatforms}</SelectItem>
                      <SelectItem value="ios">{t.dashboard.shell.ios}</SelectItem>
                      <SelectItem value="android">{t.dashboard.shell.android}</SelectItem>
                      <SelectItem value="web">{t.dashboard.shell.web}</SelectItem>
                      <SelectItem value="desktop">{t.dashboard.shell.desktop}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t.dashboard.shell.environment}</Label>
                  <Select
                    value={filters.env}
                    onValueChange={(v) => setEnv(v as DashboardEnvFilter)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="production">{t.dashboard.shell.production}</SelectItem>
                      <SelectItem value="staging">{t.dashboard.shell.staging}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </PopoverContent>
            </Popover>

            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={handleGlobalRefresh}
              aria-label={t.dashboard.shell.refreshAria}
              title={t.dashboard.shell.refreshAria}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2 sm:px-3 gap-1.5 text-xs"
              onClick={handleGlobalExport}
              disabled={!hasExportHandler}
              title={t.dashboard.shell.exportButton}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.dashboard.shell.exportButton}</span>
            </Button>

            <div className="h-5 w-px bg-border mx-0.5 sm:mx-1" />

            <LanguageSwitcher compact />
            <ThemeToggle />

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative text-muted-foreground hover:text-foreground h-8 w-8"
                  aria-label={t.dashboard.shell.alertsAria}
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {pendingAlertsCount > 0 && (
                    <span className="absolute -top-0.5 -end-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                      {pendingAlertsCount > 99 ? "99+" : pendingAlertsCount}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    {t.dashboard.shell.alertsTitle}
                  </span>
                  {canReadModeration && (
                    <Badge variant="outline" className="text-[10px]">
                      {pendingAlertsCount} {t.dashboard.shell.alertsOpenSuffix}
                    </Badge>
                  )}
                </div>

                {canReadModeration ? (
                  <div className="space-y-2 text-xs">
                    <div className="rounded-lg bg-muted/40 p-2.5 flex items-center justify-between">
                      <span className="text-muted-foreground">{t.dashboard.shell.pendingReports}</span>
                      <span className="font-semibold text-foreground">
                        {reportStatsQuery.data?.stats?.pending ?? 0}
                      </span>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2.5 flex items-center justify-between">
                      <span className="text-muted-foreground">{t.dashboard.shell.velocityAlerts}</span>
                      <span className="font-semibold text-amber-500">
                        {reportStatsQuery.data?.stats?.velocityAlerts ?? 0}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full justify-start gap-2 text-xs"
                      onClick={() => navigate(buildLinkWithFilters("/dashboard/moderation"))}
                    >
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                      {t.dashboard.shell.openModerationQueue}
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {t.dashboard.shell.noAlertsForRole}
                  </p>
                )}

                {canAccessTab(roles, "audit-logs") && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="w-full justify-start gap-2 text-xs"
                    onClick={() => navigate(buildLinkWithFilters("/dashboard/audit-logs"))}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {t.dashboard.shell.inspectAuditTrail}
                  </Button>
                )}
              </PopoverContent>
            </Popover>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 ps-2 pe-2 h-9">
                  <Avatar className="h-7 w-7">
                    <AvatarFallback className="bg-primary/20 text-primary text-xs">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden sm:flex flex-col items-start text-start">
                    <span className="text-xs font-medium text-foreground leading-tight max-w-[130px] truncate" dir="auto">
                      {identityLabel}
                    </span>
                    {primaryRoleMeta && (
                      <span className="text-[10px] text-muted-foreground leading-tight">
                        {primaryRoleMeta.shortLabel}
                      </span>
                    )}
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-2 border-b border-border/50 space-y-1.5">
                  <p className="text-xs font-medium text-foreground truncate" dir="auto">
                    {identityLabel}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {roles.map((r) => {
                      const meta = getRoleMeta(r);
                      return (
                        <Badge
                          key={r}
                          variant="outline"
                          className={`text-[10px] ${meta.badgeClass}`}
                        >
                          {meta.shortLabel}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
                {canAccessTab(roles, "audit-logs") && (
                  <DropdownMenuItem
                    onClick={() => navigate(buildLinkWithFilters("/dashboard/audit-logs"))}
                  >
                    {t.dashboard.shell.auditLogsMenuItem}
                  </DropdownMenuItem>
                )}
                {canAccessTab(roles, "security") && (
                  <DropdownMenuItem
                    onClick={() => navigate(buildLinkWithFilters("/dashboard/security"))}
                  >
                    {t.dashboard.shell.securityMenuItem}
                  </DropdownMenuItem>
                )}
                {canAccessTab(roles, "settings") && (
                  <DropdownMenuItem
                    onClick={() => navigate(buildLinkWithFilters("/dashboard/settings"))}
                  >
                    {t.dashboard.shell.settingsMenuItem}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  className="text-red-500"
                  onClick={() => void logout()}
                >
                  {t.dashboard.shell.logoutMenuItem}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main
          id="dashboard-main-content"
          tabIndex={-1}
          className="flex-1 overflow-auto p-3 sm:p-6 bg-background focus:outline-none"
        >
          <WidgetErrorBoundary
            key={activeRoute.id}
            widgetName={activeRouteLabel}
          >
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </WidgetErrorBoundary>
        </main>
      </div>
    </div>
  );
}
