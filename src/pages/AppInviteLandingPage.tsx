import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  Flame,
  Headphones,
  Lock,
  MapPin,
  Radio,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import {
  AppConversionBanner,
  SharePageShell,
} from "@/components/AppConversionBanner";
import { useLanguage } from "@/i18n/LanguageContext";
import { useSEO } from "@/hooks/useSEO";
import {
  ANDROID_PACKAGE_NAME,
  buildAppDeepLink,
  buildCanonicalWebUrl,
  CANONICAL_WEB_ORIGIN,
  LANGUAGE_TO_OG_LOCALE,
} from "@/lib/appLinks";

export type InviteLandingKind =
  | "duo"
  | "halqa"
  | "join"
  | "room"
  | "live"
  | "event"
  | "replay"
  | "profile"
  | "quran";

interface AppInviteLandingPageProps {
  kind: InviteLandingKind;
}

interface LiveStreakInvitePreview {
  token: string;
  inviteType: "halqa" | "duo";
  circleId?: string | null;
  circleName?: string | null;
  circleDescription?: string | null;
  inviterId: string;
  inviterName?: string | null;
  inviterStreak: number;
  memberCount: number;
  expiresAt?: string;
}

interface PublicEntityPreview {
  entityType: "room" | "room_session" | "live_session" | "event";
  id: string;
  joinCode?: string | null;
  roomId?: string | null;
  sessionId?: string | null;
  roomType?: string | null;
  eventType?: string | null;
  title: string;
  roomTitle?: string | null;
  subtitle?: string | null;
  location?: string | null;
  photoUrl?: string | null;
  host?: {
    name?: string | null;
    avatarUrl?: string | null;
  } | null;
  status?: string | null;
  isPrivate?: boolean;
  isLiveNow?: boolean;
  activeLiveRoomId?: string | null;
  liveRoomId?: string | null;
  memberCount?: number | null;
  participantCount?: number | null;
  attendeeCount?: number | null;
  nextSessionAt?: string | null;
  scheduledAt?: string | null;
  startedAt?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  canonicalPath?: string;
  deepLinkPath?: string;
}

interface BootstrappedPreviewWindow extends Window {
  __QURAPP_PREVIEW__?: {
    preview?: PublicEntityPreview | null;
    effectiveKind?: string;
    requestedId?: string;
    requestedSessionId?: string | null;
    notFound?: boolean;
  };
}

function readInitialEntityPreview(
  kind: InviteLandingKind,
  targetId: string,
): { preview: PublicEntityPreview | null; notFound: boolean } {
  if (typeof window === "undefined") return { preview: null, notFound: false };
  const bootstrap = (window as BootstrappedPreviewWindow).__QURAPP_PREVIEW__;
  if (!bootstrap) return { preview: null, notFound: false };

  const reqId = (bootstrap.requestedId || "").toLowerCase();
  const normalizedTarget = targetId.toLowerCase();
  const matchesId =
    !normalizedTarget ||
    reqId === normalizedTarget ||
    bootstrap.preview?.id?.toLowerCase() === normalizedTarget ||
    bootstrap.preview?.joinCode?.toLowerCase() === normalizedTarget;

  if (kind !== "live" && kind !== "room" && kind !== "join" && kind !== "event") {
    return { preview: null, notFound: false };
  }
  if (!matchesId) {
    return { preview: null, notFound: false };
  }

  return {
    preview: bootstrap.preview ?? null,
    notFound: Boolean(bootstrap.notFound && !bootstrap.preview),
  };
}

function formatBadgeForEntity(preview: PublicEntityPreview | null, fallbackBadge: string): string {
  if (!preview) return fallbackBadge;
  if (preview.entityType === "live_session") {
    if (preview.isLiveNow) return "LIVE NOW";
    if (preview.status?.toLowerCase() === "ended") return "SESSION ENDED";
    return "SCHEDULED LIVE";
  }
  if (preview.entityType === "event") {
    return preview.isLiveNow ? "LIVE EVENT" : "QURAPP EVENT";
  }
  const rt = (preview.roomType || "").toUpperCase();
  if (rt === "KHATMAH") return preview.isLiveNow ? "LIVE KHATMAH" : "KHATMAH ROOM";
  if (rt === "MAJLIS") return preview.isLiveNow ? "LIVE MAJLIS" : "MAJLIS ROOM";
  if (rt === "MUSAFFA") return preview.isLiveNow ? "LIVE MUSAFFA" : "MUSAFFA ROOM";
  if (rt === "GENERAL_EVENT") return preview.isLiveNow ? "LIVE SESSION" : "LIVE EVENT ROOM";
  return preview.isLiveNow ? "LIVE ROOM" : fallbackBadge;
}

export default function AppInviteLandingPage({
  kind,
}: AppInviteLandingPageProps) {
  const { t, language } = useLanguage();
  const location = useLocation();
  const params = useParams<{
    code?: string;
    roomId?: string;
    sessionId?: string;
    replayId?: string;
    username?: string;
    surah?: string;
    ayah?: string;
    eventId?: string;
  }>();

  const targetEntityId =
    params.eventId || params.roomId || params.code || "";
  const initialBootstrap = readInitialEntityPreview(kind, targetEntityId);

  const [announcement, setAnnouncement] = useState("");
  const [livePreview, setLivePreview] = useState<LiveStreakInvitePreview | null>(
    null,
  );
  const [entityPreview, setEntityPreview] = useState<PublicEntityPreview | null>(
    initialBootstrap.preview,
  );
  const [inviteExpired, setInviteExpired] = useState(
    initialBootstrap.notFound,
  );
  const [coverFailed, setCoverFailed] = useState(false);

  const searchParams = new URLSearchParams(location.search);
  const queryInviteType = searchParams.get("inviteType");
  const queryToken = searchParams.get("token");
  const resolvedKind: InviteLandingKind =
    kind === "halqa" && queryInviteType === "duo" ? "duo" : kind;

  const apiBase = (
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    "https://api.qurapp.com"
  ).replace(/\/$/, "");

  // Fetch Streak Duo/Halqa previews
  useEffect(() => {
    if (
      (resolvedKind !== "halqa" && resolvedKind !== "duo") ||
      !queryToken ||
      !queryToken.trim()
    ) {
      setLivePreview(null);
      if (resolvedKind === "halqa" || resolvedKind === "duo") {
        setInviteExpired(false);
      }
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);

    fetch(
      `${apiBase}/api/v1/activities/streak/invites/${encodeURIComponent(
        queryToken.trim(),
      )}`,
      { signal: controller.signal },
    )
      .then(async (res) => {
        if (res.status === 410 || res.status === 404) {
          setInviteExpired(res.status === 410);
          return null;
        }
        if (!res.ok) return null;
        return res.json();
      })
      .then((json) => {
        if (json?.invite) {
          setInviteExpired(false);
          setLivePreview(json.invite as LiveStreakInvitePreview);
        }
      })
      .catch(() => {
        // Offline fallback retains generic card copy
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [apiBase, queryToken, resolvedKind]);

  // Fetch public room / live session / event preview when not already injected by SSR
  useEffect(() => {
    const isSocialEntityKind =
      resolvedKind === "join" ||
      resolvedKind === "room" ||
      resolvedKind === "live" ||
      resolvedKind === "event";
    if (!isSocialEntityKind || !targetEntityId) {
      return;
    }

    setCoverFailed(false);

    // If SSR bootstrap already hydrated this exact ID, skip duplicate fetch unless live refresh needed
    const boot = typeof window !== "undefined"
      ? (window as BootstrappedPreviewWindow).__QURAPP_PREVIEW__
      : undefined;
    if (
      boot?.preview &&
      (boot.requestedId?.toLowerCase() === targetEntityId.toLowerCase() ||
        boot.preview.id?.toLowerCase() === targetEntityId.toLowerCase() ||
        boot.preview.joinCode?.toLowerCase() === targetEntityId.toLowerCase())
    ) {
      setEntityPreview(boot.preview);
      setInviteExpired(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);

    const loadEntity = async () => {
      try {
        const encId = encodeURIComponent(targetEntityId);
        let url: string;
        if (resolvedKind === "event") {
          url = `${apiBase}/api/v1/events/public-preview/${encId}`;
        } else if (resolvedKind === "live" && params.sessionId && params.roomId) {
          url = `${apiBase}/api/v1/rooms/${encodeURIComponent(params.roomId)}/sessions/${encodeURIComponent(params.sessionId)}/public-preview`;
        } else if (resolvedKind === "live") {
          url = `${apiBase}/api/v1/events/live-rooms/public-preview/${encId}`;
        } else {
          url = `${apiBase}/api/v1/rooms/public-preview/${encId}`;
        }

        let res = await fetch(url, { signal: controller.signal });
        // Legacy fallback for `/join/5F990D` links shared from live rooms
        if (resolvedKind === "join" && res.status === 404) {
          res = await fetch(
            `${apiBase}/api/v1/events/live-rooms/public-preview/${encId}`,
            { signal: controller.signal },
          );
        }

        if (res.status === 404 || res.status === 410) {
          setInviteExpired(true);
          setEntityPreview(null);
          return;
        }
        if (!res.ok) return;
        const json = (await res.json()) as PublicEntityPreview;
        if (json?.id) {
          setInviteExpired(false);
          setEntityPreview(json);
        }
      } catch {
        // Fallback retains base copy cleanly
      } finally {
        window.clearTimeout(timer);
      }
    };

    loadEntity();

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [apiBase, params.roomId, params.sessionId, resolvedKind, targetEntityId]);

  const isLiveNow = Boolean(entityPreview?.isLiveNow);

  const badgeIcon = (() => {
    if (isLiveNow) {
      return (
        <span
          className="inline-block w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0"
          aria-hidden="true"
        />
      );
    }
    switch (resolvedKind) {
      case "duo":
        return <Flame className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
      case "halqa":
        return <Sparkles className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
      case "join":
      case "room":
        return <Users className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
      case "live":
        return <Radio className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
      case "event":
        return <CalendarClock className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
      case "replay":
        return <Headphones className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
      case "profile":
        return <UserRound className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
      case "quran":
        return <BookOpen className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
    }
  })();

  const baseCopy = (() => {
    switch (resolvedKind) {
      case "duo":
        return {
          badge: t.clipShare.duoInviteBadge,
          title: t.clipShare.duoInviteTitle,
          description: t.clipShare.duoInviteDescription,
          seoType: "website" as const,
        };
      case "halqa":
        return {
          badge: t.clipShare.halqaInviteBadge,
          title: t.clipShare.halqaInviteTitle,
          description: t.clipShare.halqaInviteDescription,
          seoType: "website" as const,
        };
      case "join":
      case "room":
        return {
          badge: "Room Invitation",
          title: t.clipShare.roomInviteTitle,
          description: t.clipShare.roomInviteDescription,
          seoType: "website" as const,
        };
      case "live":
        return {
          badge: t.clipShare.roomInviteBadge,
          title: t.clipShare.roomInviteTitle,
          description: t.clipShare.roomInviteDescription,
          seoType: "website" as const,
        };
      case "event":
        return {
          badge: "QurApp Event",
          title: t.clipShare.roomInviteTitle,
          description: t.clipShare.roomInviteDescription,
          seoType: "website" as const,
        };
      case "replay":
        return {
          badge: t.clipShare.replayInviteBadge,
          title: t.clipShare.replayInviteTitle,
          description: t.clipShare.replayInviteDescription,
          seoType: "music.song" as const,
        };
      case "profile":
        return {
          badge: t.clipShare.profileInviteBadge,
          title: t.clipShare.profileInviteTitle,
          description: t.clipShare.profileInviteDescription,
          seoType: "profile" as const,
        };
      case "quran":
        return {
          badge: t.clipShare.quranInviteBadge,
          title: t.clipShare.quranInviteTitle,
          description: t.clipShare.quranInviteDescription,
          seoType: "article" as const,
        };
    }
  })();

  const copy = {
    badge: entityPreview
      ? formatBadgeForEntity(entityPreview, baseCopy.badge)
      : baseCopy.badge,
    title:
      entityPreview?.title ||
      (livePreview?.inviteType === "halqa" && livePreview.circleName
        ? livePreview.circleName
        : livePreview?.inviteType === "duo" && livePreview.inviterName
          ? `${baseCopy.title} — ${livePreview.inviterName}`
          : baseCopy.title),
    description:
      entityPreview?.subtitle ||
      (entityPreview?.isPrivate
        ? "Private room invitation on QurApp. Open in the QurApp app to request access and join."
        : livePreview?.circleDescription?.trim() || baseCopy.description),
    seoType: baseCopy.seoType,
  };

  const referenceValue = (() => {
    if (entityPreview?.joinCode) return entityPreview.joinCode;
    if (params.code) return params.code;
    if (params.username) return `@${params.username}`;
    if (params.surah) {
      return params.ayah ? `${params.surah}:${params.ayah}` : `${params.surah}`;
    }
    if (params.roomId) {
      return params.sessionId
        ? `${params.roomId} (${params.sessionId})`
        : params.roomId;
    }
    if (params.replayId) return params.replayId;
    if (params.eventId) return params.eventId;
    return searchParams.get("circleId") || searchParams.get("inviterId") || "";
  })();

  const resolvedDeepPath =
    entityPreview?.deepLinkPath || location.pathname;
  const resolvedDeepQuery = entityPreview?.deepLinkPath ? "" : location.search;

  const canonicalUrl = buildCanonicalWebUrl(
    entityPreview?.canonicalPath || location.pathname,
    entityPreview?.canonicalPath ? "" : location.search,
  );
  const appDeepLink = buildAppDeepLink(resolvedDeepPath, resolvedDeepQuery);

  const ogKindParam =
    entityPreview?.entityType === "live_session"
      ? "live"
      : entityPreview?.entityType === "event"
        ? "event"
        : entityPreview?.entityType === "room_session"
          ? "room_session"
          : resolvedKind === "live" || resolvedKind === "event" || resolvedKind === "room"
            ? resolvedKind
            : "join";

  const dynamicOgImage =
    entityPreview || targetEntityId
      ? `${CANONICAL_WEB_ORIGIN}/api/og?kind=${encodeURIComponent(ogKindParam)}&id=${encodeURIComponent(
          entityPreview?.joinCode || entityPreview?.id || targetEntityId,
        )}`
      : undefined;

  const primaryCtaLabel =
    entityPreview?.entityType === "live_session" || resolvedKind === "live" || isLiveNow
      ? "Join Live Session in QurApp"
      : entityPreview?.entityType === "event" || resolvedKind === "event"
        ? "Open Event in QurApp"
        : entityPreview?.entityType === "room" || resolvedKind === "join" || resolvedKind === "room"
          ? "View Room & Join in QurApp"
          : undefined;

  useSEO({
    title: entityPreview
      ? copy.title
      : referenceValue
        ? `${copy.title} (${referenceValue})`
        : copy.title,
    description: copy.description,
    url: canonicalUrl,
    image: dynamicOgImage,
    type: copy.seoType,
    locale: LANGUAGE_TO_OG_LOCALE[language] || "en_US",
    iosAppUrl: appDeepLink,
    androidAppUrl: appDeepLink,
    androidPackage: ANDROID_PACKAGE_NAME,
  });

  const displayDateIso =
    entityPreview?.startTime ||
    entityPreview?.scheduledAt ||
    entityPreview?.nextSessionAt;

  const countValue =
    !entityPreview?.isPrivate
      ? (entityPreview?.entityType === "live_session"
          ? entityPreview?.participantCount
          : entityPreview?.entityType === "event"
            ? entityPreview?.attendeeCount
            : entityPreview?.memberCount)
      : null;

  const countLabel =
    entityPreview?.entityType === "live_session"
      ? isLiveNow
        ? "listening"
        : "joined"
      : entityPreview?.entityType === "event"
        ? "attending"
        : "members";

  const showEntityVisualCard =
    Boolean(entityPreview) ||
    resolvedKind === "join" ||
    resolvedKind === "room" ||
    resolvedKind === "live" ||
    resolvedKind === "event";

  const coverUrl = !coverFailed ? entityPreview?.photoUrl || null : null;
  const hostAvatarUrl = entityPreview?.host?.avatarUrl || null;
  const hostName = entityPreview?.host?.name || null;

  return (
    <SharePageShell statusAnnouncement={announcement}>
      <div className="space-y-4">
        {/* Badge + Privacy Lock */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold leading-relaxed ${
              isLiveNow
                ? "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
                : "bg-primary/10 border-primary/20 text-primary"
            }`}
          >
            {badgeIcon}
            <span>{copy.badge}</span>
          </div>

          {entityPreview?.isPrivate && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-muted text-muted-foreground text-xs font-medium">
              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Private</span>
            </span>
          )}
        </div>

        {/* Cover Photo + Title + Subtitle */}
        <div className={showEntityVisualCard && coverUrl ? "flex items-start gap-3.5" : "space-y-2"}>
          {showEntityVisualCard && coverUrl && (
            <img
              src={coverUrl}
              alt={copy.title}
              onError={() => setCoverFailed(true)}
              className="w-20 h-20 rounded-2xl object-cover border border-primary/25 shrink-0 bg-muted"
            />
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <h1 className="text-xl font-bold leading-snug break-words">
              <bdi>{copy.title}</bdi>
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed break-words">
              <bdi>{copy.description}</bdi>
            </p>
          </div>
        </div>

        {inviteExpired && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.clipShare.notFoundError}</span>
          </div>
        )}

        {/* Live / Room / Event Attribution & Metadata Card */}
        {entityPreview && (
          <div className="rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            {hostName && (
              <span className="inline-flex items-center gap-2 font-medium text-foreground min-w-0">
                {hostAvatarUrl ? (
                  <img
                    src={hostAvatarUrl}
                    alt={hostName}
                    className="w-5 h-5 rounded-full object-cover border border-primary/30 shrink-0"
                  />
                ) : (
                  <UserRound className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">
                  <bdi>{hostName}</bdi>
                </span>
              </span>
            )}

            {typeof countValue === "number" && countValue > 0 && (
              <span className="inline-flex items-center gap-1 text-muted-foreground font-medium">
                <Users className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                <bdi>
                  {countValue} {countLabel}
                </bdi>
              </span>
            )}

            {entityPreview.location && (
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <bdi>{entityPreview.location}</bdi>
              </span>
            )}

            {displayDateIso && (
              <span className="inline-flex items-center gap-1 text-muted-foreground ms-auto">
                <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <bdi>{new Date(displayDateIso).toLocaleDateString(language)}</bdi>
              </span>
            )}
          </div>
        )}

        {/* Streak Duo/Halqa Attribution Card */}
        {livePreview && (
          <div className="rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-3 flex flex-wrap items-center gap-3 text-xs">
            {livePreview.inviterName && (
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <UserRound className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                <bdi>{livePreview.inviterName}</bdi>
              </span>
            )}
            <span className="inline-flex items-center gap-1 font-semibold text-primary">
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <bdi>{livePreview.inviterStreak}d</bdi>
            </span>
            {livePreview.inviteType === "halqa" && (
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <bdi>{livePreview.memberCount}</bdi>
              </span>
            )}
            {livePreview.expiresAt && (
              <span className="inline-flex items-center gap-1 text-muted-foreground ms-auto">
                <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <bdi>{new Date(livePreview.expiresAt).toLocaleDateString(language)}</bdi>
              </span>
            )}
          </div>
        )}

        {referenceValue && (
          <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
            <span className="text-muted-foreground">
              {t.clipShare.inviteCodeLabel}
            </span>
            <span className="font-mono font-semibold text-foreground truncate">
              <bdi>{referenceValue}</bdi>
            </span>
          </div>
        )}
      </div>

      <AppConversionBanner
        deepLinkUrl={appDeepLink}
        canonicalShareUrl={canonicalUrl}
        primaryCtaLabel={primaryCtaLabel}
        onAnnouncement={setAnnouncement}
      />
    </SharePageShell>
  );
}
