import { lazy } from "react";
import { Navigate, Route, Routes, useNavigate, useSearchParams } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/shell/DashboardLayout";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { DashboardFilterProvider } from "@/context/DashboardFilterContext";
import { useLanguage } from "@/i18n/LanguageContext";
import { useSEO } from "@/hooks/useSEO";
import {
  getLegacyTabRedirectPath,
  getRouteByTabId,
} from "@/lib/dashboardRoutes";
import { canAccessTab, getDefaultTabForRoles } from "@/lib/rbac";

const DashboardOverviewPage = lazy(
  () => import("@/pages/dashboard/DashboardOverviewPage"),
);
const GalleryPage = lazy(() => import("@/pages/dashboard/GalleryPage"));
const QuranAssetsPage = lazy(() => import("@/pages/dashboard/QuranAssetsPage"));
const HisnulMuslimPage = lazy(() => import("@/pages/dashboard/HisnulMuslimPage"));

const HomeBannersManagement = lazy(() =>
  import("@/components/dashboard/HomeBannersManagement").then((m) => ({
    default: m.HomeBannersManagement,
  })),
);
const ModerationReports = lazy(() =>
  import("@/components/dashboard/ModerationReports").then((m) => ({
    default: m.ModerationReports,
  })),
);
const QurAIRouterTelemetry = lazy(() =>
  import("@/components/dashboard/QurAIRouterTelemetry").then((m) => ({
    default: m.QurAIRouterTelemetry,
  })),
);
const GlobalRoomsAdmin = lazy(() =>
  import("@/components/dashboard/GlobalRoomsAdmin").then((m) => ({
    default: m.GlobalRoomsAdmin,
  })),
);
const AuditLogViewer = lazy(() =>
  import("@/components/dashboard/AuditLogViewer").then((m) => ({
    default: m.AuditLogViewer,
  })),
);
const UserManagement = lazy(() =>
  import("@/components/dashboard/UserManagement").then((m) => ({
    default: m.UserManagement,
  })),
);
const ScholarVerificationConsole = lazy(() =>
  import("@/components/dashboard/ScholarVerificationConsole").then((m) => ({
    default: m.ScholarVerificationConsole,
  })),
);
const EmailManagement = lazy(() =>
  import("@/components/dashboard/EmailManagement").then((m) => ({
    default: m.EmailManagement,
  })),
);
const NotificationManagement = lazy(() =>
  import("@/components/dashboard/NotificationManagement").then((m) => ({
    default: m.NotificationManagement,
  })),
);
const DonationManagement = lazy(() =>
  import("@/components/dashboard/DonationManagement").then((m) => ({
    default: m.DonationManagement,
  })),
);
const ShamelaIngestion = lazy(() =>
  import("@/components/dashboard/ShamelaIngestion").then((m) => ({
    default: m.ShamelaIngestion,
  })),
);
const AdminSecuritySettings = lazy(() =>
  import("@/components/dashboard/AdminSecuritySettings").then((m) => ({
    default: m.AdminSecuritySettings,
  })),
);
const HadithIngestion = lazy(() =>
  import("@/components/dashboard/HadithIngestion").then((m) => ({
    default: m.HadithIngestion,
  })),
);
const QuranDataManagement = lazy(() =>
  import("@/components/dashboard/QuranDataManagement").then((m) => ({
    default: m.QuranDataManagement,
  })),
);
const QMentorLLMConfig = lazy(() =>
  import("@/components/dashboard/QMentorLLMConfig").then((m) => ({
    default: m.QMentorLLMConfig,
  })),
);
const BillingAndSubscriptionsConsole = lazy(() =>
  import("@/components/dashboard/BillingAndSubscriptionsConsole").then((m) => ({
    default: m.BillingAndSubscriptionsConsole,
  })),
);
const FeatureFlagsConsole = lazy(() =>
  import("@/components/dashboard/FeatureFlagsConsole").then((m) => ({
    default: m.FeatureFlagsConsole,
  })),
);
const ContentOperationsHub = lazy(() =>
  import("@/components/dashboard/ContentOperationsHub").then((m) => ({
    default: m.ContentOperationsHub,
  })),
);
const TeamSettingsConsole = lazy(() =>
  import("@/components/dashboard/TeamSettingsConsole").then((m) => ({
    default: m.TeamSettingsConsole,
  })),
);
const GrowthAnalyticsPage = lazy(() =>
  import("@/pages/dashboard/analytics/GrowthAnalyticsPage").then((m) => ({
    default: m.GrowthAnalyticsPage,
  })),
);
const EngagementRetentionPage = lazy(() =>
  import("@/pages/dashboard/analytics/EngagementRetentionPage").then((m) => ({
    default: m.EngagementRetentionPage,
  })),
);
const LiveAudioAnalyticsPage = lazy(() =>
  import("@/pages/dashboard/analytics/LiveAudioAnalyticsPage").then((m) => ({
    default: m.LiveAudioAnalyticsPage,
  })),
);
const RecommendationAnalyticsPage = lazy(() =>
  import("@/pages/dashboard/analytics/RecommendationAnalyticsPage").then((m) => ({
    default: m.RecommendationAnalyticsPage,
  })),
);
const ContentAndAIAnalyticsPage = lazy(() =>
  import("@/pages/dashboard/analytics/ContentAndAIAnalyticsPage").then((m) => ({
    default: m.ContentAndAIAnalyticsPage,
  })),
);
const RevenueAndCampaignsPage = lazy(() =>
  import("@/pages/dashboard/analytics/RevenueAndCampaignsPage").then((m) => ({
    default: m.RevenueAndCampaignsPage,
  })),
);
const OperationsSLOPage = lazy(() =>
  import("@/pages/dashboard/analytics/OperationsSLOPage").then((m) => ({
    default: m.OperationsSLOPage,
  })),
);

function RoleRouteGuard({
  tabId,
  children,
}: {
  tabId: string;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const { roles } = useAdminAuth();
  const { t } = useLanguage();

  if (!canAccessTab(roles, tabId)) {
    const fallbackRoute = getRouteByTabId(getDefaultTabForRoles(roles));
    return (
      <div className="max-w-lg mx-auto mt-16 rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-destructive/10 flex items-center justify-center">
          <ShieldAlert className="h-7 w-7 text-destructive" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-semibold text-foreground">
          {t.dashboard.shell.insufficientPermissionsTitle}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t.dashboard.shell.insufficientPermissionsDesc}:{" "}
          <span className="font-mono text-foreground" dir="ltr">
            {tabId}
          </span>
          .
        </p>
        <Button onClick={() => navigate(fallbackRoute.path, { replace: true })}>
          {t.dashboard.shell.goToPermittedWorkspace}
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}

function DashboardIndexRoute() {
  const [searchParams] = useSearchParams();
  const legacyTab = searchParams.get("tab");

  if (legacyTab && legacyTab !== "dashboard") {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("tab");
    const qs = nextParams.toString();
    const targetPath = getLegacyTabRedirectPath(legacyTab);
    return <Navigate to={qs ? `${targetPath}?${qs}` : targetPath} replace />;
  }

  return (
    <RoleRouteGuard tabId="dashboard">
      <DashboardOverviewPage />
    </RoleRouteGuard>
  );
}

export default function Dashboard() {
  useSEO({
    title: "Admin Dashboard",
    description:
      "QurApp admin dashboard for managing users, content, and platform analytics.",
    url: "/dashboard",
    noindex: true,
  });

  return (
    <DashboardFilterProvider>
      <Routes>
        <Route element={<DashboardLayout />}>
          <Route index element={<DashboardIndexRoute />} />
          <Route
            path="home-banners"
            element={
              <RoleRouteGuard tabId="home-banners">
                <HomeBannersManagement />
              </RoleRouteGuard>
            }
          />
          <Route
            path="rooms"
            element={
              <RoleRouteGuard tabId="global-rooms">
                <GlobalRoomsAdmin />
              </RoleRouteGuard>
            }
          />
          <Route
            path="qmentor"
            element={
              <RoleRouteGuard tabId="qmentor">
                <QMentorLLMConfig />
              </RoleRouteGuard>
            }
          />
          <Route
            path="qurai-router"
            element={
              <RoleRouteGuard tabId="qurai-router">
                <QurAIRouterTelemetry />
              </RoleRouteGuard>
            }
          />
          <Route
            path="quran-assets"
            element={
              <RoleRouteGuard tabId="quran-assets">
                <QuranAssetsPage />
              </RoleRouteGuard>
            }
          />
          <Route
            path="hisnul-muslim"
            element={
              <RoleRouteGuard tabId="hisnul-muslim">
                <HisnulMuslimPage />
              </RoleRouteGuard>
            }
          />
          <Route
            path="gallery"
            element={
              <RoleRouteGuard tabId="gallery">
                <GalleryPage />
              </RoleRouteGuard>
            }
          />
          <Route
            path="shamela"
            element={
              <RoleRouteGuard tabId="shamela">
                <ShamelaIngestion />
              </RoleRouteGuard>
            }
          />
          <Route
            path="hadith-ingest"
            element={
              <RoleRouteGuard tabId="hadith-ingest">
                <HadithIngestion />
              </RoleRouteGuard>
            }
          />
          <Route
            path="quran-canonical"
            element={
              <RoleRouteGuard tabId="quran-canonical">
                <QuranDataManagement />
              </RoleRouteGuard>
            }
          />
          <Route
            path="moderation"
            element={
              <RoleRouteGuard tabId="moderation">
                <ModerationReports />
              </RoleRouteGuard>
            }
          />
          <Route
            path="users"
            element={
              <RoleRouteGuard tabId="users">
                <UserManagement />
              </RoleRouteGuard>
            }
          />
          <Route
            path="scholars"
            element={
              <RoleRouteGuard tabId="scholars">
                <ScholarVerificationConsole />
              </RoleRouteGuard>
            }
          />
          <Route
            path="emails"
            element={
              <RoleRouteGuard tabId="emails">
                <EmailManagement />
              </RoleRouteGuard>
            }
          />
          <Route
            path="notifications"
            element={
              <RoleRouteGuard tabId="notifications">
                <NotificationManagement />
              </RoleRouteGuard>
            }
          />
          <Route
            path="donations"
            element={
              <RoleRouteGuard tabId="donations">
                <DonationManagement />
              </RoleRouteGuard>
            }
          />
          <Route
            path="billing"
            element={
              <RoleRouteGuard tabId="billing">
                <BillingAndSubscriptionsConsole />
              </RoleRouteGuard>
            }
          />
          <Route
            path="content"
            element={
              <RoleRouteGuard tabId="content">
                <ContentOperationsHub />
              </RoleRouteGuard>
            }
          />
          <Route
            path="analytics"
            element={<Navigate to="/dashboard/analytics/growth" replace />}
          />
          <Route
            path="analytics/growth"
            element={
              <RoleRouteGuard tabId="analytics-growth">
                <GrowthAnalyticsPage />
              </RoleRouteGuard>
            }
          />
          <Route
            path="analytics/engagement"
            element={
              <RoleRouteGuard tabId="analytics-engagement">
                <EngagementRetentionPage />
              </RoleRouteGuard>
            }
          />
          <Route
            path="analytics/live-audio"
            element={
              <RoleRouteGuard tabId="analytics-live-audio">
                <LiveAudioAnalyticsPage />
              </RoleRouteGuard>
            }
          />
          <Route
            path="analytics/recommendations"
            element={
              <RoleRouteGuard tabId="analytics-recommendations">
                <RecommendationAnalyticsPage />
              </RoleRouteGuard>
            }
          />
          <Route
            path="analytics/content-ai"
            element={
              <RoleRouteGuard tabId="analytics-content-ai">
                <ContentAndAIAnalyticsPage />
              </RoleRouteGuard>
            }
          />
          <Route
            path="analytics/revenue-campaigns"
            element={
              <RoleRouteGuard tabId="analytics-revenue-campaigns">
                <RevenueAndCampaignsPage />
              </RoleRouteGuard>
            }
          />
          <Route
            path="analytics/operations"
            element={
              <RoleRouteGuard tabId="analytics-operations">
                <OperationsSLOPage />
              </RoleRouteGuard>
            }
          />
          <Route
            path="audit-logs"
            element={
              <RoleRouteGuard tabId="audit-logs">
                <AuditLogViewer />
              </RoleRouteGuard>
            }
          />
          <Route
            path="security"
            element={
              <RoleRouteGuard tabId="security">
                <AdminSecuritySettings />
              </RoleRouteGuard>
            }
          />
          <Route
            path="settings/flags"
            element={
              <RoleRouteGuard tabId="settings-flags">
                <FeatureFlagsConsole />
              </RoleRouteGuard>
            }
          />
          <Route
            path="settings"
            element={
              <RoleRouteGuard tabId="settings">
                <div className="space-y-8">
                  <AdminSecuritySettings />
                  <TeamSettingsConsole />
                </div>
              </RoleRouteGuard>
            }
          />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </DashboardFilterProvider>
  );
}
