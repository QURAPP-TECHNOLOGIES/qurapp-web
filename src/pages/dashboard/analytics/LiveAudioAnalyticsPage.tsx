import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Clock,
  Headphones,
  Radio,
  ShieldCheck,
  Zap,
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
import { useLiveAudioAnalytics } from "@/lib/analyticsApi";
import { formatLocaleDateTime, formatLocaleNumber } from "@/lib/localeFormat";

export function LiveAudioAnalyticsPage() {
  const { language } = useLanguage();
  const query = useLiveAudioAnalytics();

  if (query.isLoading && !query.data) {
    return <PageSkeleton />;
  }

  const data = query.data;
  const qos = data?.qos ?? {
    joinLatencyP50Ms: 0,
    joinLatencyP95Ms: 0,
    reconnectRatePct: 0,
    e2eeAdoptionPct: 0,
    khatmahCompletions: 0,
    sleepingStreamSavingsPct: 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Live Audio, Majlis &amp; Khatmah QoS
          </h1>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            Hourly concurrency windows, cold-start vs. user-hosted rooms,
            LiveKit reconnect/latency QoS, E2EE adoption, and sleeping-stream savings.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild className="shrink-0">
          <Link to="/dashboard/rooms">
            <Radio className="h-4 w-4 me-2" aria-hidden="true" />
            Manage Live Rooms
            <ArrowUpRight className="h-3.5 w-3.5 ms-1" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <SourceFreshnessBanner
        source={data?.source}
        cacheStatus={data?.cacheStatus}
        generatedAt={data?.generatedAt}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiSparklineCard
          title="Join Latency (p50)"
          valueLabel={`${formatLocaleNumber(qos.joinLatencyP50Ms, language)} ms`}
          icon={Clock}
          subtitle={`p95: ${formatLocaleNumber(qos.joinLatencyP95Ms, language)} ms`}
        />
        <KpiSparklineCard
          title="Reconnect Rate"
          valueLabel={`${formatLocaleNumber(qos.reconnectRatePct, language)}%`}
          icon={Headphones}
        />
        <KpiSparklineCard
          title="E2EE Adoption"
          valueLabel={`${formatLocaleNumber(qos.e2eeAdoptionPct, language)}%`}
          icon={ShieldCheck}
        />
        <KpiSparklineCard
          title="Sleeping-Stream Savings"
          valueLabel={`${formatLocaleNumber(qos.sleepingStreamSavingsPct, language)}%`}
          icon={Zap}
        />
      </div>

      {/* Room Status Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Room Status Breakdown</CardTitle>
          <CardDescription>
            Live snapshot across PostgreSQL Room records.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {(data?.roomSummary ?? []).length === 0 ? (
            <AnalyticsEmptyState title="No room summary records available" />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(data?.roomSummary ?? []).map((rs) => (
                <div
                  key={rs.status}
                  className="rounded-lg border border-border p-3 flex items-center justify-between"
                >
                  <div>
                    <Badge variant="outline">{rs.status}</Badge>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatLocaleNumber(rs.total_members, language)} members
                    </p>
                  </div>
                  <span className="text-xl font-bold tabular-nums">
                    {formatLocaleNumber(rs.count, language)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Hourly Concurrency Log */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Hourly Activity &amp; Prayer Windows</CardTitle>
          <CardDescription>
            ClickHouse <code className="font-mono">live_room_hourly_agg</code> stream.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {(data?.hourlyConcurrency ?? []).length === 0 ? (
            <div className="p-6">
              <AnalyticsEmptyState title="No hourly room events ingested yet" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">Hour (UTC)</TableHead>
                    <TableHead className="text-start">Room Type</TableHead>
                    <TableHead className="text-end">Events</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.hourlyConcurrency ?? []).slice(0, 24).map((row, idx) => (
                    <TableRow key={`${row.hour}-${row.room_type}-${idx}`}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatLocaleDateTime(row.hour, language)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{row.room_type || "standard"}</Badge>
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {formatLocaleNumber(Number(row.events || 0), language)}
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
