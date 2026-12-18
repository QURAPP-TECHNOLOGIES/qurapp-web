import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { useDashboardFilters } from "@/context/DashboardFilterContext";
import { useLanguage } from "@/i18n/LanguageContext";
import { adminGet, adminPatch, adminQueryKeys } from "@/lib/adminApi";
import { apiGatewayUrl, fetchWithAuth } from "@/lib/api";
import {
  formatLocaleDate,
  formatLocaleNumber,
  isolateBidi,
} from "@/lib/localeFormat";
import {
  DASHBOARD_ROLES,
  getRoleMeta,
  normalizeDashboardRoles,
  type DashboardRole,
} from "@/lib/rbac";

interface UserListSubscription {
  id: string;
  status: string;
  provider?: string | null;
  expiresAt?: string | null;
  plan?: { code: string; name: string } | null;
}

interface AdminUserRow {
  id: string;
  authUserId: string | null;
  username: string | null;
  name: string | null;
  displayName: string | null;
  email: string | null;
  phoneNumber: string | null;
  profilePictureUrl: string | null;
  privacy: string | null;
  onboardingStatus: string | null;
  preferredLanguage: string | null;
  countryCode: string | null;
  isGuest: boolean;
  isScholar: boolean;
  isVerified: boolean;
  isFeatured: boolean;
  featuredRank: number | null;
  featuredCategory: string | null;
  role: string | null;
  userType: string | null;
  followersCount: number;
  followingCount: number;
  majaalisJoined: number;
  khatmahRoomJoined: number;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  subscriptions?: UserListSubscription[];
  scholarVerification?: {
    id: string;
    status: string;
    expeditedByEndorsements: boolean;
  } | null;
}

interface UserListSummary {
  totalUsers: number;
  registeredUsers: number;
  guestUsers: number;
  verifiedScholars: number;
  suspendedUsers: number;
}

interface AdminUserListResponse {
  success: boolean;
  items: AdminUserRow[];
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
  summary: UserListSummary;
}

interface AdminUserDetail extends AdminUserRow {
  bio?: string | null;
  schoolName?: string | null;
  qualifications?: string | null;
  reputation?: {
    score?: number;
    level?: number;
    helpfulCount?: number;
  } | null;
  badges?: Array<{ id: string; badgeType: string; awardedAt?: string }>;
  scholarProfile?: {
    institutionName?: string | null;
    academicDegree?: string | null;
    madhhab?: string | null;
    isFatwaPermitted?: boolean;
  } | null;
  _count?: {
    followers: number;
    following: number;
    blocksSent: number;
    blocksReceived: number;
    mutesSent: number;
    mutesReceived: number;
    endorsementsReceived: number;
    officeHourBookings: number;
  };
}

interface AdminUserDetailResponse {
  success: boolean;
  user: AdminUserDetail;
}

const LANGUAGE_OPTIONS = [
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

function getDisplayName(user: AdminUserRow): string {
  return user.displayName || user.name || user.username || user.email || user.id;
}

function getInitials(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Q";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function statusBadgeClass(privacy: string | null): string {
  if (privacy === "suspended") {
    return "bg-destructive/15 text-destructive border-destructive/30";
  }
  return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
}

export function UserManagement() {
  const { language, dir } = useLanguage();
  const isRtl = dir === "rtl";
  const { roles: viewerRoles } = useAdminAuth();
  const isSuperAdmin = viewerRoles.includes("SUPER_ADMIN");
  const { registerExportHandler } = useDashboardFilters();
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [accountTypeFilter, setAccountTypeFilter] = useState("all");
  const [scholarFilter, setScholarFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [languageFilter, setLanguageFilter] = useState("all");
  const [countryFilter, setCountryFilter] = useState("");
  const [subscriptionFilter, setSubscriptionFilter] = useState("all");
  const [pageSize, setPageSize] = useState(25);
  const [cursorStack, setCursorStack] = useState<Array<string | null>>([null]);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<DashboardRole[]>([]);
  const [statusConfirmTarget, setStatusConfirmTarget] = useState<{
    user: AdminUserDetail;
    nextStatus: "ACTIVE" | "SUSPENDED";
  } | null>(null);
  const [statusReason, setStatusReason] = useState("");
  const [exporting, setExporting] = useState(false);

  const currentCursor = cursorStack[cursorStack.length - 1] ?? null;

  const resetPagination = useCallback(() => {
    setCursorStack([null]);
  }, []);

  const filters = useMemo(
    () => ({
      q: appliedSearch.trim() || undefined,
      role: roleFilter !== "all" ? roleFilter : undefined,
      accountType: accountTypeFilter !== "all" ? accountTypeFilter : undefined,
      isScholar: scholarFilter !== "all" ? scholarFilter : undefined,
      status: statusFilter !== "all" ? statusFilter : undefined,
      preferredLanguage: languageFilter !== "all" ? languageFilter : undefined,
      countryCode: countryFilter.trim().toUpperCase().slice(0, 2) || undefined,
      subscriptionStatus:
        subscriptionFilter !== "all" ? subscriptionFilter : undefined,
      limit: pageSize,
      cursor: currentCursor || undefined,
    }),
    [
      appliedSearch,
      roleFilter,
      accountTypeFilter,
      scholarFilter,
      statusFilter,
      languageFilter,
      countryFilter,
      subscriptionFilter,
      pageSize,
      currentCursor,
    ],
  );

  const usersQuery = useQuery({
    queryKey: adminQueryKeys.users(filters),
    queryFn: ({ signal }) =>
      adminGet<AdminUserListResponse>(
        "/api/v1/users/admin/list",
        filters,
        signal,
      ),
    placeholderData: (prev) => prev,
  });

  const detailQuery = useQuery({
    queryKey: adminQueryKeys.userDetail(selectedUserId || ""),
    enabled: Boolean(selectedUserId),
    queryFn: ({ signal }) =>
      adminGet<AdminUserDetailResponse>(
        `/api/v1/users/admin/${encodeURIComponent(selectedUserId!)}`,
        undefined,
        signal,
      ),
  });

  useEffect(() => {
    const detail = detailQuery.data?.user;
    if (!detail) return;
    setSelectedRoles(normalizeDashboardRoles(detail.role));
  }, [detailQuery.data?.user]);

  const handleExportCsv = useCallback(async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (filters.q) params.set("q", filters.q);
      if (filters.role) params.set("role", filters.role);
      if (filters.accountType) params.set("accountType", filters.accountType);
      if (filters.isScholar) params.set("isScholar", filters.isScholar);
      if (filters.status) params.set("status", filters.status);
      if (filters.preferredLanguage) {
        params.set("preferredLanguage", filters.preferredLanguage);
      }
      if (filters.countryCode) params.set("countryCode", filters.countryCode);
      if (filters.subscriptionStatus) {
        params.set("subscriptionStatus", filters.subscriptionStatus);
      }
      const qs = params.toString();
      const res = await fetchWithAuth(
        `${apiGatewayUrl}/api/v1/users/admin/export${qs ? `?${qs}` : ""}`,
        { method: "GET" },
      );
      if (!res.ok) {
        throw new Error(`Export failed (HTTP ${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "qurapp-users-export.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Audited user CSV export downloaded.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  }, [filters]);

  useEffect(() => {
    registerExportHandler(handleExportCsv);
    return () => registerExportHandler(null);
  }, [handleExportCsv, registerExportHandler]);

  const roleMutation = useMutation({
    mutationFn: (payload: { userId: string; roles: DashboardRole[] }) =>
      adminPatch<{ success: boolean }>("/api/v1/admin/roles/update", payload),
    onSuccess: () => {
      toast.success("Dashboard role assignment updated and audited.");
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      if (selectedUserId) {
        void queryClient.invalidateQueries({
          queryKey: adminQueryKeys.userDetail(selectedUserId),
        });
      }
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to update role assignment.",
      );
    },
  });

  const statusMutation = useMutation({
    mutationFn: (payload: {
      userId: string;
      status: "ACTIVE" | "SUSPENDED";
      reason?: string;
    }) =>
      adminPatch<{ success: boolean }>(
        `/api/v1/users/admin/${encodeURIComponent(payload.userId)}/status`,
        { status: payload.status, reason: payload.reason },
      ),
    onSuccess: (_data, vars) => {
      toast.success(
        vars.status === "SUSPENDED"
          ? "Account suspended and outbox event queued."
          : "Account reactivated.",
      );
      setStatusConfirmTarget(null);
      setStatusReason("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      void queryClient.invalidateQueries({
        queryKey: adminQueryKeys.userDetail(vars.userId),
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to update user status.",
      );
    },
  });

  const columns = useMemo<ColumnDef<AdminUserRow>[]>(
    () => [
      {
        id: "user",
        header: () => <span>User</span>,
        cell: ({ row }) => {
          const u = row.original;
          const label = getDisplayName(u);
          return (
            <div className="flex items-center gap-3 min-w-[200px]">
              <Avatar className="h-9 w-9 shrink-0">
                <AvatarImage src={u.profilePictureUrl || undefined} alt={label} />
                <AvatarFallback className="text-xs font-semibold">
                  {getInitials(label)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-medium text-foreground truncate leading-snug">
                    {label}
                  </span>
                  {u.isVerified && (
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-emerald-500 shrink-0"
                      aria-label="Verified"
                    />
                  )}
                  {u.isFeatured && (
                    <Sparkles
                      className="h-3.5 w-3.5 text-amber-500 shrink-0"
                      aria-label="Featured"
                    />
                  )}
                </div>
                <p className="text-xs text-muted-foreground truncate" dir="ltr">
                  {u.email
                    ? isolateBidi(u.email, "ltr")
                    : u.username
                      ? isolateBidi(`@${u.username}`, "ltr")
                      : isolateBidi(u.id, "ltr")}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        id: "account",
        header: () => <span>Account</span>,
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div className="flex flex-wrap items-center gap-1">
              <Badge variant={u.isGuest ? "outline" : "secondary"}>
                {u.isGuest ? "Guest" : "Registered"}
              </Badge>
              {u.isScholar && (
                <Badge className="bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30">
                  Scholar
                </Badge>
              )}
              {u.role && (
                <Badge variant="outline" className="font-mono text-[11px]">
                  {u.role}
                </Badge>
              )}
            </div>
          );
        },
      },
      {
        id: "locale",
        header: () => <span>Locale</span>,
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div className="text-xs text-muted-foreground space-y-0.5 whitespace-nowrap">
              <div className="font-medium text-foreground uppercase">
                {u.preferredLanguage || "—"}
              </div>
              <div>{u.countryCode || "—"}</div>
            </div>
          );
        },
      },
      {
        id: "subscription",
        header: () => <span>Subscription</span>,
        cell: ({ row }) => {
          const latest = row.original.subscriptions?.[0];
          if (!latest) {
            return <span className="text-xs text-muted-foreground">Free</span>;
          }
          return (
            <div className="text-xs space-y-0.5">
              <Badge variant="outline">{latest.plan?.name || latest.status}</Badge>
              <div className="text-muted-foreground">{latest.status}</div>
            </div>
          );
        },
      },
      {
        id: "status",
        header: () => <span>Status</span>,
        cell: ({ row }) => {
          const isSuspended = row.original.privacy === "suspended";
          return (
            <Badge className={statusBadgeClass(row.original.privacy)}>
              {isSuspended ? "Suspended" : "Active"}
            </Badge>
          );
        },
      },
      {
        id: "joined",
        header: () => <span>Joined</span>,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatLocaleDate(row.original.createdAt, language)}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedUserId(row.original.id);
            }}
          >
            Inspect
          </Button>
        ),
      },
    ],
    [language],
  );

  const items = useMemo(
    () => usersQuery.data?.items ?? [],
    [usersQuery.data?.items],
  );
  const summary = usersQuery.data?.summary;

  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  if (usersQuery.isLoading && !usersQuery.data) {
    return <PageSkeleton />;
  }

  const handleApplySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput);
    resetPagination();
  };

  const handleNextPage = () => {
    if (!usersQuery.data?.hasMore || !usersQuery.data?.nextCursor) return;
    setCursorStack((prev) => [...prev, usersQuery.data!.nextCursor]);
  };

  const handlePrevPage = () => {
    setCursorStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  };

  const toggleRole = (role: DashboardRole, checked: boolean) => {
    setSelectedRoles((prev) => {
      if (checked) {
        return prev.includes(role) ? prev : [...prev, role];
      }
      return prev.filter((r) => r !== role);
    });
  };

  const activeDetail = detailQuery.data?.user ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            User Directory
          </h1>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            Keyset-paginated directory backed directly by{" "}
            <span className="font-mono" dir="ltr">
              user-service
            </span>
            . Inspect profiles, subscriptions, roles, and account status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void usersQuery.refetch()}
            disabled={usersQuery.isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 me-2 ${usersQuery.isFetching ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleExportCsv()}
            disabled={exporting}
          >
            <Download className="h-4 w-4 me-2" aria-hidden="true" />
            {exporting ? "Exporting..." : "Export CSV"}
          </Button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          {
            label: "Total Users",
            value: summary?.totalUsers ?? 0,
            icon: Users,
          },
          {
            label: "Registered",
            value: summary?.registeredUsers ?? 0,
            icon: UserCheck,
          },
          {
            label: "Guest Accounts",
            value: summary?.guestUsers ?? 0,
            icon: Shield,
          },
          {
            label: "Verified Scholars",
            value: summary?.verifiedScholars ?? 0,
            icon: CheckCircle2,
          },
          {
            label: "Suspended",
            value: summary?.suspendedUsers ?? 0,
            icon: Ban,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="min-w-0">
              <CardContent className="p-4 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground truncate">
                    {kpi.label}
                  </p>
                  <p className="text-xl font-bold text-foreground mt-1 tabular-nums">
                    {formatLocaleNumber(kpi.value, language)}
                  </p>
                </div>
                <Icon
                  className="h-5 w-5 text-muted-foreground shrink-0"
                  aria-hidden="true"
                />
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <form
            onSubmit={handleApplySearch}
            className="flex flex-col sm:flex-row gap-2"
          >
            <div className="relative flex-1 min-w-0">
              <Search
                className="h-4 w-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, @username, email, phone, or authUserId..."
                className="ps-9"
                aria-label="Search users"
              />
            </div>
            <Button type="submit" size="default">
              Search
            </Button>
          </form>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <Select
              value={accountTypeFilter}
              onValueChange={(v) => {
                setAccountTypeFilter(v);
                resetPagination();
              }}
            >
              <SelectTrigger aria-label="Account type filter">
                <SelectValue placeholder="Account Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Accounts</SelectItem>
                <SelectItem value="REGISTERED">Registered</SelectItem>
                <SelectItem value="GUEST">Guest</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={scholarFilter}
              onValueChange={(v) => {
                setScholarFilter(v);
                resetPagination();
              }}
            >
              <SelectTrigger aria-label="Scholar filter">
                <SelectValue placeholder="Scholar Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Members</SelectItem>
                <SelectItem value="true">Scholars Only</SelectItem>
                <SelectItem value="false">Non-Scholars</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                resetPagination();
              }}
            >
              <SelectTrigger aria-label="Status filter">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="SUSPENDED">Suspended</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={languageFilter}
              onValueChange={(v) => {
                setLanguageFilter(v);
                resetPagination();
              }}
            >
              <SelectTrigger aria-label="Language filter">
                <SelectValue placeholder="Language" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Languages</SelectItem>
                {LANGUAGE_OPTIONS.map((code) => (
                  <SelectItem key={code} value={code}>
                    {code.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={subscriptionFilter}
              onValueChange={(v) => {
                setSubscriptionFilter(v);
                resetPagination();
              }}
            >
              <SelectTrigger aria-label="Subscription filter">
                <SelectValue placeholder="Subscription" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Billing</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="PAST_DUE">Past Due</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
                <SelectItem value="EXPIRED">Expired</SelectItem>
              </SelectContent>
            </Select>

            <Input
              value={countryFilter}
              maxLength={2}
              onChange={(e) => {
                setCountryFilter(e.target.value.toUpperCase());
                resetPagination();
              }}
              placeholder="Country (e.g. EG)"
              aria-label="Country code filter"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Label htmlFor="user-role-filter" className="text-xs">
                Role:
              </Label>
              <Select
                value={roleFilter}
                onValueChange={(v) => {
                  setRoleFilter(v);
                  resetPagination();
                }}
              >
                <SelectTrigger id="user-role-filter" className="h-8 w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="USER">USER</SelectItem>
                  <SelectItem value="SCHOLAR">SCHOLAR</SelectItem>
                  {DASHBOARD_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput("");
                setAppliedSearch("");
                setRoleFilter("all");
                setAccountTypeFilter("all");
                setScholarFilter("all");
                setStatusFilter("all");
                setLanguageFilter("all");
                setCountryFilter("");
                setSubscriptionFilter("all");
                resetPagination();
              }}
            >
              Reset filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {usersQuery.isError && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {usersQuery.error instanceof Error
                ? usersQuery.error.message
                : "Failed to load user directory."}
            </span>
          </CardContent>
        </Card>
      )}

      {/* Data Table */}
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Accounts</CardTitle>
            <CardDescription>
              Page {formatLocaleNumber(cursorStack.length, language)} ·{" "}
              {formatLocaleNumber(items.length, language)} shown
            </CardDescription>
          </div>
          <Select
            value={String(pageSize)}
            onValueChange={(v) => {
              setPageSize(Number(v));
              resetPagination();
            }}
          >
            <SelectTrigger className="w-24 h-8" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="25">25 / pg</SelectItem>
              <SelectItem value="50">50 / pg</SelectItem>
              <SelectItem value="100">100 / pg</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((hg) => (
                  <TableRow key={hg.id}>
                    {hg.headers.map((header) => (
                      <TableHead key={header.id} className="text-start">
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="text-center py-10 text-sm text-muted-foreground"
                    >
                      No users match the active filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => setSelectedUserId(row.original.id)}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext(),
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between gap-2 p-4 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrevPage}
              disabled={cursorStack.length <= 1 || usersQuery.isFetching}
            >
              {isRtl ? (
                <ChevronRight className="h-4 w-4 me-1" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4 me-1" aria-hidden="true" />
              )}
              Previous
            </Button>
            <span className="text-xs text-muted-foreground">
              Cursor page {formatLocaleNumber(cursorStack.length, language)}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleNextPage}
              disabled={!usersQuery.data?.hasMore || usersQuery.isFetching}
            >
              Next
              {isRtl ? (
                <ChevronLeft className="h-4 w-4 ms-1" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4 ms-1" aria-hidden="true" />
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Slide-Over Detail Drawer */}
      <Sheet
        open={Boolean(selectedUserId)}
        onOpenChange={(open) => {
          if (!open) setSelectedUserId(null);
        }}
      >
        <SheetContent
          side={isRtl ? "left" : "right"}
          className="w-full sm:max-w-lg overflow-y-auto"
        >
          <SheetHeader className="text-start">
            <SheetTitle>User Profile Details</SheetTitle>
            <SheetDescription>
              Inspect account health, social graph metrics, subscriptions, and
              administrative roles.
            </SheetDescription>
          </SheetHeader>

          {detailQuery.isLoading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Loading profile...
            </div>
          ) : detailQuery.isError || !activeDetail ? (
            <div className="py-8 text-sm text-destructive">
              Failed to load user details.
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              <div className="flex items-start gap-3">
                <Avatar className="h-12 w-12 shrink-0">
                  <AvatarImage
                    src={activeDetail.profilePictureUrl || undefined}
                    alt={getDisplayName(activeDetail)}
                  />
                  <AvatarFallback>
                    {getInitials(getDisplayName(activeDetail))}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-foreground truncate">
                      {getDisplayName(activeDetail)}
                    </h3>
                    <Badge className={statusBadgeClass(activeDetail.privacy)}>
                      {activeDetail.privacy === "suspended"
                        ? "Suspended"
                        : "Active"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground" dir="ltr">
                    {activeDetail.email
                      ? isolateBidi(activeDetail.email, "ltr")
                      : "No email"}
                  </p>
                  <p className="text-[11px] font-mono text-muted-foreground" dir="ltr">
                    ID: {isolateBidi(activeDetail.id, "ltr")}
                  </p>
                </div>
              </div>

              {activeDetail.rejectionReason && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive leading-relaxed">
                  <strong>Status Note:</strong> {activeDetail.rejectionReason}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-border p-3">
                  <div className="text-muted-foreground">Account Type</div>
                  <div className="font-semibold mt-0.5">
                    {activeDetail.isGuest ? "Guest" : "Registered"}
                  </div>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <div className="text-muted-foreground">Locale / Country</div>
                  <div className="font-semibold mt-0.5">
                    {(activeDetail.preferredLanguage || "—").toUpperCase()} /{" "}
                    {activeDetail.countryCode || "—"}
                  </div>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <div className="text-muted-foreground">Followers / Following</div>
                  <div className="font-semibold mt-0.5 tabular-nums">
                    {formatLocaleNumber(
                      activeDetail._count?.followers ??
                        activeDetail.followersCount,
                      language,
                    )}{" "}
                    /{" "}
                    {formatLocaleNumber(
                      activeDetail._count?.following ??
                        activeDetail.followingCount,
                      language,
                    )}
                  </div>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <div className="text-muted-foreground">
                    Blocks / Mutes Received
                  </div>
                  <div className="font-semibold mt-0.5 tabular-nums">
                    {formatLocaleNumber(
                      activeDetail._count?.blocksReceived ?? 0,
                      language,
                    )}{" "}
                    /{" "}
                    {formatLocaleNumber(
                      activeDetail._count?.mutesReceived ?? 0,
                      language,
                    )}
                  </div>
                </div>
              </div>

              {activeDetail.badges && activeDetail.badges.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Badges
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {activeDetail.badges.map((b) => (
                      <Badge key={b.id} variant="secondary">
                        {b.badgeType}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {activeDetail.subscriptions &&
                activeDetail.subscriptions.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Subscriptions
                    </h4>
                    <div className="space-y-1.5">
                      {activeDetail.subscriptions.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-lg border border-border p-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium truncate">
                              {sub.plan?.name || sub.plan?.code || "Plan"}
                            </div>
                            <div className="text-muted-foreground">
                              {sub.provider || "—"}
                              {sub.expiresAt
                                ? ` · expires ${formatLocaleDate(sub.expiresAt, language)}`
                                : ""}
                            </div>
                          </div>
                          <Badge variant="outline">{sub.status}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {activeDetail.scholarVerification && (
                <div className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sky-700 dark:text-sky-300">
                      Scholar Verification
                    </span>
                    <Badge variant="outline">
                      {activeDetail.scholarVerification.status}
                    </Badge>
                  </div>
                  <div className="text-muted-foreground">
                    {activeDetail.scholarProfile?.institutionName || "—"} ·{" "}
                    {activeDetail.scholarProfile?.madhhab || "—"}
                  </div>
                </div>
              )}

              <Separator />

              {isSuperAdmin && (
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Dashboard Role Assignment
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {DASHBOARD_ROLES.map((role) => {
                      const meta = getRoleMeta(role);
                      const checked = selectedRoles.includes(role);
                      return (
                        <label
                          key={role}
                          className="flex items-center gap-2 rounded-md border border-border px-2.5 py-2 text-xs cursor-pointer hover:bg-muted/40"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(v) =>
                              toggleRole(role, v === true)
                            }
                          />
                          <span className="truncate">{meta.label}</span>
                        </label>
                      );
                    })}
                  </div>
                  <Button
                    size="sm"
                    disabled={roleMutation.isPending}
                    onClick={() =>
                      roleMutation.mutate({
                        userId: activeDetail.authUserId || activeDetail.id,
                        roles: selectedRoles,
                      })
                    }
                  >
                    {roleMutation.isPending ? "Saving..." : "Save Role Changes"}
                  </Button>
                </div>
              )}

              <Separator />

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Account Status Actions
                </h4>
                <div className="flex flex-wrap gap-2">
                  {activeDetail.privacy === "suspended" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setStatusConfirmTarget({
                          user: activeDetail,
                          nextStatus: "ACTIVE",
                        })
                      }
                    >
                      <UserCheck className="h-4 w-4 me-2" aria-hidden="true" />
                      Reactivate Account
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() =>
                        setStatusConfirmTarget({
                          user: activeDetail,
                          nextStatus: "SUSPENDED",
                        })
                      }
                    >
                      <Ban className="h-4 w-4 me-2" aria-hidden="true" />
                      Suspend Account
                    </Button>
                  )}
                  {activeDetail.isScholar && (
                    <Button variant="outline" size="sm" asChild>
                      <a href="/dashboard/scholars">
                        <ExternalLink
                          className="h-4 w-4 me-2"
                          aria-hidden="true"
                        />
                        Scholar Console
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Suspend / Reactivate Confirmation Dialog */}
      <Dialog
        open={Boolean(statusConfirmTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setStatusConfirmTarget(null);
            setStatusReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader className="text-start">
            <DialogTitle>
              {statusConfirmTarget?.nextStatus === "SUSPENDED"
                ? "Suspend user account?"
                : "Reactivate user account?"}
            </DialogTitle>
            <DialogDescription>
              {statusConfirmTarget
                ? `This will mark ${getDisplayName(statusConfirmTarget.user)} as ${statusConfirmTarget.nextStatus} and emit an audited outbox event.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {statusConfirmTarget?.nextStatus === "SUSPENDED" && (
            <div className="space-y-1.5 py-2">
              <Label htmlFor="suspend-reason-input">Suspension Reason</Label>
              <Textarea
                id="suspend-reason-input"
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Reason recorded in audit log and account status..."
                rows={3}
              />
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={statusMutation.isPending}
              onClick={() => {
                setStatusConfirmTarget(null);
                setStatusReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant={
                statusConfirmTarget?.nextStatus === "SUSPENDED"
                  ? "destructive"
                  : "default"
              }
              disabled={statusMutation.isPending}
              onClick={async () => {
                if (!statusConfirmTarget) return;
                await statusMutation.mutateAsync({
                  userId: statusConfirmTarget.user.id,
                  status: statusConfirmTarget.nextStatus,
                  reason: statusReason.trim() || undefined,
                });
              }}
            >
              {statusMutation.isPending
                ? "Processing..."
                : statusConfirmTarget?.nextStatus === "SUSPENDED"
                  ? "Suspend Account"
                  : "Reactivate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
