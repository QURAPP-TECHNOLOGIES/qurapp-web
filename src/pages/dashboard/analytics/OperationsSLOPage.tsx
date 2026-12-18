import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Gauge,
  RefreshCw,
  ShieldCheck,
  XCircle,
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
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import {
  AnalyticsEmptyState,
  KpiSparklineCard,
  SourceFreshnessBanner,
} from "@/components/dashboard/analytics/AnalyticsPrimitives";
import { useLanguage } from "@/i18n/LanguageContext";
import { useOperationsAnalytics } from "@/lib/analyticsApi";
import { formatLocaleNumber } from "@/lib/localeFormat";

function sloBadgeClass(status: "HEALTHY" | "WARNING" | "CRITICAL"): string {
  if (status === "HEALTHY") {
    return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
  }
  if (status === "WARNING") {
    return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
  }
  return "bg-destructive/15 text-destructive border-destructive/30";
}

function SloIcon({ status }: { status: "HEALTHY" | "WARNING" | "CRITICAL" }) {
  if (status === "HEALTHY") {
    return <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />;
  }
  if (status === "WARNING") {
    return <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />;
  }
  return <XCircle className="h-4 w-4 text-destructive shrink-0" aria-hidden="true" />;
}

export function OperationsSLOPage() {
  const { language } = useLanguage();
  const query = useOperationsAnalytics();

  if (query.isLoading && !query.data) {
    return <PageSkeleton />;
  }

  const data = query.data;
  const summary = data?.summary ?? {
    totalServices: 0,
    healthy: 0,
    warning: 0,
    critical: 0,
    clickhouseReady: false,
  };
  const slos = data?.slos ?? {
    gatewayP50Ms: 0,
    gatewayP95Ms: 0,
    gatewayP99Ms: 0,
    errorRate5xxPct: 0,
    crashFreeSessionsPct: 99.9,
    layoutOverflowEvents: 0,
  };
  const cache = data?.cache ?? {
    hits: 0,
    staleHits: 0,
    misses: 0,
    hitRatio: 0,
    connected: false,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Platform Operations, SLOs &amp; Service Health
          </h1>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            Real-time microservice readiness probes, ClickHouse &amp; Redis SWR
            cache telemetry, API Gateway SLOs, and client layout-overflow tracking.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
          className="shrink-0"
        >
          <RefreshCw
            className={`h-4 w-4 me-2 ${query.isFetching ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Re-probe
        </Button>
      </div>

      <SourceFreshnessBanner
        source={data?.source}
        cacheStatus={data?.cacheStatus}
        generatedAt={data?.generatedAt}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiSparklineCard
          title="Healthy Services"
          valueLabel={`${formatLocaleNumber(summary.healthy, language)} / ${formatLocaleNumber(summary.totalServices, language)}`}
          icon={ShieldCheck}
          subtitle={`${formatLocaleNumber(summary.warning, language)} warn · ${formatLocaleNumber(summary.critical, language)} crit`}
        />
        <KpiSparklineCard
          title="Redis SWR Hit Ratio"
          valueLabel={`${(cache.hitRatio * 100).toFixed(1)}%`}
          icon={Database}
          subtitle={cache.connected ? "Connected" : "Fallback / Bypass"}
        />
        <KpiSparklineCard
          title="Crash-Free Sessions"
          valueLabel={`${slos.crashFreeSessionsPct.toFixed(2)}%`}
          icon={Activity}
          subtitle={`5xx error: ${slos.errorRate5xxPct}%`}
        />
        <KpiSparklineCard
          title="Flutter Layout Overflows"
          valueLabel={formatLocaleNumber(slos.layoutOverflowEvents, language)}
          icon={Gauge}
          subtitle={`Gateway p95: ${formatLocaleNumber(slos.gatewayP95Ms, language)} ms`}
        />
      </div>

      {/* 20-Service Health Matrix */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Microservice Health Matrix</CardTitle>
          <CardDescription>
            Parallel <code className="font-mono">/health</code> probes (1500ms timeout)
            with ClickHouse readiness:{" "}
            <Badge
              variant={summary.clickhouseReady ? "default" : "destructive"}
              className="ms-1 text-[11px]"
            >
              {summary.clickhouseReady ? "ClickHouse READY" : "ClickHouse DOWN"}
            </Badge>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {(data?.services ?? []).length === 0 ? (
            <AnalyticsEmptyState title="No service health probes returned yet" />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(data?.services ?? []).map((svc) => (
                <div
                  key={svc.service}
                  className="rounded-lg border border-border p-3 space-y-2 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <SloIcon status={svc.status} />
                      <span className="font-mono text-xs font-medium truncate" dir="ltr">
                        {svc.service}
                      </span>
                    </div>
                    <Badge className={sloBadgeClass(svc.status)}>
                      {svc.status}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                    <span>HTTP {svc.httpStatus ?? "—"}</span>
                    <span>{formatLocaleNumber(svc.latencyMs, language)} ms</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
