import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Cpu,
  GitFork,
  Search,
  ShieldAlert,
  Sparkles,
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import {
  AnalyticsEmptyState,
  KpiSparklineCard,
  SourceFreshnessBanner,
} from "@/components/dashboard/analytics/AnalyticsPrimitives";
import { useLanguage } from "@/i18n/LanguageContext";
import { useContentAiAnalytics } from "@/lib/analyticsApi";
import {
  formatLocaleCurrency,
  formatLocaleNumber,
} from "@/lib/localeFormat";

const LOCALES = [
  "all",
  "en",
  "ar",
  "ur",
  "fa",
  "fr",
  "id",
  "ms",
  "tr",
  "de",
  "es",
  "ru",
  "bn",
  "hi",
  "zh",
  "ja",
] as const;

export function ContentAndAIAnalyticsPage() {
  const { language } = useLanguage();
  const query = useContentAiAnalytics();
  const [gapLocale, setGapLocale] = useState("all");
  const [gapSearch, setGapSearch] = useState("");

  if (query.isLoading && !query.data) {
    return <PageSkeleton />;
  }

  const data = query.data;
  const qurai = data?.qurai ?? {
    sessions: 0,
    avgLatencyMs: 0,
    p95LatencyMs: 0,
    safetyIntercepts: 0,
    estimatedCostUsd: 0,
    providers: [],
  };

  const filteredGaps = (data?.zeroResultSearchGaps ?? []).filter((g) => {
    if (gapLocale !== "all" && g.locale.toLowerCase() !== gapLocale) return false;
    if (
      gapSearch.trim() &&
      !g.query_norm.toLowerCase().includes(gapSearch.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Content Intelligence &amp; QurAI Economics
          </h1>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            Surface consumption, zero-result search gaps across 15 locales,
            offline bundle sync rate, and QurAI Mentor token cost &amp; safety.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard/qmentor">
              <Sparkles className="h-4 w-4 me-1.5" aria-hidden="true" />
              QurAI Mentor
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard/qurai-router">
              <GitFork className="h-4 w-4 me-1.5" aria-hidden="true" />
              Router Telemetry
              <ArrowUpRight className="h-3.5 w-3.5 ms-1" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      <SourceFreshnessBanner
        source={data?.source}
        cacheStatus={data?.cacheStatus}
        generatedAt={data?.generatedAt}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiSparklineCard
          title="QurAI Sessions"
          valueLabel={formatLocaleNumber(qurai.sessions, language)}
          icon={Sparkles}
        />
        <KpiSparklineCard
          title="Latency (p95)"
          valueLabel={`${formatLocaleNumber(qurai.p95LatencyMs, language)} ms`}
          icon={Cpu}
          subtitle={`avg: ${formatLocaleNumber(qurai.avgLatencyMs, language)} ms`}
        />
        <KpiSparklineCard
          title="Estimated LLM Spend"
          valueLabel={formatLocaleCurrency(
            qurai.estimatedCostUsd,
            "USD",
            language,
          )}
          icon={Cpu}
        />
        <KpiSparklineCard
          title="Safety Intercepts"
          valueLabel={formatLocaleNumber(qurai.safetyIntercepts, language)}
          icon={ShieldAlert}
        />
      </div>

      {/* Zero-Result Search Gaps Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Zero-Result Search Gaps</CardTitle>
          <CardDescription>
            Queries returning 0 matches across Quran, Hadith, and Knowledge
            search — filter by locale to prioritize translations.
          </CardDescription>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <div className="relative flex-1 min-w-0">
              <Search
                className="h-4 w-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <Input
                value={gapSearch}
                onChange={(e) => setGapSearch(e.target.value)}
                placeholder="Filter search term..."
                className="ps-9"
                aria-label="Filter zero-result search terms"
              />
            </div>
            <Select value={gapLocale} onValueChange={setGapLocale}>
              <SelectTrigger className="w-36" aria-label="Filter search gap locale">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LOCALES.map((loc) => (
                  <SelectItem key={loc} value={loc}>
                    {loc === "all" ? "All Locales" : loc.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filteredGaps.length === 0 ? (
            <div className="p-6">
              <AnalyticsEmptyState title="No zero-result search gaps match this filter" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">Normalized Query</TableHead>
                    <TableHead className="text-start">Domain</TableHead>
                    <TableHead className="text-start">Locale</TableHead>
                    <TableHead className="text-end">Searches</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredGaps.map((g, idx) => (
                    <TableRow key={`${g.query_norm}-${g.locale}-${idx}`}>
                      <TableCell className="font-medium">{g.query_norm}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{g.domain || "global"}</Badge>
                      </TableCell>
                      <TableCell className="uppercase font-mono text-xs">
                        {g.locale || "—"}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {formatLocaleNumber(Number(g.searches || 0), language)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top Surfaces */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top Content Surfaces</CardTitle>
        </CardHeader>
        <CardContent>
          {(data?.topSurfaces ?? []).length === 0 ? (
            <AnalyticsEmptyState title="No content surface consumption data yet" />
          ) : (
            <div className="flex flex-wrap gap-2">
              {(data?.topSurfaces ?? []).map((s) => (
                <Badge key={s.surface} variant="secondary" className="gap-2 py-1.5 px-3">
                  <span className="capitalize">{s.surface}</span>
                  <span className="font-bold tabular-nums">
                    {formatLocaleNumber(Number(s.events || 0), language)}
                  </span>
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
