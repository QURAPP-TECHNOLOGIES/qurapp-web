import { Link } from "react-router-dom";
import { ArrowUpRight, Flag, FlaskConical, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { useRecommendationAnalytics } from "@/lib/analyticsApi";
import { formatLocaleNumber } from "@/lib/localeFormat";

export function RecommendationAnalyticsPage() {
  const { language } = useLanguage();
  const query = useRecommendationAnalytics();

  if (query.isLoading && !query.data) {
    return <PageSkeleton />;
  }

  const data = query.data;
  const channels = data?.channels ?? [];
  const experiments = data?.experiments ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Recommendation Engine &amp; A/B Experiments
          </h1>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            Candidate retrieval funnel CTR, negative feedback rates, SWR cache
            efficiency, and ExperimentManager variant scorecards.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild className="shrink-0">
          <Link to="/dashboard/settings/flags">
            <Flag className="h-4 w-4 me-2" aria-hidden="true" />
            Experiment Flags
            <ArrowUpRight className="h-3.5 w-3.5 ms-1" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <SourceFreshnessBanner
        source={data?.source}
        cacheStatus={data?.cacheStatus}
        generatedAt={data?.generatedAt}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiSparklineCard
          title="SWR Cache Hit Ratio"
          valueLabel={`${((data?.cacheHitRatio ?? 0) * 100).toFixed(1)}%`}
          icon={Sparkles}
        />
        <KpiSparklineCard
          title="Retrieval Channels"
          valueLabel={formatLocaleNumber(channels.length, language)}
          icon={FlaskConical}
        />
        <KpiSparklineCard
          title="Active Variants"
          valueLabel={formatLocaleNumber(experiments.length, language)}
          icon={FlaskConical}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Channel Funnel Breakdown</CardTitle>
          <CardDescription>
            Impressions → join_from_reco → follow_from_reco vs. dismiss/hide_host.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {channels.length === 0 ? (
            <div className="p-6">
              <AnalyticsEmptyState title="No recommendation funnel events yet" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">Channel</TableHead>
                    <TableHead className="text-end">Impressions</TableHead>
                    <TableHead className="text-end">Joins</TableHead>
                    <TableHead className="text-end">Follows</TableHead>
                    <TableHead className="text-end">Dismisses</TableHead>
                    <TableHead className="text-end">Join CTR</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {channels.map((ch) => (
                    <TableRow key={ch.channel}>
                      <TableCell className="font-mono text-xs">{ch.channel}</TableCell>
                      <TableCell className="text-end tabular-nums">
                        {formatLocaleNumber(ch.impressions, language)}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {formatLocaleNumber(ch.joins, language)}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {formatLocaleNumber(ch.follows, language)}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {formatLocaleNumber(ch.dismisses, language)}
                      </TableCell>
                      <TableCell className="text-end font-semibold tabular-nums">
                        {ch.ctrPct}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">A/B Experiment Scorecard</CardTitle>
          <CardDescription>
            Variant performance with statistical confidence badges.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {experiments.length === 0 ? (
            <div className="p-6">
              <AnalyticsEmptyState title="No experiment variant telemetry recorded yet" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">Variant</TableHead>
                    <TableHead className="text-end">Sample</TableHead>
                    <TableHead className="text-end">Join CTR</TableHead>
                    <TableHead className="text-end">Follow Lift</TableHead>
                    <TableHead className="text-center">Significance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {experiments.map((exp) => (
                    <TableRow key={exp.variant}>
                      <TableCell className="font-mono text-xs font-medium">
                        {exp.variant}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {formatLocaleNumber(exp.impressions, language)}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {exp.joinCtrPct}%
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {exp.followLiftPct}%
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant={
                            exp.pValue !== null && exp.pValue < 0.05
                              ? "default"
                              : "outline"
                          }
                        >
                          {exp.pValue !== null
                            ? `p=${exp.pValue.toFixed(3)}`
                            : "Collecting"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
