import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  BellRing,
  BookMarked,
  BookOpenCheck,
  CreditCard,
  DollarSign,
  FileText,
  Flag,
  Flame,
  Gauge,
  GitFork,
  GraduationCap,
  Headphones,
  HeartHandshake,
  Image,
  KeyRound,
  LayoutDashboard,
  Library,
  Mail,
  Megaphone,
  Radio,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";

export type DashboardSectionId =
  | "executive"
  | "analytics"
  | "community"
  | "content"
  | "ai"
  | "growth"
  | "platform";

export interface DashboardRouteDef {
  id: string;
  relativePath: string;
  path: string;
  label: string;
  section: DashboardSectionId;
  sectionLabel: string;
  icon: LucideIcon;
  keywords: string[];
}

export interface DashboardSectionGroup {
  id: DashboardSectionId;
  label: string;
  routes: DashboardRouteDef[];
}

export const DASHBOARD_ROUTES: DashboardRouteDef[] = [
  {
    id: "dashboard",
    relativePath: "",
    path: "/dashboard",
    label: "Executive Overview",
    section: "executive",
    sectionLabel: "Executive",
    icon: LayoutDashboard,
    keywords: ["home", "overview", "summary", "kpi", "north star"],
  },
  {
    id: "analytics",
    relativePath: "analytics",
    path: "/dashboard/analytics",
    label: "Analytics Hub",
    section: "analytics",
    sectionLabel: "Analytics",
    icon: BarChart3,
    keywords: ["analytics", "growth", "retention", "engagement", "cohorts", "funnel"],
  },
  {
    id: "analytics-growth",
    relativePath: "analytics/growth",
    path: "/dashboard/analytics/growth",
    label: "Growth & Premium",
    section: "analytics",
    sectionLabel: "Analytics",
    icon: TrendingUp,
    keywords: ["growth", "premium", "conversion", "funnel", "waitlist", "onboarding", "acquisition"],
  },
  {
    id: "analytics-engagement",
    relativePath: "analytics/engagement",
    path: "/dashboard/analytics/engagement",
    label: "Retention & Habits",
    section: "analytics",
    sectionLabel: "Analytics",
    icon: Flame,
    keywords: ["retention", "cohorts", "streaks", "ikhlas", "fajr", "duo", "fasting"],
  },
  {
    id: "analytics-live-audio",
    relativePath: "analytics/live-audio",
    path: "/dashboard/analytics/live-audio",
    label: "Live Audio QoS",
    section: "analytics",
    sectionLabel: "Analytics",
    icon: Radio,
    keywords: ["audio", "livekit", "qos", "majlis", "khatmah", "e2ee"],
  },
  {
    id: "analytics-recommendations",
    relativePath: "analytics/recommendations",
    path: "/dashboard/analytics/recommendations",
    label: "Reco Experiments",
    section: "analytics",
    sectionLabel: "Analytics",
    icon: Sparkles,
    keywords: ["recommendations", "experiments", "ab", "ltr", "ctr", "sanad"],
  },
  {
    id: "analytics-content-ai",
    relativePath: "analytics/content-ai",
    path: "/dashboard/analytics/content-ai",
    label: "Content & AI Cost",
    section: "analytics",
    sectionLabel: "Analytics",
    icon: FileText,
    keywords: ["content", "search gaps", "qurai", "llm", "tokens", "cost"],
  },
  {
    id: "analytics-revenue-campaigns",
    relativePath: "analytics/revenue-campaigns",
    path: "/dashboard/analytics/revenue-campaigns",
    label: "Revenue & Banners",
    section: "analytics",
    sectionLabel: "Analytics",
    icon: DollarSign,
    keywords: ["revenue", "mrr", "arr", "banners", "ctr", "subscriptions", "donations"],
  },
  {
    id: "analytics-operations",
    relativePath: "analytics/operations",
    path: "/dashboard/analytics/operations",
    label: "Operations & SLOs",
    section: "analytics",
    sectionLabel: "Analytics",
    icon: Gauge,
    keywords: ["operations", "slo", "health", "uptime", "latency", "redis", "clickhouse"],
  },
  {
    id: "qurai-router",
    relativePath: "qurai-router",
    path: "/dashboard/qurai-router",
    label: "QurAI Router",
    section: "analytics",
    sectionLabel: "Analytics",
    icon: GitFork,
    keywords: ["qurai", "router", "telemetry", "canary", "latency", "safety"],
  },
  {
    id: "users",
    relativePath: "users",
    path: "/dashboard/users",
    label: "Users",
    section: "community",
    sectionLabel: "Community & Safety",
    icon: Users,
    keywords: ["users", "accounts", "members", "scholars", "directory"],
  },
  {
    id: "scholars",
    relativePath: "scholars",
    path: "/dashboard/scholars",
    label: "Scholar Verification",
    section: "community",
    sectionLabel: "Community & Safety",
    icon: GraduationCap,
    keywords: ["scholars", "sanad", "ijazah", "endorsements", "office hours", "featured"],
  },
  {
    id: "moderation",
    relativePath: "moderation",
    path: "/dashboard/moderation",
    label: "Moderation",
    section: "community",
    sectionLabel: "Community & Safety",
    icon: ShieldAlert,
    keywords: ["reports", "moderation", "safety", "abuse", "trust"],
  },
  {
    id: "global-rooms",
    relativePath: "rooms",
    path: "/dashboard/rooms",
    label: "Global Rooms",
    section: "community",
    sectionLabel: "Community & Safety",
    icon: Radio,
    keywords: ["rooms", "majlis", "audio", "livekit", "cold start", "reciters"],
  },
  {
    id: "home-banners",
    relativePath: "home-banners",
    path: "/dashboard/home-banners",
    label: "Home Banners",
    section: "content",
    sectionLabel: "Content & Knowledge",
    icon: Megaphone,
    keywords: ["banners", "campaigns", "promo", "home", "cta"],
  },
  {
    id: "content",
    relativePath: "content",
    path: "/dashboard/content",
    label: "Content Hub",
    section: "content",
    sectionLabel: "Content & Knowledge",
    icon: FileText,
    keywords: ["content", "publishing", "daily", "reciters"],
  },
  {
    id: "quran-assets",
    relativePath: "quran-assets",
    path: "/dashboard/quran-assets",
    label: "Quran Assets & Mushaf",
    section: "content",
    sectionLabel: "Content & Knowledge",
    icon: BookMarked,
    keywords: ["mushaf", "assets", "review", "pages", "audio"],
  },
  {
    id: "quran-canonical",
    relativePath: "quran-canonical",
    path: "/dashboard/quran-canonical",
    label: "Qur'an Canonical",
    section: "content",
    sectionLabel: "Content & Knowledge",
    icon: BookOpenCheck,
    keywords: ["quran", "translations", "embeddings", "verses", "tafsir"],
  },
  {
    id: "shamela",
    relativePath: "shamela",
    path: "/dashboard/shamela",
    label: "Shamela Ingest",
    section: "content",
    sectionLabel: "Content & Knowledge",
    icon: Library,
    keywords: ["shamela", "books", "ingestion", "knowledge", "rag"],
  },
  {
    id: "hadith-ingest",
    relativePath: "hadith-ingest",
    path: "/dashboard/hadith-ingest",
    label: "Hadith Ingest",
    section: "content",
    sectionLabel: "Content & Knowledge",
    icon: ScrollText,
    keywords: ["hadith", "sunnah", "ingestion", "indexing"],
  },
  {
    id: "hisnul-muslim",
    relativePath: "hisnul-muslim",
    path: "/dashboard/hisnul-muslim",
    label: "Hisnul Muslim",
    section: "content",
    sectionLabel: "Content & Knowledge",
    icon: Headphones,
    keywords: ["hisnul", "duas", "adhkar", "audio", "feedback"],
  },
  {
    id: "gallery",
    relativePath: "gallery",
    path: "/dashboard/gallery",
    label: "Islamic Gallery",
    section: "content",
    sectionLabel: "Content & Knowledge",
    icon: Image,
    keywords: ["gallery", "images", "photos", "media", "wallpapers"],
  },
  {
    id: "qmentor",
    relativePath: "qmentor",
    path: "/dashboard/qmentor",
    label: "QurAI Mentor",
    section: "ai",
    sectionLabel: "AI & Discovery",
    icon: Sparkles,
    keywords: ["qmentor", "llm", "governance", "features", "prompts"],
  },
  {
    id: "donations",
    relativePath: "donations",
    path: "/dashboard/donations",
    label: "Donations",
    section: "growth",
    sectionLabel: "Growth & Monetization",
    icon: HeartHandshake,
    keywords: ["donations", "paystack", "nowpayments", "crypto", "revenue"],
  },
  {
    id: "billing",
    relativePath: "billing",
    path: "/dashboard/billing",
    label: "Billing & Plans",
    section: "growth",
    sectionLabel: "Growth & Monetization",
    icon: CreditCard,
    keywords: ["billing", "subscriptions", "storekit", "google play", "grace", "entitlements", "webhooks"],
  },
  {
    id: "emails",
    relativePath: "emails",
    path: "/dashboard/emails",
    label: "Emails & Waitlist",
    section: "growth",
    sectionLabel: "Growth & Monetization",
    icon: Mail,
    keywords: ["emails", "contact", "waitlist", "support", "replies"],
  },
  {
    id: "notifications",
    relativePath: "notifications",
    path: "/dashboard/notifications",
    label: "Notifications",
    section: "growth",
    sectionLabel: "Growth & Monetization",
    icon: BellRing,
    keywords: ["notifications", "push", "campaigns", "alerts"],
  },
  {
    id: "audit-logs",
    relativePath: "audit-logs",
    path: "/dashboard/audit-logs",
    label: "Audit Logs",
    section: "platform",
    sectionLabel: "Platform & Security",
    icon: ShieldCheck,
    keywords: ["audit", "logs", "security", "compliance", "history"],
  },
  {
    id: "settings",
    relativePath: "settings",
    path: "/dashboard/settings",
    label: "Settings",
    section: "platform",
    sectionLabel: "Platform & Security",
    icon: Settings,
    keywords: ["settings", "rbac", "roles", "preferences", "flags"],
  },
  {
    id: "settings-flags",
    relativePath: "settings/flags",
    path: "/dashboard/settings/flags",
    label: "Feature Flags",
    section: "platform",
    sectionLabel: "Platform & Security",
    icon: Flag,
    keywords: ["flags", "feature flags", "remote config", "kill switch", "rollout"],
  },
  {
    id: "security",
    relativePath: "security",
    path: "/dashboard/security",
    label: "Security & 2FA",
    section: "platform",
    sectionLabel: "Platform & Security",
    icon: KeyRound,
    keywords: ["security", "2fa", "mfa", "totp", "authenticator", "backup", "trusted", "devices"],
  },
];

const SECTION_ORDER: Array<{ id: DashboardSectionId; label: string }> = [
  { id: "executive", label: "Executive" },
  { id: "analytics", label: "Analytics" },
  { id: "community", label: "Community & Safety" },
  { id: "content", label: "Content & Knowledge" },
  { id: "ai", label: "AI & Discovery" },
  { id: "growth", label: "Growth & Monetization" },
  { id: "platform", label: "Platform & Security" },
];

export const DASHBOARD_SECTIONS: DashboardSectionGroup[] = SECTION_ORDER.map((section) => ({
  id: section.id,
  label: section.label,
  routes: DASHBOARD_ROUTES.filter((r) => r.section === section.id),
}));

export function getRouteByTabId(tabId: string): DashboardRouteDef {
  return (
    DASHBOARD_ROUTES.find((r) => r.id === tabId) || DASHBOARD_ROUTES[0]
  );
}

export function getRouteByPathname(pathname: string): DashboardRouteDef {
  const clean = pathname.replace(/\/+$/, "") || "/dashboard";
  if (clean === "/dashboard") {
    return DASHBOARD_ROUTES[0];
  }
  const exact = DASHBOARD_ROUTES.find((r) => r.path === clean);
  if (exact) return exact;
  const prefix = DASHBOARD_ROUTES.find(
    (r) => r.path !== "/dashboard" && clean.startsWith(`${r.path}/`),
  );
  return prefix || DASHBOARD_ROUTES[0];
}

export function getLegacyTabRedirectPath(tabId: string): string {
  const matched = DASHBOARD_ROUTES.find((r) => r.id === tabId);
  return matched ? matched.path : "/dashboard";
}
