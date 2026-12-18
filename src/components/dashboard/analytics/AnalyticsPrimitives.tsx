import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Database, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  formatLocaleDateTime,
  formatLocaleNumber,
} from "@/lib/localeFormat";
import type {
  AnalyticsCacheStatus,
  AnalyticsSourceKind,
} from "@/lib/analyticsApi";

export function SourceFreshnessBanner({
  source,
  cacheStatus,
  generatedAt,
  onExport,
  exporting = false,
}: {
  source?: AnalyticsSourceKind;
  cacheStatus?: AnalyticsCacheStatus;
  generatedAt?: string;
  onExport?: () => void;
  exporting?: boolean;
}) {
  const { language } = useLanguage();
  const sourceLabel =
    source === "clickhouse"
      ? "ClickHouse Native"
      : source === "hybrid"
        ? "ClickHouse + PG Hybrid"
        : "PostgreSQL Fallback";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <Database className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
        <Badge variant="outline" className="text-[11px]">
          {sourceLabel}
        </Badge>
        {cacheStatus && (
          <Badge variant="secondary" className="text-[11px] uppercase">
            Cache: {cacheStatus}
          </Badge>
        )}
        {generatedAt && (
          <span className="text-muted-foreground">
            Updated {formatLocaleDateTime(generatedAt, language)}
          </span>
        )}
      </div>
      {onExport && (
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          disabled={exporting}
          onClick={onExport}
        >
          <Download className="h-3.5 w-3.5 me-1.5" aria-hidden="true" />
          {exporting ? "Exporting..." : "Export CSV"}
        </Button>
      )}
    </div>
  );
}

function MiniSparkline({ points }: { points: number[] }) {
  if (!points || points.length < 2) {
    return (
      <div className="h-8 w-20 rounded bg-muted/40" aria-hidden="true" />
    );
  }
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = Math.max(max - min, 1);
  const coords = points
    .slice(-14)
    .map((val, idx, arr) => {
      const x = (idx / Math.max(arr.length - 1, 1)) * 78 + 1;
      const y = 28 - ((val - min) / span) * 24;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox="0 0 80 30"
      className="h-8 w-20 text-primary shrink-0"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
}

export function KpiSparklineCard({
  title,
  valueLabel,
  deltaPct = 0,
  sparkline = [],
  icon: Icon,
  to,
  subtitle,
}: {
  title: string;
  valueLabel: string;
  deltaPct?: number;
  sparkline?: number[];
  icon: LucideIcon;
  to?: string;
  subtitle?: string;
}) {
  const { language } = useLanguage();
  const isPositive = deltaPct > 0;
  const isNegative = deltaPct < 0;

  const content = (
    <Card className="h-full border-border/60 hover:border-primary/40 transition-colors min-w-0">
      <CardContent className="p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground truncate">
              {title}
            </p>
            <p className="text-2xl font-bold tracking-tight text-foreground mt-1 tabular-nums">
              {valueLabel}
            </p>
          </div>
          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-end justify-between gap-2 mt-auto">
          <div className="space-y-0.5 min-w-0">
            <div
              className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${
                isPositive
                  ? "text-emerald-600 dark:text-emerald-400"
                  : isNegative
                    ? "text-destructive"
                    : "text-muted-foreground"
              }`}
            >
              {isPositive && <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
              {isNegative && <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>
                {deltaPct > 0 ? "+" : ""}
                {formatLocaleNumber(deltaPct, language)}%
              </span>
            </div>
            {subtitle && (
              <p className="text-[11px] text-muted-foreground truncate">
                {subtitle}
              </p>
            )}
          </div>
          <MiniSparkline points={sparkline} />
        </div>
      </CardContent>
    </Card>
  );

  if (to) {
    return (
      <Link to={to} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg">
        {content}
      </Link>
    );
  }
  return content;
}

export function AnalyticsEmptyState({
  title = "No telemetry data yet",
  description = "Events will populate automatically once ClickHouse partitions ingest traffic for this filter window.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="rounded-lg border border-dashed border-border p-8 text-center space-y-1">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
        {description}
      </p>
    </div>
  );
}
