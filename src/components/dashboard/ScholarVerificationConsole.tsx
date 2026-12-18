import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Award,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  RefreshCw,
  Search,
  ShieldX,
  Sparkles,
  Star,
  XCircle,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import { useLanguage } from "@/i18n/LanguageContext";
import { adminGet, adminPost, adminQueryKeys } from "@/lib/adminApi";
import {
  formatLocaleDate,
  formatLocaleNumber,
  isolateBidi,
} from "@/lib/localeFormat";

interface ScholarEndorsementItem {
  id: string;
  sanadAttestation?: string | null;
  isAccreditedEndorser: boolean;
  status: string;
  createdAt: string;
  endorser?: {
    id: string;
    displayName?: string | null;
    username?: string | null;
    isVerified: boolean;
  } | null;
}

interface ScholarOfficeHourItem {
  id: string;
  title: string;
  dayOfWeek: number;
  startTimeLocal: string;
  durationMinutes: number;
  timeZone: string;
  isActive: boolean;
  _count?: { bookings: number };
}

interface ScholarVerificationItem {
  id: string;
  userId: string;
  status: string;
  institutionName?: string | null;
  academicDegree?: string | null;
  madhhab?: string | null;
  specializations?: string[] | null;
  sanadDetails?: string | null;
  ijazahDetails?: unknown;
  documentUrls?: string[] | null;
  expeditedByEndorsements: boolean;
  adminNotes?: string | null;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  user: {
    id: string;
    authUserId?: string | null;
    username?: string | null;
    displayName?: string | null;
    email?: string | null;
    profilePictureUrl?: string | null;
    countryCode?: string | null;
    preferredLanguage?: string | null;
    isScholar: boolean;
    isVerified: boolean;
    isFeatured: boolean;
    featuredRank?: number | null;
    featuredCategory?: string | null;
    featuredUntil?: string | null;
    followersCount: number;
    officeHours?: ScholarOfficeHourItem[];
    endorsementsReceived?: ScholarEndorsementItem[];
  };
}

interface ScholarVerificationResponse {
  success: boolean;
  items: ScholarVerificationItem[];
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
  counts: {
    pending: number;
    underReview: number;
    verified: number;
    rejected: number;
    revoked: number;
    expedited: number;
  };
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function safeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getStatusBadgeClass(status: string): string {
  switch (status.toUpperCase()) {
    case "VERIFIED":
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
    case "PENDING":
      return "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
    case "UNDER_REVIEW":
      return "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30";
    case "REJECTED":
    case "REVOKED":
      return "bg-destructive/15 text-destructive border-destructive/30";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function formatIjazahText(raw: unknown): string {
  if (!raw) return "";
  if (typeof raw === "string") return raw;
  try {
    return JSON.stringify(raw, null, 2);
  } catch {
    return String(raw);
  }
}

export function ScholarVerificationConsole() {
  const { language, dir } = useLanguage();
  const isRtl = dir === "rtl";
  const queryClient = useQueryClient();

  const [statusTab, setStatusTab] = useState("PENDING");
  const [expeditedOnly, setExpeditedOnly] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [cursorStack, setCursorStack] = useState<Array<string | null>>([null]);

  const [reviewTarget, setReviewTarget] = useState<{
    item: ScholarVerificationItem;
    decision: "APPROVED" | "REJECTED" | "REVOKED";
  } | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [isFatwaPermitted, setIsFatwaPermitted] = useState(false);

  const [curateTarget, setCurateTarget] =
    useState<ScholarVerificationItem | null>(null);
  const [curateFeatured, setCurateFeatured] = useState(true);
  const [curateRank, setCurateRank] = useState("10");
  const [curateCategory, setCurateCategory] = useState("Quran & Tafsir");
  const [curateUntil, setCurateUntil] = useState("");

  const currentCursor = cursorStack[cursorStack.length - 1] ?? null;

  const resetPagination = useCallback(() => {
    setCursorStack([null]);
  }, []);

  const filters = useMemo(
    () => ({
      status: statusTab,
      expeditedByEndorsements: expeditedOnly ? "true" : undefined,
      q: appliedSearch.trim() || undefined,
      limit: 20,
      cursor: currentCursor || undefined,
    }),
    [statusTab, expeditedOnly, appliedSearch, currentCursor],
  );

  const queueQuery = useQuery({
    queryKey: adminQueryKeys.scholarVerifications(filters),
    queryFn: ({ signal }) =>
      adminGet<ScholarVerificationResponse>(
        "/api/v1/users/admin/scholar-verifications",
        filters,
        signal,
      ),
    placeholderData: (prev) => prev,
  });

  const reviewMutation = useMutation({
    mutationFn: async (payload: {
      item: ScholarVerificationItem;
      decision: "APPROVED" | "REJECTED" | "REVOKED";
      adminNotes?: string;
      rejectionReason?: string;
      isFatwaPermitted?: boolean;
    }) => {
      const res = await adminPost<{ success: boolean }>(
        "/api/v1/users/scholar-verification/review",
        {
          verificationId: payload.item.id,
          userId: payload.item.userId,
          decision: payload.decision,
          adminNotes: payload.adminNotes,
          rejectionReason: payload.rejectionReason,
          isFatwaPermitted: payload.isFatwaPermitted,
        },
      );
      if (payload.decision === "APPROVED") {
        // Best-effort sync to admin-service approval log
        await adminPost("/api/v1/admin/scholars/approve", {
          scholarId: payload.item.userId,
          reason: payload.adminNotes || "Verified via Scholar Verification Console",
        }).catch(() => undefined);
      }
      return res;
    },
    onSuccess: (_data, vars) => {
      toast.success(`Scholar application marked ${vars.decision}.`);
      setReviewTarget(null);
      setAdminNotes("");
      setRejectionReason("");
      setIsFatwaPermitted(false);
      void queryClient.invalidateQueries({
        queryKey: ["admin", "scholar-verifications"],
      });
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to submit review decision.",
      );
    },
  });

  const curateMutation = useMutation({
    mutationFn: (payload: {
      userId: string;
      isFeatured: boolean;
      featuredRank: number;
      featuredCategory: string;
      featuredUntil?: string;
    }) => adminPost("/api/v1/users/featured/curate", payload),
    onSuccess: () => {
      toast.success("Featured scholar curation updated.");
      setCurateTarget(null);
      void queryClient.invalidateQueries({
        queryKey: ["admin", "scholar-verifications"],
      });
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to curate featured scholar.",
      );
    },
  });

  if (queueQuery.isLoading && !queueQuery.data) {
    return <PageSkeleton />;
  }

  const counts = queueQuery.data?.counts ?? {
    pending: 0,
    underReview: 0,
    verified: 0,
    rejected: 0,
    revoked: 0,
    expedited: 0,
  };
  const items = queueQuery.data?.items ?? [];

  const openCurateDialog = (item: ScholarVerificationItem) => {
    setCurateTarget(item);
    setCurateFeatured(!item.user.isFeatured);
    setCurateRank(String(item.user.featuredRank ?? 10));
    setCurateCategory(item.user.featuredCategory || "Quran & Tafsir");
    setCurateUntil(
      item.user.featuredUntil
        ? new Date(item.user.featuredUntil).toISOString().slice(0, 10)
        : "",
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <GraduationCap className="h-6 w-6 text-primary shrink-0" aria-hidden="true" />
            <span>Scholar Verification &amp; Curation</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            Inspect sanad chains, ijazah documents, peer endorsements, and
            office hours. Approve, reject, revoke, or curate featured scholars.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void queueQuery.refetch()}
          disabled={queueQuery.isFetching}
          className="shrink-0"
        >
          <RefreshCw
            className={`h-4 w-4 me-2 ${queueQuery.isFetching ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>

      {/* Filter Header */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <Tabs
            value={statusTab}
            onValueChange={(v) => {
              setStatusTab(v);
              resetPagination();
            }}
          >
            <TabsList className="flex flex-wrap h-auto gap-1 justify-start">
              {[
                { key: "PENDING", label: "Pending", count: counts.pending },
                {
                  key: "UNDER_REVIEW",
                  label: "Under Review",
                  count: counts.underReview,
                },
                { key: "VERIFIED", label: "Verified", count: counts.verified },
                { key: "REJECTED", label: "Rejected", count: counts.rejected },
                { key: "REVOKED", label: "Revoked", count: counts.revoked },
                {
                  key: "ALL",
                  label: "All",
                  count:
                    counts.pending +
                    counts.underReview +
                    counts.verified +
                    counts.rejected +
                    counts.revoked,
                },
              ].map((tab) => (
                <TabsTrigger key={tab.key} value={tab.key} className="gap-1.5">
                  <span>{tab.label}</span>
                  <Badge variant="secondary" className="text-[11px] tabular-nums">
                    {formatLocaleNumber(tab.count, language)}
                  </Badge>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAppliedSearch(searchInput);
                resetPagination();
              }}
              className="flex flex-1 gap-2 min-w-0"
            >
              <div className="relative flex-1 min-w-0">
                <Search
                  className="h-4 w-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search scholar, institution, madhhab, or degree..."
                  className="ps-9"
                  aria-label="Search scholar verification queue"
                />
              </div>
              <Button type="submit" size="default">
                Search
              </Button>
            </form>

            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer shrink-0">
              <Switch
                checked={expeditedOnly}
                onCheckedChange={(v) => {
                  setExpeditedOnly(v);
                  resetPagination();
                }}
              />
              <span>
                Expedited ({formatLocaleNumber(counts.expedited, language)})
              </span>
            </label>
          </div>
        </CardContent>
      </Card>

      {queueQuery.isError && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {queueQuery.error instanceof Error
                ? queueQuery.error.message
                : "Failed to load scholar verification queue."}
            </span>
          </CardContent>
        </Card>
      )}

      {/* Queue Cards */}
      {items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No scholar verification applications in this queue.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {items.map((item) => {
            const name =
              item.user.displayName ||
              item.user.username ||
              item.user.email ||
              item.userId;
            const totalBookings = (item.user.officeHours ?? []).reduce(
              (acc, slot) => acc + (slot._count?.bookings ?? 0),
              0,
            );
            const docs = Array.isArray(item.documentUrls)
              ? item.documentUrls
              : [];
            const specs = Array.isArray(item.specializations)
              ? item.specializations
              : [];
            const ijazahText = formatIjazahText(item.ijazahDetails);

            return (
              <Card key={item.id} className="flex flex-col min-w-0">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <Avatar className="h-11 w-11 shrink-0">
                        <AvatarImage
                          src={item.user.profilePictureUrl || undefined}
                          alt={name}
                        />
                        <AvatarFallback>
                          {name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CardTitle className="text-base truncate leading-snug">
                            {name}
                          </CardTitle>
                          {item.expeditedByEndorsements && (
                            <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30">
                              <Sparkles className="h-3 w-3 me-1" aria-hidden="true" />
                              Expedited
                            </Badge>
                          )}
                          {item.user.isFeatured && (
                            <Badge className="bg-primary/15 text-primary border-primary/30">
                              <Star className="h-3 w-3 me-1" aria-hidden="true" />
                              Featured #{item.user.featuredRank ?? "—"}
                            </Badge>
                          )}
                        </div>
                        <CardDescription className="truncate mt-0.5" dir="ltr">
                          {item.user.email
                            ? isolateBidi(item.user.email, "ltr")
                            : isolateBidi(item.user.id, "ltr")}
                        </CardDescription>
                      </div>
                    </div>
                    <Badge className={getStatusBadgeClass(item.status)}>
                      {item.status}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-border p-3 bg-muted/20">
                    <div>
                      <span className="text-muted-foreground">Institution: </span>
                      <span className="font-medium text-foreground">
                        {item.institutionName || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Degree: </span>
                      <span className="font-medium text-foreground">
                        {item.academicDegree || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Madhhab: </span>
                      <span className="font-medium text-foreground">
                        {item.madhhab || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Submitted: </span>
                      <span className="font-medium text-foreground">
                        {formatLocaleDate(item.createdAt, language)}
                      </span>
                    </div>
                  </div>

                  {specs.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {specs.map((spec) => (
                        <Badge key={spec} variant="outline">
                          {spec}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {item.sanadDetails && (
                    <div className="space-y-1">
                      <div className="font-semibold text-foreground">
                        Sanad Chain
                      </div>
                      <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">
                        {item.sanadDetails}
                      </p>
                    </div>
                  )}

                  {ijazahText && (
                    <div className="space-y-1">
                      <div className="font-semibold text-foreground">
                        Ijazah Details
                      </div>
                      <pre className="rounded-md border border-border bg-muted/40 p-2 text-[11px] overflow-x-auto max-h-28 whitespace-pre-wrap break-words">
                        {ijazahText}
                      </pre>
                    </div>
                  )}

                  {docs.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {docs.map((docUrl, idx) => {
                        const safe = safeExternalUrl(docUrl);
                        if (!safe) return null;
                        return (
                          <Button
                            key={`${item.id}-doc-${idx}`}
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            asChild
                          >
                            <a
                              href={safe}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <FileCheck2
                                className="h-3.5 w-3.5 me-1.5"
                                aria-hidden="true"
                              />
                              Document {idx + 1}
                              <ExternalLink
                                className="h-3 w-3 ms-1"
                                aria-hidden="true"
                              />
                            </a>
                          </Button>
                        );
                      })}
                    </div>
                  )}

                  {item.user.endorsementsReceived &&
                    item.user.endorsementsReceived.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="font-semibold text-foreground flex items-center gap-1.5">
                          <Award className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                          Peer Endorsements (
                          {formatLocaleNumber(
                            item.user.endorsementsReceived.length,
                            language,
                          )}
                          )
                        </div>
                        <div className="space-y-1">
                          {item.user.endorsementsReceived.slice(0, 3).map((e) => (
                            <div
                              key={e.id}
                              className="rounded-md border border-border px-2.5 py-1.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <span className="font-medium text-foreground">
                                  {e.endorser?.displayName ||
                                    e.endorser?.username ||
                                    "Scholar"}
                                </span>
                                {e.isAccreditedEndorser && (
                                  <Badge
                                    variant="secondary"
                                    className="ms-1.5 text-[10px]"
                                  >
                                    Accredited
                                  </Badge>
                                )}
                                {e.sanadAttestation && (
                                  <p className="text-muted-foreground truncate mt-0.5">
                                    {e.sanadAttestation}
                                  </p>
                                )}
                              </div>
                              <Badge variant="outline">{e.status}</Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {item.user.officeHours && item.user.officeHours.length > 0 && (
                    <div className="rounded-md border border-border px-2.5 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {formatLocaleNumber(
                            item.user.officeHours.length,
                            language,
                          )}{" "}
                          office hour slots (
                          {item.user.officeHours
                            .slice(0, 2)
                            .map((s) => `${DAY_NAMES[s.dayOfWeek] ?? ""} ${s.startTimeLocal}`)
                            .join(", ")}
                          )
                        </span>
                      </div>
                      <Badge variant="secondary" className="tabular-nums">
                        {formatLocaleNumber(totalBookings, language)} bookings
                      </Badge>
                    </div>
                  )}

                  {item.rejectionReason && (
                    <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-destructive">
                      <strong>Reason:</strong> {item.rejectionReason}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
                    {item.status !== "VERIFIED" && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setReviewTarget({ item, decision: "APPROVED" });
                          setAdminNotes(item.adminNotes || "");
                          setRejectionReason("");
                          setIsFatwaPermitted(false);
                        }}
                      >
                        <CheckCircle2 className="h-4 w-4 me-1.5" aria-hidden="true" />
                        Approve
                      </Button>
                    )}
                    {item.status !== "REJECTED" && item.status !== "VERIFIED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setReviewTarget({ item, decision: "REJECTED" });
                          setAdminNotes(item.adminNotes || "");
                          setRejectionReason("");
                        }}
                      >
                        <XCircle className="h-4 w-4 me-1.5" aria-hidden="true" />
                        Reject
                      </Button>
                    )}
                    {item.status === "VERIFIED" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openCurateDialog(item)}
                        >
                          <Star className="h-4 w-4 me-1.5" aria-hidden="true" />
                          Curate Featured
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            setReviewTarget({ item, decision: "REVOKED" });
                            setAdminNotes(item.adminNotes || "");
                            setRejectionReason("");
                          }}
                        >
                          <ShieldX className="h-4 w-4 me-1.5" aria-hidden="true" />
                          Revoke
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Keyset Pagination Footer */}
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setCursorStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
          }
          disabled={cursorStack.length <= 1 || queueQuery.isFetching}
        >
          {isRtl ? (
            <ChevronRight className="h-4 w-4 me-1" aria-hidden="true" />
          ) : (
            <ChevronLeft className="h-4 w-4 me-1" aria-hidden="true" />
          )}
          Previous
        </Button>
        <span className="text-xs text-muted-foreground">
          Page {formatLocaleNumber(cursorStack.length, language)}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (!queueQuery.data?.hasMore || !queueQuery.data?.nextCursor) return;
            setCursorStack((prev) => [...prev, queueQuery.data!.nextCursor]);
          }}
          disabled={!queueQuery.data?.hasMore || queueQuery.isFetching}
        >
          Next
          {isRtl ? (
            <ChevronLeft className="h-4 w-4 ms-1" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4 ms-1" aria-hidden="true" />
          )}
        </Button>
      </div>

      {/* Review Decision Dialog */}
      <Dialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) setReviewTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader className="text-start">
            <DialogTitle>
              {reviewTarget?.decision === "APPROVED"
                ? "Approve Scholar Verification"
                : reviewTarget?.decision === "REVOKED"
                  ? "Revoke Scholar Verification"
                  : "Reject Scholar Verification"}
            </DialogTitle>
            <DialogDescription>
              Decision is audited and updates scholar badges and verification
              status atomically.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {reviewTarget?.decision === "APPROVED" && (
              <label className="flex items-center justify-between rounded-lg border border-border p-3 text-sm cursor-pointer">
                <span>Permit issuing Fatwa responses</span>
                <Switch
                  checked={isFatwaPermitted}
                  onCheckedChange={setIsFatwaPermitted}
                />
              </label>
            )}
            {(reviewTarget?.decision === "REJECTED" ||
              reviewTarget?.decision === "REVOKED") && (
              <div className="space-y-1.5">
                <Label htmlFor="scholar-rejection-reason">Reason</Label>
                <Textarea
                  id="scholar-rejection-reason"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Provide accreditation rationale..."
                  rows={3}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="scholar-admin-notes">Internal Reviewer Notes</Label>
              <Textarea
                id="scholar-admin-notes"
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Optional internal audit notes..."
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={
                reviewTarget?.decision === "APPROVED" ? "default" : "destructive"
              }
              disabled={reviewMutation.isPending}
              onClick={() => {
                if (!reviewTarget) return;
                reviewMutation.mutate({
                  item: reviewTarget.item,
                  decision: reviewTarget.decision,
                  adminNotes: adminNotes.trim() || undefined,
                  rejectionReason: rejectionReason.trim() || undefined,
                  isFatwaPermitted,
                });
              }}
            >
              {reviewMutation.isPending ? "Submitting..." : "Confirm Decision"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Featured Curation Dialog */}
      <Dialog
        open={Boolean(curateTarget)}
        onOpenChange={(open) => {
          if (!open) setCurateTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader className="text-start">
            <DialogTitle>Curate Featured Scholar</DialogTitle>
            <DialogDescription>
              Configure discovery placement rank, category, and optional expiry.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <label className="flex items-center justify-between rounded-lg border border-border p-3 text-sm cursor-pointer">
              <span>Featured in discovery carousel</span>
              <Switch
                checked={curateFeatured}
                onCheckedChange={setCurateFeatured}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="featured-rank">Rank</Label>
                <Input
                  id="featured-rank"
                  type="text"
                  inputMode="numeric"
                  value={curateRank}
                  onChange={(e) =>
                    setCurateRank(e.target.value.replace(/[^0-9]/g, ""))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="featured-until">Expires (optional)</Label>
                <Input
                  id="featured-until"
                  type="date"
                  value={curateUntil}
                  onChange={(e) => setCurateUntil(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="featured-category">Category</Label>
              <Input
                id="featured-category"
                value={curateCategory}
                onChange={(e) => setCurateCategory(e.target.value)}
                placeholder="Quran & Tafsir, Fiqh, Hadith..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCurateTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={curateMutation.isPending}
              onClick={() => {
                if (!curateTarget) return;
                curateMutation.mutate({
                  userId: curateTarget.userId,
                  isFeatured: curateFeatured,
                  featuredRank: parseInt(curateRank || "0", 10) || 0,
                  featuredCategory: curateCategory.trim(),
                  featuredUntil: curateUntil || undefined,
                });
              }}
            >
              {curateMutation.isPending ? "Saving..." : "Save Curation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
