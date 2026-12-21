import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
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
  | "quran"
  | "hadith"
  | "dua"
  | "book"
  | "daily";

interface AppInviteLandingPageProps {
  kind: InviteLandingKind;
  handleOverride?: string;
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
  entityType:
    | "room"
    | "room_session"
    | "live_session"
    | "event"
    | "profile"
    | "quran"
    | "clip"
    | "replay"
    | "streak_halqa"
    | "streak_duo"
    | "hadith"
    | "dua"
    | "book"
    | "daily"
    | "donate";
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
  // Profile fields
  username?: string | null;
  isVerified?: boolean;
  isScholar?: boolean;
  scholarBadge?: string | { type?: string; label?: string; labelAr?: string } | null;
  memorizationLevel?: number | null;
  followersCount?: number | null;
  roomsCount?: number | null;
  // Quran fields
  surahNumber?: number | null;
  ayahNumber?: number | null;
  surahNameArabic?: string | null;
  surahNameEnglish?: string | null;
  revelationPlace?: string | null;
  ayahCount?: number | null;
  arabicText?: string | null;
  translationText?: string | null;
  juzNumber?: number | null;
  pageNumber?: number | null;
  // Replay fields
  durationMs?: number | null;
  chaptersCount?: number | null;
  // Hadith / Dua / Book / Daily fields
  collectionId?: string | null;
  collectionName?: string | null;
  collectionNameArabic?: string | null;
  compiler?: string | null;
  bookNumber?: number | null;
  bookTitle?: string | null;
  hadithNumber?: string | null;
  englishText?: string | null;
  grade?: string | null;
  groupId?: number | null;
  duaId?: number | null;
  groupTitleEn?: string | null;
  groupTitleAr?: string | null;
  counterEn?: string | null;
  transliteration?: string | null;
  author?: string | null;
  category?: string | null;
  totalPages?: number | null;
  chapterTitle?: string | null;
  dateKey?: string | null;
  quote?: string | null;
  source?: string | null;
  mentorInsight?: string | null;
  canonicalPath?: string;
  deepLinkPath?: string;
}

interface BootstrappedPreviewWindow extends Window {
  __QURAPP_PREVIEW__?: {
    preview?: PublicEntityPreview | null;
    effectiveKind?: string;
    requestedId?: string;
    requestedSessionId?: string | null;
    requestedAyah?: string | null;
    requestedBook?: string | null;
    requestedNumber?: string | null;
    requestedDuaId?: string | null;
    requestedPage?: string | null;
    notFound?: boolean;
  };
}

function formatDurationHuman(durationMs?: number | null): string | null {
  if (typeof durationMs !== "number" || !Number.isFinite(durationMs) || durationMs <= 0) {
    return null;
  }
  const totalSec = Math.max(1, Math.round(durationMs / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  }
  return secs > 0 && mins < 10 ? `${mins}m ${secs}s` : `${mins} min`;
}

function readInitialEntityPreview(
  kind: InviteLandingKind,
  targetId: string,
  ayahParam?: string,
): { preview: PublicEntityPreview | null; notFound: boolean } {
  if (typeof window === "undefined") return { preview: null, notFound: false };
  const bootstrap = (window as BootstrappedPreviewWindow).__QURAPP_PREVIEW__;
  if (!bootstrap) return { preview: null, notFound: false };

  const reqId = (bootstrap.requestedId || "").replace(/^@+/, "").toLowerCase();
  const normalizedTarget = targetId.replace(/^@+/, "").toLowerCase();

  const matchesId =
    !normalizedTarget ||
    reqId === normalizedTarget ||
    bootstrap.preview?.id?.toLowerCase() === normalizedTarget ||
    bootstrap.preview?.username?.toLowerCase() === normalizedTarget ||
    bootstrap.preview?.joinCode?.toLowerCase() === normalizedTarget ||
    (kind === "quran" &&
      String(bootstrap.preview?.surahNumber || "") === normalizedTarget &&
      (!ayahParam || String(bootstrap.preview?.ayahNumber || "") === ayahParam));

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
  if (preview.entityType === "profile") {
    if (preview.isScholar) {
      const label =
        typeof preview.scholarBadge === "string"
          ? preview.scholarBadge
          : preview.scholarBadge?.label;
      return label?.trim() || "SCHOLAR PROFILE";
    }
    if (preview.isVerified) return "VERIFIED PROFILE";
    if (preview.isPrivate) return "PRIVATE PROFILE";
    return "QURAPP PROFILE";
  }
  if (preview.entityType === "quran") {
    return preview.ayahNumber
      ? `THE HOLY QURAN • ${preview.surahNumber}:${preview.ayahNumber}`
      : `SURAH ${preview.surahNameEnglish || preview.surahNumber}`;
  }
  if (preview.entityType === "hadith") {
    const col = preview.collectionName || "HADITH COLLECTION";
    return preview.hadithNumber ? `${col.toUpperCase()} • #${preview.hadithNumber}` : col.toUpperCase();
  }
  if (preview.entityType === "dua") {
    return preview.counterEn ? `HISNUL MUSLIM • ${preview.counterEn.toUpperCase()}` : "HISNUL MUSLIM";
  }
  if (preview.entityType === "book") {
    return preview.pageNumber ? `ISLAMIC LIBRARY • P.${preview.pageNumber}` : "ISLAMIC LIBRARY";
  }
  if (preview.entityType === "daily") {
    return "DAILY REFLECTION";
  }
  if (preview.entityType === "replay") {
    return preview.isPrivate ? "PRIVATE REPLAY" : "SESSION REPLAY";
  }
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
  handleOverride,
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
    collection?: string;
    bookNumber?: string;
    hadithNumber?: string;
    groupId?: string;
    duaId?: string;
    bookId?: string;
    page?: string;
    date?: string;
  }>();

  const resolvedUsername = (handleOverride || params.username || "").replace(/^@+/, "");
  const searchParams = new URLSearchParams(location.search);
  const queryInviteType = searchParams.get("inviteType");
  const queryToken = searchParams.get("token");
  const queryCircleId = searchParams.get("circleId");
  const queryInviterId = searchParams.get("inviterId");
  const resolvedKind: InviteLandingKind =
    kind === "halqa" && queryInviteType === "duo" ? "duo" : kind;

  const targetEntityId = (() => {
    if (resolvedKind === "profile") return resolvedUsername;
    if (resolvedKind === "quran") return params.surah || "";
    if (resolvedKind === "hadith") return params.collection || "";
    if (resolvedKind === "dua") return params.groupId || "";
    if (resolvedKind === "book") return params.bookId || "";
    if (resolvedKind === "daily") return params.date || "";
    if (resolvedKind === "replay") return params.replayId || "";
    if (resolvedKind === "duo" || resolvedKind === "halqa") {
      return params.code || queryToken || queryCircleId || queryInviterId || "";
    }
    return params.eventId || params.roomId || params.code || "";
  })();

  const initialBootstrap = readInitialEntityPreview(resolvedKind, targetEntityId, params.ayah);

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
        setInviteExpired(initialBootstrap.notFound);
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
  }, [apiBase, initialBootstrap.notFound, queryToken, resolvedKind]);

  // Fetch public preview when not already hydrated by SSR bootstrap
  useEffect(() => {
    const supportsPublicPreview =
      resolvedKind === "join" ||
      resolvedKind === "room" ||
      resolvedKind === "live" ||
      resolvedKind === "event" ||
      resolvedKind === "profile" ||
      resolvedKind === "quran" ||
      resolvedKind === "replay" ||
      resolvedKind === "hadith" ||
      resolvedKind === "dua" ||
      resolvedKind === "book" ||
      resolvedKind === "daily";
    const allowsEmptyId = resolvedKind === "dua" || resolvedKind === "daily";
    if (!supportsPublicPreview || (!targetEntityId && !allowsEmptyId)) {
      return;
    }

    setCoverFailed(false);

    const boot = typeof window !== "undefined"
      ? (window as BootstrappedPreviewWindow).__QURAPP_PREVIEW__
      : undefined;
    const cleanTarget = targetEntityId.replace(/^@+/, "").toLowerCase();
    const bootReq = (boot?.requestedId || "").replace(/^@+/, "").toLowerCase();
    const bootMatches =
      boot?.preview &&
      (!cleanTarget ||
        bootReq === cleanTarget ||
        boot.preview.id?.toLowerCase() === cleanTarget ||
        boot.preview.collectionId?.toLowerCase() === cleanTarget ||
        boot.preview.username?.toLowerCase() === cleanTarget ||
        boot.preview.joinCode?.toLowerCase() === cleanTarget) &&
      (resolvedKind !== "quran" ||
        !params.ayah ||
        String(boot.preview.ayahNumber || "") === params.ayah) &&
      (resolvedKind !== "hadith" ||
        !params.hadithNumber ||
        String(boot.preview.hadithNumber || "") === params.hadithNumber) &&
      (resolvedKind !== "book" ||
        !params.page ||
        String(boot.preview.pageNumber || "") === params.page);

    if (bootMatches && boot?.preview) {
      setEntityPreview(boot.preview);
      setInviteExpired(false);
      return;
    }

    if (resolvedKind === "daily") {
      setInviteExpired(false);
      setEntityPreview({
        entityType: "daily",
        id: targetEntityId || new Date().toISOString().slice(0, 10),
        dateKey: targetEntityId || new Date().toISOString().slice(0, 10),
        title: "Ease After Every Hardship",
        subtitle: "For indeed, with hardship will be ease. — Surah Ash-Sharh 94:5-6",
        arabicText: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا",
        quote: "For indeed, with hardship will be ease. Indeed, with hardship will be ease.",
        source: "Surah Ash-Sharh 94:5-6",
        mentorInsight: "Take comfort in Allah’s promise that relief walks alongside every trial, never far behind.",
        canonicalPath: targetEntityId ? `/daily/${targetEntityId}` : "/daily",
        deepLinkPath: targetEntityId ? `/daily/${targetEntityId}` : "/daily",
      });
      return;
    }

    if (resolvedKind === "dua") {
      import("@/data/hisnul_muslim.json")
        .then((mod) => {
          const list = mod.default as Array<{
            id: number;
            title?: { en?: string; ar?: string };
            duas?: Array<{
              id: number;
              counter_num?: number;
              counter?: { en?: string };
              arabic?: string;
              translations?: { en?: string };
              transliteration?: string;
            }>;
          }>;
          const gid = params.groupId ? Number(params.groupId) : 27;
          const did = params.duaId ? Number(params.duaId) : undefined;
          const grp = list.find((g) => g.id === gid) || (params.groupId ? undefined : list[0]);
          const dua = grp?.duas?.find((d) => (did ? d.id === did : true));
          if (!grp || !dua) {
            setInviteExpired(true);
            return;
          }
          setInviteExpired(false);
          setEntityPreview({
            entityType: "dua",
            id: `${grp.id}:${dua.id}`,
            groupId: grp.id,
            duaId: dua.id,
            groupTitleEn: grp.title?.en || "Hisnul Muslim",
            groupTitleAr: grp.title?.ar || "",
            title: grp.title?.en || "Hisnul Muslim Supplication",
            subtitle: dua.translations?.en || dua.transliteration || "",
            arabicText: dua.arabic || "",
            translationText: dua.translations?.en || "",
            transliteration: dua.transliteration || null,
            counterEn: dua.counter?.en || (dua.counter_num ? `${dua.counter_num}x` : "Once"),
            canonicalPath: did ? `/duas/${grp.id}/${dua.id}` : `/duas/${grp.id}`,
            deepLinkPath: did ? `/duas/${grp.id}/${dua.id}` : `/duas/${grp.id}`,
          });
        })
        .catch(() => {});
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);

    const loadEntity = async () => {
      try {
        const encId = encodeURIComponent(targetEntityId);
        let url: string;
        if (resolvedKind === "profile") {
          url = `${apiBase}/api/v1/users/public-preview/${encodeURIComponent(resolvedUsername)}`;
        } else if (resolvedKind === "quran") {
          url = params.ayah
            ? `${apiBase}/api/v1/quran/public-preview/${encId}/${encodeURIComponent(params.ayah)}`
            : `${apiBase}/api/v1/quran/public-preview/${encId}`;
        } else if (resolvedKind === "hadith") {
          if (params.bookNumber && params.hadithNumber) {
            url = `${apiBase}/api/v1/knowledge/hadith/public-preview/${encId}/${encodeURIComponent(params.bookNumber)}/${encodeURIComponent(params.hadithNumber)}`;
          } else if (params.hadithNumber) {
            url = `${apiBase}/api/v1/knowledge/hadith/public-preview/${encId}/${encodeURIComponent(params.hadithNumber)}`;
          } else {
            url = `${apiBase}/api/v1/knowledge/hadith/public-preview/${encId}`;
          }
        } else if (resolvedKind === "book") {
          url = params.page
            ? `${apiBase}/api/v1/knowledge/books/public-preview/${encId}?page=${encodeURIComponent(params.page)}`
            : `${apiBase}/api/v1/knowledge/books/public-preview/${encId}`;
        } else if (resolvedKind === "replay") {
          url = `${apiBase}/api/v1/replays/public-preview/${encId}`;
        } else if (resolvedKind === "event") {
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
        if (json?.id || json?.entityType) {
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
  }, [
    apiBase,
    params.ayah,
    params.bookNumber,
    params.duaId,
    params.groupId,
    params.hadithNumber,
    params.page,
    params.roomId,
    params.sessionId,
    resolvedKind,
    resolvedUsername,
    targetEntityId,
  ]);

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
      case "hadith":
      case "dua":
      case "book":
        return <BookOpen className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
      case "daily":
        return <Sparkles className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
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
          title: resolvedUsername ? `@${resolvedUsername}` : t.clipShare.profileInviteTitle,
          description: t.clipShare.profileInviteDescription,
          seoType: "profile" as const,
        };
      case "quran":
        return {
          badge: t.clipShare.quranInviteBadge,
          title: params.surah
            ? (params.ayah ? `Surah ${params.surah}:${params.ayah}` : `Surah ${params.surah}`)
            : t.clipShare.quranInviteTitle,
          description: t.clipShare.quranInviteDescription,
          seoType: "article" as const,
        };
      case "hadith":
        return {
          badge: "AUTHENTIC HADITH",
          title: params.hadithNumber
            ? `${(params.collection || "Hadith").toUpperCase()} #${params.hadithNumber}`
            : (params.collection || "Hadith Collection").toUpperCase(),
          description: "Read authentic Prophetic narrations with Arabic matn, translation, and grading on QurApp.",
          seoType: "article" as const,
        };
      case "dua":
        return {
          badge: "HISNUL MUSLIM",
          title: "Hisnul Muslim Supplication",
          description: "Read and recite authentic Fortress of the Muslim supplications with audio and counters on QurApp.",
          seoType: "article" as const,
        };
      case "book":
        return {
          badge: "ISLAMIC LIBRARY",
          title: "Islamic Library Book",
          description: "Read structured classical and contemporary Islamic works by chapters inside QurApp.",
          seoType: "article" as const,
        };
      case "daily":
        return {
          badge: "DAILY REFLECTION",
          title: "Daily Spiritual Reflection",
          description: "Reflect on today’s Quranic verse, Prophetic wisdom, and QurAI insight on QurApp.",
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
        ? entityPreview.entityType === "profile"
          ? "Private account on QurApp. Open in the QurApp app to send a follow request."
          : "Private invitation on QurApp. Open in the QurApp app to request access and join."
        : livePreview?.circleDescription?.trim() || baseCopy.description),
    seoType: baseCopy.seoType,
  };

  const referenceValue = (() => {
    if (entityPreview?.joinCode) return entityPreview.joinCode;
    if (params.code) return params.code;
    if (entityPreview?.username) return `@${entityPreview.username}`;
    if (resolvedUsername) return `@${resolvedUsername}`;
    if (params.surah) {
      return params.ayah ? `${params.surah}:${params.ayah}` : `${params.surah}`;
    }
    if (params.collection) {
      return params.hadithNumber
        ? `${params.collection} #${params.hadithNumber}`
        : params.collection;
    }
    if (params.bookId) {
      return params.page ? `${params.bookId} (p.${params.page})` : params.bookId;
    }
    if (entityPreview?.groupId != null) {
      return entityPreview.duaId != null
        ? `Group ${entityPreview.groupId} • Dua #${entityPreview.duaId}`
        : `Group ${entityPreview.groupId}`;
    }
    if (params.roomId) {
      return params.sessionId
        ? `${params.roomId} (${params.sessionId})`
        : params.roomId;
    }
    if (params.replayId) return params.replayId;
    if (params.eventId) return params.eventId;
    return queryCircleId || queryInviterId || "";
  })();

  const resolvedDeepPath =
    entityPreview?.deepLinkPath || location.pathname;
  const resolvedDeepQuery =
    entityPreview?.deepLinkPath && entityPreview.deepLinkPath.includes("?")
      ? ""
      : location.search;

  const canonicalUrl = buildCanonicalWebUrl(
    entityPreview?.canonicalPath || location.pathname,
    entityPreview?.canonicalPath && entityPreview.canonicalPath.includes("?")
      ? ""
      : location.search,
  );
  const appDeepLink = buildAppDeepLink(resolvedDeepPath, resolvedDeepQuery);

  const ogKindParam = (() => {
    if (entityPreview?.entityType) {
      switch (entityPreview.entityType) {
        case "live_session":
          return "live";
        case "event":
          return "event";
        case "room_session":
          return "room_session";
        case "profile":
          return "profile";
        case "quran":
          return "quran";
        case "hadith":
          return "hadith";
        case "dua":
          return "dua";
        case "book":
          return "book";
        case "daily":
          return "daily";
        case "donate":
          return "donate";
        case "replay":
          return "replay";
        case "clip":
          return "clip";
        case "streak_halqa":
          return "streak_halqa";
        case "streak_duo":
          return "streak_duo";
        default:
          return "join";
      }
    }
    switch (resolvedKind) {
      case "halqa":
        return "streak_halqa";
      case "duo":
        return "streak_duo";
      default:
        return resolvedKind;
    }
  })();

  const ogQuery = new URLSearchParams({
    kind: ogKindParam,
    id:
      entityPreview?.username ||
      entityPreview?.joinCode ||
      entityPreview?.id ||
      targetEntityId ||
      "qurapp",
  });
  if (ogKindParam === "quran") {
    ogQuery.set("id", String(entityPreview?.surahNumber || params.surah || "1"));
    const effectiveAyah = entityPreview?.ayahNumber || (params.ayah ? Number(params.ayah) : null);
    if (effectiveAyah) ogQuery.set("ayah", String(effectiveAyah));
  }
  if (ogKindParam === "hadith") {
    ogQuery.set("id", String(entityPreview?.collectionId || params.collection || "bukhari"));
    const effBook = entityPreview?.bookNumber || (params.bookNumber ? Number(params.bookNumber) : null);
    const effNum = entityPreview?.hadithNumber || params.hadithNumber;
    if (effBook) ogQuery.set("book", String(effBook));
    if (effNum) ogQuery.set("number", String(effNum));
  }
  if (ogKindParam === "dua") {
    if (entityPreview?.groupId != null) ogQuery.set("id", String(entityPreview.groupId));
    if (entityPreview?.duaId != null) ogQuery.set("duaId", String(entityPreview.duaId));
  }
  if (ogKindParam === "book") {
    if (params.page) ogQuery.set("page", params.page);
  }
  if (ogKindParam === "streak_halqa" || ogKindParam === "streak_duo") {
    if (queryToken) ogQuery.set("token", queryToken);
    if (queryCircleId) ogQuery.set("circleId", queryCircleId);
    if (queryInviterId) ogQuery.set("inviterId", queryInviterId);
  }
  const dynamicOgImage = `${CANONICAL_WEB_ORIGIN}/api/og?${ogQuery.toString()}`;

  const primaryCtaLabel = (() => {
    if (entityPreview?.entityType === "profile" || resolvedKind === "profile") {
      return "View Profile in QurApp";
    }
    if (entityPreview?.entityType === "quran" || resolvedKind === "quran") {
      return "Read in QurApp";
    }
    if (entityPreview?.entityType === "hadith" || resolvedKind === "hadith") {
      return "Read Hadith in QurApp";
    }
    if (entityPreview?.entityType === "dua" || resolvedKind === "dua") {
      return "Read & Listen in QurApp";
    }
    if (entityPreview?.entityType === "book" || resolvedKind === "book") {
      return "Open Book in QurApp";
    }
    if (entityPreview?.entityType === "daily" || resolvedKind === "daily") {
      return "Reflect in QurApp";
    }
    if (entityPreview?.entityType === "replay" || resolvedKind === "replay") {
      return "Listen in QurApp";
    }
    if (entityPreview?.entityType === "live_session" || resolvedKind === "live" || isLiveNow) {
      return "Join Live Session in QurApp";
    }
    if (entityPreview?.entityType === "event" || resolvedKind === "event") {
      return "Open Event in QurApp";
    }
    if (entityPreview?.entityType === "room" || resolvedKind === "join" || resolvedKind === "room") {
      return "View Room & Join in QurApp";
    }
    return undefined;
  })();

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
    noindex: inviteExpired,
  });

  const displayDateIso =
    entityPreview?.startTime ||
    entityPreview?.scheduledAt ||
    entityPreview?.nextSessionAt ||
    entityPreview?.startedAt;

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
    resolvedKind === "event" ||
    resolvedKind === "profile" ||
    resolvedKind === "book";

  const isProfileEntity =
    entityPreview?.entityType === "profile" || resolvedKind === "profile";
  const isQuranEntity =
    entityPreview?.entityType === "quran" || resolvedKind === "quran";
  const isHadithEntity =
    entityPreview?.entityType === "hadith" || resolvedKind === "hadith";
  const isDuaEntity =
    entityPreview?.entityType === "dua" || resolvedKind === "dua";
  const isBookEntity =
    entityPreview?.entityType === "book" || resolvedKind === "book";
  const isDailyEntity =
    entityPreview?.entityType === "daily" || resolvedKind === "daily";
  const isReplayEntity =
    entityPreview?.entityType === "replay" || resolvedKind === "replay";

  const coverUrl = !coverFailed ? entityPreview?.photoUrl || null : null;
  const hostAvatarUrl = entityPreview?.host?.avatarUrl || null;
  const hostName = entityPreview?.host?.name || null;
  const replayDuration = formatDurationHuman(entityPreview?.durationMs);

  const conversionAside = (
    <AppConversionBanner
      deepLinkUrl={appDeepLink}
      canonicalShareUrl={canonicalUrl}
      primaryCtaLabel={primaryCtaLabel}
      onAnnouncement={setAnnouncement}
    />
  );

  return (
    <SharePageShell statusAnnouncement={announcement} aside={conversionAside}>
      <div className="space-y-4 sm:space-y-5">
        {/* Badge + Privacy Lock */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold leading-relaxed ${
              isLiveNow
                ? "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
                : "bg-primary/10 dark:bg-primary/15 border-primary/25 dark:border-primary/35 text-primary"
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

        {/* Cover / Avatar + Title + Subtitle */}
        <div className={showEntityVisualCard && coverUrl ? "flex flex-col sm:flex-row items-start gap-4" : "space-y-2.5"}>
          {showEntityVisualCard && coverUrl && (
            <img
              src={coverUrl}
              alt={copy.title}
              onError={() => setCoverFailed(true)}
              className={`w-20 h-20 sm:w-24 sm:h-24 aspect-square object-cover border border-primary/30 shrink-0 bg-muted ${
                isProfileEntity ? "rounded-full" : "rounded-2xl"
              }`}
            />
          )}

          <div className="min-w-0 flex-1 w-full space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1
                dir="auto"
                className="text-[clamp(1.25rem,1.08rem+0.6vw,1.625rem)] font-bold leading-snug break-words text-foreground"
              >
                <bdi>{copy.title}</bdi>
              </h1>
              {isProfileEntity && entityPreview?.isVerified && (
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" aria-label="Verified" />
              )}
              {isProfileEntity && entityPreview?.isScholar && (
                <Award className="w-4 h-4 text-primary shrink-0" aria-label="Scholar" />
              )}
            </div>

            {isProfileEntity && (entityPreview?.username || resolvedUsername) && (
              <p className="text-xs font-mono font-semibold text-primary">
                <bdi>@{entityPreview?.username || resolvedUsername}</bdi>
              </p>
            )}

            {!isQuranEntity && !isHadithEntity && !isDuaEntity && !isDailyEntity && (
              <p
                dir="auto"
                className="text-sm text-muted-foreground leading-relaxed break-words"
              >
                <bdi>{copy.description}</bdi>
              </p>
            )}
          </div>
        </div>

        {/* Illuminated Quran Verse Preview */}
        {isQuranEntity && (entityPreview?.arabicText || entityPreview?.translationText) && (
          <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 space-y-3">
            {entityPreview.surahNameArabic && (
              <div className="flex items-center justify-between text-xs text-primary font-semibold border-b border-primary/15 pb-2">
                <span>
                  <bdi>
                    Surah {entityPreview.surahNameEnglish}
                    {entityPreview.ayahNumber ? ` • ${entityPreview.surahNumber}:${entityPreview.ayahNumber}` : ""}
                  </bdi>
                </span>
                <span dir="rtl" lang="ar" className="text-sm font-bold">
                  {entityPreview.surahNameArabic}
                </span>
              </div>
            )}

            {entityPreview.arabicText && (
              <p
                dir="rtl"
                lang="ar"
                className="text-xl sm:text-2xl font-semibold text-foreground leading-[2.1] text-right break-words"
              >
                {entityPreview.arabicText}
              </p>
            )}

            {entityPreview.translationText && (
              <p className="text-sm text-muted-foreground leading-relaxed break-words">
                <bdi>{entityPreview.translationText}</bdi>
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-medium text-muted-foreground">
              {entityPreview.juzNumber && (
                <span className="px-2 py-0.5 rounded-md bg-background/60 border border-border">
                  Juz {entityPreview.juzNumber}
                </span>
              )}
              {entityPreview.pageNumber && (
                <span className="px-2 py-0.5 rounded-md bg-background/60 border border-border">
                  Page {entityPreview.pageNumber}
                </span>
              )}
              {entityPreview.revelationPlace && (
                <span className="px-2 py-0.5 rounded-md bg-background/60 border border-border">
                  {entityPreview.revelationPlace}
                </span>
              )}
            </div>
          </div>
        )}

        {isQuranEntity && !entityPreview?.arabicText && (
          <p className="text-sm text-muted-foreground leading-relaxed break-words">
            <bdi>{copy.description}</bdi>
          </p>
        )}

        {/* Hadith Narration Card */}
        {isHadithEntity && entityPreview && (entityPreview.arabicText || entityPreview.englishText) && (
          <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-primary font-semibold border-b border-primary/15 pb-2 gap-2">
              <span className="truncate">
                <bdi>
                  {entityPreview.collectionName}
                  {entityPreview.hadithNumber ? ` • #${entityPreview.hadithNumber}` : ""}
                </bdi>
              </span>
              {entityPreview.collectionNameArabic && (
                <span dir="rtl" lang="ar" className="text-sm font-bold shrink-0">
                  {entityPreview.collectionNameArabic}
                </span>
              )}
            </div>
            {entityPreview.arabicText && (
              <p dir="rtl" lang="ar" className="text-lg sm:text-xl font-semibold text-foreground leading-[2.0] text-right break-words">
                {entityPreview.arabicText}
              </p>
            )}
            {entityPreview.englishText && (
              <p className="text-sm text-muted-foreground leading-relaxed break-words">
                <bdi>{entityPreview.englishText}</bdi>
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-medium text-muted-foreground">
              {entityPreview.grade && (
                <span className="px-2 py-0.5 rounded-md bg-background/60 border border-border">
                  {entityPreview.grade}
                </span>
              )}
              {entityPreview.bookNumber && (
                <span className="px-2 py-0.5 rounded-md bg-background/60 border border-border">
                  Book {entityPreview.bookNumber}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Hisnul Muslim Dua Card */}
        {isDuaEntity && entityPreview && (entityPreview.arabicText || entityPreview.translationText) && (
          <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-primary font-semibold border-b border-primary/15 pb-2 gap-2">
              <span className="truncate">
                <bdi>{entityPreview.groupTitleEn || entityPreview.title}</bdi>
              </span>
              {entityPreview.groupTitleAr && (
                <span dir="rtl" lang="ar" className="text-sm font-bold shrink-0">
                  {entityPreview.groupTitleAr}
                </span>
              )}
            </div>
            {entityPreview.arabicText && (
              <p dir="rtl" lang="ar" className="text-lg sm:text-xl font-semibold text-foreground leading-[2.0] text-right break-words">
                {entityPreview.arabicText}
              </p>
            )}
            {entityPreview.translationText && (
              <p className="text-sm text-muted-foreground leading-relaxed break-words">
                <bdi>{entityPreview.translationText}</bdi>
              </p>
            )}
            {entityPreview.counterEn && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-medium text-muted-foreground">
                <span className="px-2 py-0.5 rounded-md bg-background/60 border border-border">
                  {entityPreview.counterEn}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Islamic Library Book Metadata Card */}
        {isBookEntity && entityPreview && (
          <div className="rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            {entityPreview.author && (
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <UserRound className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                <bdi>{entityPreview.author}</bdi>
              </span>
            )}
            {entityPreview.totalPages && (
              <span className="text-muted-foreground font-medium">
                <bdi>{entityPreview.totalPages} pages</bdi>
              </span>
            )}
            {entityPreview.chapterTitle && (
              <span className="text-muted-foreground truncate">
                <bdi>{entityPreview.chapterTitle}</bdi>
              </span>
            )}
          </div>
        )}

        {/* Daily Reflection Card */}
        {isDailyEntity && entityPreview && (
          <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4 space-y-3">
            {entityPreview.arabicText && (
              <p dir="rtl" lang="ar" className="text-lg sm:text-xl font-semibold text-foreground leading-[2.0] text-right break-words">
                {entityPreview.arabicText}
              </p>
            )}
            {entityPreview.quote && (
              <p className="text-sm italic text-foreground/90 leading-relaxed break-words">
                <bdi>“{entityPreview.quote}”</bdi>
              </p>
            )}
            {entityPreview.source && (
              <p className="text-xs font-semibold text-primary">
                <bdi>— {entityPreview.source}</bdi>
              </p>
            )}
            {entityPreview.mentorInsight && (
              <p className="text-xs text-muted-foreground border-t border-primary/15 pt-2.5 leading-relaxed">
                <bdi>{entityPreview.mentorInsight}</bdi>
              </p>
            )}
          </div>
        )}

        {inviteExpired && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.clipShare.notFoundError}</span>
          </div>
        )}

        {/* Profile Stats Bar (Public profiles only) */}
        {isProfileEntity && entityPreview && !entityPreview.isPrivate && (
          (typeof entityPreview.followersCount === "number" ||
            typeof entityPreview.roomsCount === "number" ||
            (typeof entityPreview.memorizationLevel === "number" && entityPreview.memorizationLevel >= 30)) && (
            <div className="rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              {typeof entityPreview.followersCount === "number" && (
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <Users className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  <bdi>{entityPreview.followersCount} followers</bdi>
                </span>
              )}
              {typeof entityPreview.roomsCount === "number" && (
                <span className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
                  <BookOpen className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  <bdi>{entityPreview.roomsCount} circles</bdi>
                </span>
              )}
              {typeof entityPreview.memorizationLevel === "number" && entityPreview.memorizationLevel >= 30 && (
                <span className="inline-flex items-center gap-1 text-primary font-semibold ms-auto">
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Hafiz Al-Quran</span>
                </span>
              )}
            </div>
          )
        )}

        {/* Replay Attribution & Duration Bar */}
        {isReplayEntity && entityPreview && !entityPreview.isPrivate && (
          <div className="rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            {entityPreview.roomType && (
              <span className="font-semibold uppercase tracking-wide text-primary">
                <bdi>{entityPreview.roomType}</bdi>
              </span>
            )}
            {replayDuration && (
              <span className="inline-flex items-center gap-1 text-muted-foreground font-medium">
                <Headphones className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                <bdi>{replayDuration}</bdi>
              </span>
            )}
            {typeof entityPreview.chaptersCount === "number" && entityPreview.chaptersCount > 0 && (
              <span className="text-muted-foreground">
                <bdi>{entityPreview.chaptersCount} chapters</bdi>
              </span>
            )}
          </div>
        )}

        {/* Live / Room / Event Attribution & Metadata Card */}
        {entityPreview &&
          (entityPreview.entityType === "room" ||
            entityPreview.entityType === "room_session" ||
            entityPreview.entityType === "live_session" ||
            entityPreview.entityType === "event") && (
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

        {referenceValue && !isProfileEntity && (
          <div className="rounded-xl border border-border bg-muted/40 dark:bg-muted/60 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
            <span className="text-muted-foreground">
              {t.clipShare.inviteCodeLabel}
            </span>
            <span className="font-mono font-semibold text-foreground truncate">
              <bdi>{referenceValue}</bdi>
            </span>
          </div>
        )}
      </div>
    </SharePageShell>
  );
}
