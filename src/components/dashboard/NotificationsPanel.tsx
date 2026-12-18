import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  CreditCard,
  Database,
  HeartHandshake,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLanguage } from "@/i18n/LanguageContext";
import { adminGet, adminPatch } from "@/lib/adminApi";
import { formatLocaleNumber, formatRelativeTime } from "@/lib/localeFormat";

interface OperationalAlert {
  id: string;
  category: string;
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  sourceService: string | null;
  actionUrl: string | null;
  acknowledged: boolean;
  createdAt: string;
}

interface OperationalAlertsResponse {
  success: boolean;
  items: OperationalAlert[];
  unreadCount: number;
  hasMore: boolean;
  nextCursor: string | null;
}

function categoryIcon(category: string) {
  switch (category) {
    case "moderation":
      return ShieldAlert;
    case "ingestion":
      return Database;
    case "billing":
      return CreditCard;
    case "donation":
      return HeartHandshake;
    default:
      return AlertTriangle;
  }
}

function severityBadge(severity: string): string {
  switch (severity) {
    case "critical":
      return "bg-destructive/15 text-destructive border-destructive/30";
    case "warning":
      return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
    default:
      return "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30";
  }
}

export function NotificationsPanel() {
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const [categoryFilter, setCategoryFilter] = useState("all");

  const alertsQuery = useQuery({
    queryKey: ["admin", "operational-alerts", categoryFilter],
    queryFn: ({ signal }) =>
      adminGet<OperationalAlertsResponse>(
        "/api/v1/notifications/admin/alerts",
        {
          category: categoryFilter !== "all" ? categoryFilter : undefined,
          limit: 20,
        },
        signal,
      ),
    refetchInterval: 30_000,
    retry: 1,
  });

  const ackMutation = useMutation({
    mutationFn: (id: string) =>
      adminPatch(
        `/api/v1/notifications/admin/alerts/${encodeURIComponent(id)}/ack`,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["admin", "operational-alerts"],
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to acknowledge alert.",
      );
    },
  });

  const ackAllMutation = useMutation({
    mutationFn: () => adminPatch("/api/v1/notifications/admin/alerts/ack-all"),
    onSuccess: () => {
      toast.success("All operational alerts acknowledged.");
      void queryClient.invalidateQueries({
        queryKey: ["admin", "operational-alerts"],
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to acknowledge all alerts.",
      );
    },
  });

  const items = alertsQuery.data?.items ?? [];
  const unreadCount = alertsQuery.data?.unreadCount ?? 0;

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-base flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
              <span className="truncate">Operational Alerts</span>
              {unreadCount > 0 && (
                <Badge variant="destructive" className="tabular-nums text-[11px]">
                  {formatLocaleNumber(unreadCount, language)}
                </Badge>
              )}
            </CardTitle>
            <CardDescription className="text-xs mt-1">
              Live feed from{" "}
              <span className="font-mono" dir="ltr">
                notification-service
              </span>
            </CardDescription>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label="Refresh operational alerts"
              onClick={() => void alertsQuery.refetch()}
              disabled={alertsQuery.isFetching}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${alertsQuery.isFetching ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </Button>
            {unreadCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                disabled={ackAllMutation.isPending}
                onClick={() => ackAllMutation.mutate()}
              >
                <CheckCheck className="h-3.5 w-3.5 me-1" aria-hidden="true" />
                Ack All
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1 pt-2">
          {["all", "moderation", "ingestion", "billing", "system"].map((cat) => (
            <Button
              key={cat}
              variant={categoryFilter === cat ? "default" : "outline"}
              size="sm"
              className="h-6 px-2 text-[11px] capitalize"
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </Button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1 pt-0">
        {alertsQuery.isError ? (
          <div className="rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
            Operational alert stream is currently unavailable. Click refresh to
            retry.
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            No operational alerts in this stream.
          </div>
        ) : (
          <ScrollArea className="h-[280px] pe-2">
            <div className="space-y-2">
              {items.map((alert) => {
                const Icon = categoryIcon(alert.category);
                return (
                  <div
                    key={alert.id}
                    className={`rounded-lg border p-3 text-xs transition-colors ${
                      alert.acknowledged
                        ? "border-border bg-background opacity-75"
                        : "border-primary/25 bg-primary/5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <Icon
                          className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-foreground leading-snug">
                              {alert.title}
                            </span>
                            <Badge className={severityBadge(alert.severity)}>
                              {alert.severity}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground leading-relaxed break-words">
                            {alert.message}
                          </p>
                          <div className="text-[11px] text-muted-foreground pt-0.5">
                            {alert.sourceService ? `${alert.sourceService} · ` : ""}
                            {formatRelativeTime(alert.createdAt, language)}
                          </div>
                        </div>
                      </div>
                      {!alert.acknowledged && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 shrink-0"
                          aria-label={`Acknowledge ${alert.title}`}
                          disabled={ackMutation.isPending}
                          onClick={() => ackMutation.mutate(alert.id)}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
