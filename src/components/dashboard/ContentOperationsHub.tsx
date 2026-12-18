import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookMarked,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  Headphones,
  Image,
  Library,
  Megaphone,
  ScrollText,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const WORKSPACES = [
  {
    title: "Home Banners & Campaigns",
    desc: "Schedule seasonal hero banners, localized CTAs, and target cohorts.",
    to: "/dashboard/home-banners",
    icon: Megaphone,
    cadence: "Weekly",
  },
  {
    title: "Qur'an Canonical & Tafsir",
    desc: "Manage canonical translations, embeddings, and Tafsir metadata.",
    to: "/dashboard/quran-canonical",
    icon: BookOpenCheck,
    cadence: "Continuous",
  },
  {
    title: "Quran Assets & Mushaf Review",
    desc: "Review Mushaf page QA queues, calligraphy assets, and audio packs.",
    to: "/dashboard/quran-assets",
    icon: BookMarked,
    cadence: "Daily QA",
  },
  {
    title: "Shamela Knowledge Ingest",
    desc: "Run book scrapers, parse JSON chapters, and publish to R2/RAG.",
    to: "/dashboard/shamela",
    icon: Library,
    cadence: "Batch",
  },
  {
    title: "Hadith Collections Ingest",
    desc: "Import and index authenticated Hadith collections across locales.",
    to: "/dashboard/hadith-ingest",
    icon: ScrollText,
    cadence: "Batch",
  },
  {
    title: "Hisnul Muslim & Duas",
    desc: "Curate Dhikr audio recitations, translations, and user feedback.",
    to: "/dashboard/hisnul-muslim",
    icon: Headphones,
    cadence: "Weekly",
  },
  {
    title: "Islamic Gallery & Media",
    desc: "Curate wallpapers, visual assets, and seasonal editorial artwork.",
    to: "/dashboard/gallery",
    icon: Image,
    cadence: "Weekly",
  },
];

const EDITORIAL_CHECKLIST = [
  "Verify Arabic diacritics (tashkeel) clearance and RTL rendering before publishing.",
  "Confirm all 15 supported locale titles/descriptions have zero truncation.",
  "Run Mushaf QA sign-off for newly uploaded high-resolution page scans.",
  "Validate attribution & sanad metadata for new Shamela / Hadith imports.",
];

export function ContentOperationsHub() {
  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-primary shrink-0" aria-hidden="true" />
          <span>Content Operations Hub</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
          Unified command deck for editorial publishing, Daily Inspiration
          cadence, Reciter &amp; Mushaf quality review, and knowledge ingestion.
        </p>
      </div>

      {/* Publishing Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Daily Inspiration Schedule</CardTitle>
            <CardDescription>Daily Verse, Hadith &amp; Dua rotation</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
              Active Pipeline
            </Badge>
            <Button variant="outline" size="sm" asChild>
              <Link to="/dashboard/notifications">Schedule Push</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Reciter &amp; Mushaf Catalog</CardTitle>
            <CardDescription>CDN-cached audio &amp; Mushaf pages</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <Badge variant="secondary">15-Locale Ready</Badge>
            <Button variant="outline" size="sm" asChild>
              <Link to="/dashboard/quran-assets">Open QA Queue</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Content Gap Discovery</CardTitle>
            <CardDescription>Zero-result search queries by locale</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <Badge variant="outline">Analytics</Badge>
            <Button variant="outline" size="sm" asChild>
              <Link to="/dashboard/analytics/content-ai">Inspect Gaps</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Quick Launch Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {WORKSPACES.map((ws) => {
          const Icon = ws.icon;
          return (
            <Card
              key={ws.to}
              className="flex flex-col hover:border-primary/40 transition-colors"
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                  </div>
                  <Badge variant="outline" className="text-[11px]">
                    {ws.cadence}
                  </Badge>
                </div>
                <CardTitle className="text-base mt-3">{ws.title}</CardTitle>
                <CardDescription className="leading-relaxed">
                  {ws.desc}
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-auto pt-2">
                <Button variant="outline" size="sm" className="w-full" asChild>
                  <Link to={ws.to}>
                    <span>Open Workspace</span>
                    <ArrowUpRight className="h-3.5 w-3.5 ms-1.5" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Publishing Checklist */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Editorial Quality Checklist</CardTitle>
          <CardDescription>
            Required verification before promoting content to global cohorts.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {EDITORIAL_CHECKLIST.map((item) => (
            <div
              key={item}
              className="flex items-start gap-2.5 text-sm text-muted-foreground leading-relaxed"
            >
              <CheckCircle2
                className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>{item}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
