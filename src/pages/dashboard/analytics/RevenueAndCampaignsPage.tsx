import { Link } from "react-router-dom";
import {
  CreditCard,
  DollarSign,
  HeartHandshake,
  Megaphone,
  TrendingUp,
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
import { useRevenueAnalytics } from "@/lib/analyticsApi";
import {
  formatLocaleCurrency,
  formatLocaleNumber,
} from "@/lib/localeFormat";

export function RevenueAndCampaignsPage() {
  const { language } = useLanguage();
  const query = useRevenueAnalytics();

  if (query.isLoading && !query.data) {
    return <PageSkeleton />;
  }

  const data = query.data;
  const donations = data?.donations ?? { totalAmount: 0, completedCount: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Revenue, Subscriptions, Donations &amp; Banner Lift
          </h1>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            Unified monetization console across StoreKit 2, Google Play, Stripe,
            Paystack/NOWPayments donations, and Home Banner CTR attribution.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard/billing">
              <CreditCard className="h-4 w-4 me-1.5" aria-hidden="true" />
              Billing Ops
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard/donations">
              <HeartHandshake className="h-4 w-4 me-1.5" aria-hidden="true" />
              Donations
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard/home-banners">
              <Megaphone className="h-4 w-4 me-1.5" aria-hidden="true" />
              Banners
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
          title="MRR"
          valueLabel={formatLocaleCurrency(data?.mrrUsd ?? 0, "USD", language)}
          icon={DollarSign}
          subtitle={`ARR: ${formatLocaleCurrency(data?.arrUsd ?? 0, "USD", language)}`}
        />
        <KpiSparklineCard
          title="Completed Donations"
          valueLabel={formatLocaleCurrency(
            donations.totalAmount,
            "USD",
            language,
          )}
          icon={HeartHandshake}
          subtitle={`${formatLocaleNumber(donations.completedCount, language)} gifts`}
        />
        <KpiSparklineCard
          title="Free → Premium Conv."
          valueLabel={`${formatLocaleNumber(data?.conversionRatePct ?? 0, language)}%`}
          icon={TrendingUp}
        />
        <KpiSparklineCard
          title="Grace Recovery Rate"
          valueLabel={`${formatLocaleNumber(data?.graceRecoveryPct ?? 0, language)}%`}
          icon={CreditCard}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Subscriptions by Status</CardTitle>
          </CardHeader>
          <CardContent>
            {(data?.subscriptionsByStatus ?? []).length === 0 ? (
              <AnalyticsEmptyState title="No subscription records yet" />
            ) : (
              <div className="flex flex-wrap gap-2">
                {(data?.subscriptionsByStatus ?? []).map((row) => (
                  <Badge key={row.status} variant="outline" className="gap-2 py-1.5 px-3">
                    <span>{row.status}</span>
                    <span className="font-bold tabular-nums">
                      {formatLocaleNumber(row.count, language)}
                    </span>
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Subscriptions by Payment Rail</CardTitle>
          </CardHeader>
          <CardContent>
            {(data?.subscriptionsByProvider ?? []).length === 0 ? (
              <AnalyticsEmptyState title="No payment rail breakdown yet" />
            ) : (
              <div className="flex flex-wrap gap-2">
                {(data?.subscriptionsByProvider ?? []).map((row) => (
                  <Badge key={row.provider} variant="secondary" className="gap-2 py-1.5 px-3 capitalize">
                    <span>{row.provider}</span>
                    <span className="font-bold tabular-nums">
                      {formatLocaleNumber(row.count, language)}
                    </span>
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Home Banner CTR Attribution</CardTitle>
          <CardDescription>
            Impressions, clicks, and CTR lift across active promotional banners.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {(data?.bannerCtr ?? []).length === 0 ? (
            <div className="p-6">
              <AnalyticsEmptyState title="No banner CTR telemetry ingested yet" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-start">Banner</TableHead>
                    <TableHead className="text-end">Impressions</TableHead>
                    <TableHead className="text-end">Clicks</TableHead>
                    <TableHead className="text-end">CTR</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.bannerCtr ?? []).map((b) => (
                    <TableRow key={b.bannerId}>
                      <TableCell className="font-medium">{b.title}</TableCell>
                      <TableCell className="text-end tabular-nums">
                        {formatLocaleNumber(b.impressions, language)}
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        {formatLocaleNumber(b.clicks, language)}
                      </TableCell>
                      <TableCell className="text-end font-semibold tabular-nums">
                        {b.ctrPct}%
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
