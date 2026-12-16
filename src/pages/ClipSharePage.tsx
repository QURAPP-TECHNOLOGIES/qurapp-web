import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BookOpen, Loader2, Lock, PlayCircle, RefreshCw } from "lucide-react";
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

interface AyahHighlight {
  surahNumber?: number;
  ayahStart?: number | null;
  ayahEnd?: number | null;
  pageNumber?: number | null;
  label?: string;
}

interface ClipData {
  id: string;
  title: string;
  description?: string;
  visibility: string;
  status: string;
  durationMs: number;
  shareSlug?: string;
  waveformPeaks?: number[] | null;
  ayahHighlight?: AyahHighlight | null;
  replay?: {
    id: string;
    title: string;
    roomType: string;
  };
}

interface PlaybackSession {
  playback: {
    url: string;
    contentType: string;
  };
  thumbnailUrl?: string | null;
}

export default function ClipSharePage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, language, dir } = useLanguage();

  const [clip, setClip] = useState<ClipData | null>(null);
  const [playback, setPlayback] = useState<PlaybackSession | null>(null);
  const [errorKey, setErrorKey] = useState<
    "private" | "notFound" | "generic" | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const apiBase = (
    import.meta.env.VITE_API_BASE_URL || "https://api.qurapp.com"
  ).replace(/\/$/, "");

  const loadClip = useCallback(async () => {
    if (!slug) {
      setErrorKey("notFound");
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorKey(null);
    try {
      const res = await fetch(
        `${apiBase}/api/v1/clips/${encodeURIComponent(slug)}`,
      );
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setErrorKey("private");
        } else if (res.status === 404 || res.status === 410) {
          setErrorKey("notFound");
        } else {
          setErrorKey("generic");
        }
        return;
      }

      const clipJson: ClipData = await res.json();
      setClip(clipJson);

      if (clipJson.status === "READY") {
        const playRes = await fetch(
          `${apiBase}/api/v1/clips/${encodeURIComponent(clipJson.id)}/playback-session`,
        );
        if (playRes.ok) {
          setPlayback(await playRes.json());
        }
      }
    } catch {
      setErrorKey("generic");
    } finally {
      setLoading(false);
    }
  }, [slug, apiBase]);

  useEffect(() => {
    loadClip();
  }, [loadClip]);

  const resolvedErrorText =
    errorKey === "private"
      ? t.clipShare.privateError
      : errorKey === "notFound"
        ? t.clipShare.notFoundError
        : errorKey === "generic"
          ? t.clipShare.genericError
          : null;

  const mediaUrl = playback?.playback?.url;
  const mediaType = playback?.playback?.contentType || "";
  const isAudioOnly = mediaType.toLowerCase().startsWith("audio/");

  const canonicalSlug = clip?.shareSlug || slug || "";
  const canonicalUrl = buildCanonicalWebUrl(`/clips/${canonicalSlug}`);
  const appDeepLink = buildAppDeepLink(`/clips/${clip?.id || canonicalSlug}`);

  const totalSec =
    mediaDuration > 0
      ? mediaDuration
      : Math.max(1, (clip?.durationMs || 30000) / 1000);
  const progressFraction = Math.min(
    1,
    Math.max(0, totalSec > 0 ? currentTime / totalSec : 0),
  );
  const peaks = Array.isArray(clip?.waveformPeaks)
    ? clip!.waveformPeaks.filter((n) => typeof n === "number" && !Number.isNaN(n))
    : [];

  const seekMediaToFraction = (fraction: number) => {
    const activeEl = isAudioOnly ? audioRef.current : videoRef.current;
    if (!activeEl) return;
    const clamped = Math.min(1, Math.max(0, fraction));
    const targetSec = clamped * (Number.isFinite(activeEl.duration) && activeEl.duration > 0 ? activeEl.duration : totalSec);
    activeEl.currentTime = targetSec;
    setCurrentTime(targetSec);
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const raw = (e.clientX - rect.left) / rect.width;
    const fraction = dir === "rtl" ? 1 - raw : raw;
    seekMediaToFraction(fraction);
  };

  const handleWaveformKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const activeEl = isAudioOnly ? audioRef.current : videoRef.current;
    if (!activeEl) return;
    const delta = 5;
    const isForwardKey =
      dir === "rtl" ? e.key === "ArrowLeft" : e.key === "ArrowRight";
    const isBackKey =
      dir === "rtl" ? e.key === "ArrowRight" : e.key === "ArrowLeft";
    if (isForwardKey) {
      e.preventDefault();
      const next = Math.min(totalSec, activeEl.currentTime + delta);
      activeEl.currentTime = next;
      setCurrentTime(next);
    } else if (isBackKey) {
      e.preventDefault();
      const next = Math.max(0, activeEl.currentTime - delta);
      activeEl.currentTime = next;
      setCurrentTime(next);
    }
  };

  const fallbackClipOgUrl = canonicalSlug
    ? `${CANONICAL_WEB_ORIGIN}/api/og?kind=clip&id=${encodeURIComponent(canonicalSlug)}`
    : undefined;

  useSEO({
    title: clip?.title || t.clipShare.pageTitle,
    description:
      clip?.description ||
      (clip?.replay?.title
        ? `${clip.title} — ${t.clipShare.fromReplay}: ${clip.replay.title}`
        : t.clipShare.pageDescription),
    image: playback?.thumbnailUrl || fallbackClipOgUrl,
    url: canonicalUrl,
    type: mediaUrl
      ? isAudioOnly
        ? "music.song"
        : "video.other"
      : "website",
    audio: mediaUrl && isAudioOnly ? mediaUrl : undefined,
    audioType: mediaUrl && isAudioOnly ? mediaType : undefined,
    video: mediaUrl && !isAudioOnly ? mediaUrl : undefined,
    videoType: mediaUrl && !isAudioOnly ? mediaType || "video/mp4" : undefined,
    locale: LANGUAGE_TO_OG_LOCALE[language] || "en_US",
    iosAppUrl: appDeepLink,
    androidAppUrl: appDeepLink,
    androidPackage: ANDROID_PACKAGE_NAME,
    noindex: errorKey === "private" || errorKey === "notFound",
  });

  const renderClipStatusLabel = (status: string) => {
    switch (status.toUpperCase()) {
      case "QUEUED":
        return t.clipShare.statusQueued;
      case "PROCESSING":
        return t.clipShare.statusProcessing;
      case "FAILED":
        return t.clipShare.statusFailed;
      case "RESTRICTED":
        return t.clipShare.statusRestricted;
      default:
        return t.clipShare.statusPending;
    }
  };

  return (
    <SharePageShell
      statusAnnouncement={
        announcement || (loading ? t.clipShare.loading : resolvedErrorText || "")
      }
    >
      {loading && (
        <div className="flex flex-col items-center py-12 text-muted-foreground">
          <Loader2
            className="w-8 h-8 animate-spin mb-3 text-primary"
            aria-hidden="true"
          />
          <h1 className="sr-only">{t.clipShare.pageTitle}</h1>
          <p className="text-sm leading-relaxed">{t.clipShare.loading}</p>
        </div>
      )}

      {!loading && resolvedErrorText && (
        <>
          <div className="flex flex-col items-center text-center py-6 space-y-3">
            <Lock
              className="w-10 h-10 text-muted-foreground"
              aria-hidden="true"
            />
            <h1 className="text-lg font-semibold leading-snug">
              {t.clipShare.unavailableTitle}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {resolvedErrorText}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {errorKey === "generic" && (
                <button
                  type="button"
                  onClick={loadClip}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-border bg-muted/50 hover:bg-muted text-sm font-medium inline-flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>{t.clipShare.retry}</span>
                </button>
              )}
              <Link
                to="/auth"
                className="min-h-[44px] px-4 py-2 inline-flex items-center text-sm font-medium text-primary underline underline-offset-4"
              >
                {t.clipShare.signInCta}
              </Link>
            </div>
          </div>

          <AppConversionBanner
            deepLinkUrl={appDeepLink}
            canonicalShareUrl={canonicalUrl}
            onAnnouncement={setAnnouncement}
          />
        </>
      )}

      {!loading && clip && (
        <>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground leading-relaxed">
              <span className="font-medium uppercase tracking-wide">
                <bdi>{clip.replay?.roomType || "QurApp"}</bdi>
              </span>
              <span aria-hidden="true">•</span>
              <span>
                <bdi>
                  {Math.max(1, Math.round((clip.durationMs || 0) / 1000))}
                  {t.clipShare.durationSeconds}
                </bdi>
              </span>
              {clip.ayahHighlight?.label && (
                <span
                  aria-label={t.clipShare.ayahHighlightLabel}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/15 text-primary font-medium text-xs"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <bdi>{clip.ayahHighlight.label}</bdi>
                </span>
              )}
            </div>

            <h1 className="text-xl font-bold leading-snug">{clip.title}</h1>

            {clip.replay?.title && (
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t.clipShare.fromReplay}: <bdi>{clip.replay.title}</bdi>
              </p>
            )}
          </div>

          {peaks.length > 0 && (
            <div
              role="slider"
              tabIndex={0}
              aria-label={t.clipShare.waveformLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progressFraction * 100)}
              onClick={handleWaveformClick}
              onKeyDown={handleWaveformKeyDown}
              className="w-full h-14 px-3 py-2 rounded-xl bg-muted/50 border border-border flex items-center gap-[2px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {peaks.map((peak, idx) => {
                const barFrac = (idx + 0.5) / peaks.length;
                const active = barFrac <= progressFraction;
                const heightPct = Math.max(14, Math.round((Math.min(255, Math.max(0, peak)) / 255) * 100));
                return (
                  <span
                    key={idx}
                    aria-hidden="true"
                    style={{ height: `${heightPct}%` }}
                    className={`flex-1 min-w-[2px] rounded-full transition-colors ${
                      active ? "bg-primary" : "bg-muted-foreground/35"
                    }`}
                  />
                );
              })}
            </div>
          )}

          {mediaUrl ? (
            isAudioOnly ? (
              <div className="rounded-xl bg-muted/50 border border-border p-4 space-y-3">
                {playback?.thumbnailUrl && (
                  <img
                    src={playback.thumbnailUrl}
                    alt={clip.title}
                    className="w-full max-h-56 object-cover rounded-lg"
                  />
                )}
                <audio
                  ref={audioRef}
                  controls
                  preload="metadata"
                  src={mediaUrl}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => setMediaDuration(e.currentTarget.duration)}
                  aria-label={t.clipShare.audioPreviewLabel}
                  className="w-full"
                />
              </div>
            ) : (
              <video
                ref={videoRef}
                controls
                playsInline
                preload="metadata"
                poster={playback?.thumbnailUrl || undefined}
                src={mediaUrl}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => setMediaDuration(e.currentTarget.duration)}
                aria-label={t.clipShare.videoPreviewLabel}
                className="w-full rounded-xl bg-black aspect-[9/16] max-h-[540px] object-contain"
              />
            )
          ) : (
            <div className="rounded-xl bg-muted p-8 flex flex-col items-center text-center space-y-2">
              <PlayCircle
                className="w-10 h-10 text-muted-foreground"
                aria-hidden="true"
              />
              <p className="text-sm text-muted-foreground leading-relaxed">
                {clip.status === "READY"
                  ? t.clipShare.signInToWatch
                  : renderClipStatusLabel(clip.status)}
              </p>
            </div>
          )}

          <AppConversionBanner
            deepLinkUrl={appDeepLink}
            canonicalShareUrl={canonicalUrl}
            onAnnouncement={setAnnouncement}
          />
        </>
      )}
    </SharePageShell>
  );
}
