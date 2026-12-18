import { useCallback, useEffect, useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { adminGet, adminQueryKeys } from "@/lib/adminApi";
import { useDashboardFilters } from "@/context/DashboardFilterContext";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import { useLanguage } from "@/i18n/LanguageContext";
import { formatLocaleDateTime, isolateBidi } from "@/lib/localeFormat";

interface AuditLogEntry {
  id: string;
  actorId: string;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

interface AuditLogResponse {
  success: boolean;
  items: AuditLogEntry[];
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
  availableActions: string[];
}

function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function getActionBadgeStyle(action: string): string {
  const lower = action.toLowerCase();
  if (lower.includes("delete") || lower.includes("block") || lower.includes("sleep_all")) {
    return "bg-red-500/15 text-red-500 border-red-500/30";
  }
  if (lower.includes("role") || lower.includes("llm") || lower.includes("approve")) {
    return "bg-amber-500/15 text-amber-500 border-amber-500/30";
  }
  if (lower.includes("banner") || lower.includes("room")) {
    return "bg-sky-500/15 text-sky-500 border-sky-500/30";
  }
  return "bg-primary/15 text-primary border-primary/30";
}

export function AuditLogViewer() {
  const { language } = useLanguage();
  const { registerExportHandler } = useDashboardFilters();

  const [searchQuery, setSearchQuery] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [actorFilter, setActorFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filterKey = useMemo(
    () => ({
      q: appliedSearch.trim() || undefined,
      action: actionFilter !== "all" ? actionFilter : undefined,
      actorId: actorFilter.trim() || undefined,
      from: fromDate ? new Date(`${fromDate}T00:00:00.000Z`).toISOString() : undefined,
      to: toDate ? new Date(`${toDate}T23:59:59.999Z`).toISOString() : undefined,
    }),
    [appliedSearch, actionFilter, actorFilter, fromDate, toDate],
  );

  const auditQuery = useInfiniteQuery({
    queryKey: adminQueryKeys.auditLogs(filterKey),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      adminGet<AuditLogResponse>(
        "/api/v1/admin/audit/logs",
        {
          limit: 40,
          cursor: pageParam ?? undefined,
          q: filterKey.q,
          action: filterKey.action,
          actorId: filterKey.actorId,
          from: filterKey.from,
          to: filterKey.to,
        },
        signal,
      ),
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.nextCursor ? lastPage.nextCursor : undefined,
  });

  const items = useMemo(
    () => auditQuery.data?.pages.flatMap((page) => page.items ?? []) ?? [],
    [auditQuery.data],
  );

  const availableActions = useMemo(() => {
    const actions = new Set<string>();
    for (const page of auditQuery.data?.pages ?? []) {
      for (const act of page.availableActions ?? []) {
        actions.add(act);
      }
    }
    return Array.from(actions);
  }, [auditQuery.data]);

  const loading = auditQuery.isLoading;
  const isFetching = auditQuery.isFetching;
  const loadingMore = auditQuery.isFetchingNextPage;
  const hasMore = Boolean(auditQuery.hasNextPage);
  const error = auditQuery.error
    ? auditQuery.error instanceof Error
      ? auditQuery.error.message
      : "Failed to retrieve audit logs."
    : null;

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((curr) => (curr === key ? null : curr)), 1500);
    } catch {
      // Clipboard write unavailable
    }
  };

  const exportCsv = useCallback(() => {
    if (items.length === 0) return;
    const headers = ["id", "createdAt", "actorId", "action", "requestId", "payload"];
    const lines = [
      headers.join(","),
      ...items.map((item) => {
        const meta =
          item.payload && typeof item.payload._meta === "object"
            ? (item.payload._meta as Record<string, unknown>)
            : null;
        return [
          sanitizeCsvCell(item.id),
          sanitizeCsvCell(item.createdAt),
          sanitizeCsvCell(item.actorId),
          sanitizeCsvCell(item.action),
          sanitizeCsvCell(meta?.requestId || ""),
          sanitizeCsvCell(JSON.stringify(item.payload || {})),
        ].join(",");
      }),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `qurapp-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }, [items]);

  useEffect(() => {
    registerExportHandler(items.length > 0 ? exportCsv : null);
    return () => registerExportHandler(null);
  }, [items.length, exportCsv, registerExportHandler]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" />
            Administrative Audit Trail
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Immutable, keyset-paginated log of role mutations, moderation actions, AI config, and room controls.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void auditQuery.refetch()}
            disabled={isFetching}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={exportCsv}
            disabled={items.length === 0}
            className="gap-2"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      <Card className="bg-card border-border/50">
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Filters</CardTitle>
          <CardDescription>
            Filter by action type, actor ID, free-text payload search, or UTC date window.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedSearch(searchQuery);
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            <div className="relative lg:col-span-2">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search action, actor ID, or payload..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="ps-9"
              />
            </div>

            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Actions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                {availableActions.map((act) => (
                  <SelectItem key={act} value={act}>
                    {act}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              placeholder="Actor ID..."
              value={actorFilter}
              onChange={(e) => setActorFilter(e.target.value)}
            />

            <div className="flex items-center gap-2">
              <Input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
              <Input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
          </form>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
            <div>
              <p className="text-sm font-semibold text-foreground">Unable to load audit logs</p>
              <p className="text-xs text-muted-foreground">{error}</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => void auditQuery.refetch()}>
            Retry
          </Button>
        </div>
      )}

      <Card className="bg-card border-border/50 overflow-hidden">
        {loading ? (
          <div className="p-6">
            <PageSkeleton />
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <ShieldCheck className="h-12 w-12 mx-auto mb-3 opacity-40" />
            <p className="text-sm font-medium text-foreground">No matching audit log entries</p>
            <p className="text-xs mt-1">Adjust your search or date filters to inspect earlier events.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {items.map((entry) => {
              const isExpanded = expandedIds.has(entry.id);
              const meta =
                entry.payload && typeof entry.payload._meta === "object"
                  ? (entry.payload._meta as Record<string, unknown>)
                  : null;
              const requestId = meta?.requestId ? String(meta.requestId) : null;

              return (
                <div key={entry.id} className="p-4 hover:bg-muted/20 transition-colors">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleExpand(entry.id)}
                        className="mt-0.5 p-1 rounded hover:bg-muted text-muted-foreground"
                        aria-label={isExpanded ? "Collapse payload" : "Expand payload"}
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge dir="ltr" variant="outline" className={getActionBadgeStyle(entry.action)}>
                            {entry.action}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            Actor:{" "}
                            <code dir="ltr" className="text-foreground font-mono">
                              {isolateBidi(entry.actorId, "ltr")}
                            </code>
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(entry.actorId, `actor-${entry.id}`)}
                            className="text-muted-foreground hover:text-foreground"
                            title="Copy Actor ID"
                            aria-label="Copy Actor ID"
                          >
                            {copiedId === `actor-${entry.id}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>

                        {requestId && (
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span>Request ID:</span>
                            <code dir="ltr" className="font-mono text-foreground/80">
                              {isolateBidi(requestId, "ltr")}
                            </code>
                            <button
                              type="button"
                              onClick={() => void copyText(requestId, `req-${entry.id}`)}
                              className="hover:text-foreground"
                              aria-label="Copy Request ID"
                            >
                              {copiedId === `req-${entry.id}` ? (
                                <Check className="h-3 w-3 text-emerald-500" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatLocaleDateTime(entry.createdAt, language)}
                    </span>
                  </div>

                  {isExpanded && (
                    <pre dir="ltr" className="mt-3 ms-8 p-3 rounded-lg bg-muted/50 border border-border/50 text-xs font-mono text-foreground overflow-x-auto text-start">
                      {JSON.stringify(entry.payload || {}, null, 2)}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {hasMore && (
          <div className="p-4 border-t border-border/50 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Showing {items.length} audit events
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={loadingMore || !hasMore}
              onClick={() => void auditQuery.fetchNextPage()}
            >
              {loadingMore ? "Loading..." : "Load More"}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
