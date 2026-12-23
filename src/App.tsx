import { lazy, Suspense } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { Loader2 } from "lucide-react";
import { Analytics } from "@vercel/analytics/react";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";

// Direct import for immediate initial render
import CompanyHome from "./pages/CompanyHome";
import { ProtectedRoute } from "@/components/ProtectedRoute";

// Lazy-loaded routes for code splitting
const Products = lazy(() => import("./pages/Products"));
const QurAppProduct = lazy(() => import("./pages/QurAppProduct"));
const HisnulMuslim = lazy(() => import("./pages/HisnulMuslim"));
const QurAIProduct = lazy(() => import("./pages/QurAIProduct"));
const About = lazy(() => import("./pages/About"));
const Research = lazy(() => import("./pages/Research"));
const Community = lazy(() => import("./pages/Community"));
const Donate = lazy(() => import("./pages/Donate"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const ForScholars = lazy(() => import("./pages/ForScholars"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const DeleteAccount = lazy(() => import("./pages/DeleteAccount"));
const CommunityGuidelines = lazy(() => import("./pages/CommunityGuidelines"));
const Contact = lazy(() => import("./pages/Contact"));
const Auth = lazy(() => import("./pages/Auth"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const ClipSharePage = lazy(() => import("./pages/ClipSharePage"));
const AppInviteLandingPage = lazy(() => import("./pages/AppInviteLandingPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        const status = (error as { status?: number })?.status;
        if (status && [400, 401, 403, 404, 422].includes(status)) return false;
        return failureCount < 2;
      },
    },
  },
});

// Page loading fallback spinner
const PageLoader = () => (
  <div className="min-h-screen bg-background flex flex-col items-center justify-center text-muted-foreground">
    <Loader2 className="w-8 h-8 animate-spin mb-3 text-primary" />
    <p className="text-xs font-medium">Loading page...</p>
  </div>
);

function HandleProfileRoute() {
  const { handle } = useParams<{ handle?: string }>();
  if (handle && handle.startsWith("@") && handle.length > 1) {
    return <AppInviteLandingPage kind="profile" handleOverride={handle.slice(1)} />;
  }
  return <NotFound />;
}

const App = () => (
  <AppErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <TooltipProvider>
          <Sonner richColors closeButton />
          <Analytics />
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Parent Organization Home */}
                <Route path="/" element={<CompanyHome />} />

                {/* Ecosystem Products Catalog & Pages */}
                <Route path="/products" element={<Products />} />
                <Route path="/products/qurapp" element={<QurAppProduct />} />
                <Route path="/products/hisnul-muslim" element={<HisnulMuslim />} />
                <Route path="/products/qurai" element={<QurAIProduct />} />

                {/* Backward Compatibility Route for Hisnul Muslim */}
                <Route path="/hisnul-muslim" element={<Navigate to="/products/hisnul-muslim" replace />} />

                {/* Organization Pages */}
                <Route path="/about" element={<About />} />
                <Route path="/research" element={<Research />} />
                <Route path="/community" element={<Community />} />
                <Route path="/donate" element={<Donate />} />
                <Route path="/for-scholars" element={<ForScholars />} />

                {/* Blog & News */}
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:slug" element={<BlogPost />} />

                {/* Legal & Contact */}
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/community-guidelines" element={<CommunityGuidelines />} />
                <Route path="/guidelines" element={<Navigate to="/community-guidelines" replace />} />
                <Route path="/delete-account" element={<DeleteAccount />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/clips/:slug" element={<ClipSharePage />} />
                <Route path="/invite/duo/:code" element={<AppInviteLandingPage kind="duo" />} />
                <Route path="/streak/join" element={<AppInviteLandingPage kind="halqa" />} />
                <Route path="/streak/duo" element={<AppInviteLandingPage kind="duo" />} />
                <Route path="/rooms/:roomId" element={<AppInviteLandingPage kind="room" />} />
                <Route path="/room/:roomId" element={<AppInviteLandingPage kind="room" />} />
                <Route path="/room/:roomId/session/:sessionId" element={<AppInviteLandingPage kind="live" />} />
                <Route path="/join/:roomId" element={<AppInviteLandingPage kind="join" />} />
                <Route path="/live/:roomId" element={<AppInviteLandingPage kind="live" />} />
                <Route path="/live-event/:roomId" element={<AppInviteLandingPage kind="live" />} />
                <Route path="/replays/:replayId" element={<AppInviteLandingPage kind="replay" />} />
                <Route path="/u/:username" element={<AppInviteLandingPage kind="profile" />} />
                <Route path="/quran/:surah/:ayah" element={<AppInviteLandingPage kind="quran" />} />
                <Route path="/quran/:surah" element={<AppInviteLandingPage kind="quran" />} />
                <Route path="/hadith/:collection/:bookNumber/:hadithNumber" element={<AppInviteLandingPage kind="hadith" />} />
                <Route path="/hadith/:collection/:hadithNumber" element={<AppInviteLandingPage kind="hadith" />} />
                <Route path="/hadith/:collection" element={<AppInviteLandingPage kind="hadith" />} />
                <Route path="/duas/:groupId/:duaId" element={<AppInviteLandingPage kind="dua" />} />
                <Route path="/duas/:groupId" element={<AppInviteLandingPage kind="dua" />} />
                <Route path="/duas" element={<AppInviteLandingPage kind="dua" />} />
                <Route path="/books/:bookId/:page" element={<AppInviteLandingPage kind="book" />} />
                <Route path="/books/:bookId" element={<AppInviteLandingPage kind="book" />} />
                <Route path="/daily/:date" element={<AppInviteLandingPage kind="daily" />} />
                <Route path="/daily" element={<AppInviteLandingPage kind="daily" />} />
                <Route path="/donate/:campaignId" element={<Donate />} />
                <Route path="/events/:eventId" element={<AppInviteLandingPage kind="event" />} />

                {/* Auth & Admin Control Plane */}
                <Route path="/auth" element={<Auth />} />
                <Route
                  path="/dashboard/*"
                  element={
                    <ProtectedRoute>
                      <Dashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/qurai/router"
                  element={<Navigate to="/dashboard/qurai-router" replace />}
                />
                <Route
                  path="/moderation"
                  element={<Navigate to="/dashboard/moderation" replace />}
                />

                {/* Root @username profile handle route */}
                <Route path="/:handle" element={<HandleProfileRoute />} />

                {/* Catch-all 404 Route */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
      </LanguageProvider>
    </QueryClientProvider>
  </AppErrorBoundary>
);

export default App;
