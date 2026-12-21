import crypto from 'node:crypto';
import { resolveDailyInspiration } from './dailyInspiration.js';
import { findHisnulPreview } from './hisnulMuslimPreviewData.js';

export type ShareKind =
  | 'join'
  | 'room'
  | 'room_session'
  | 'live'
  | 'event'
  | 'profile'
  | 'quran'
  | 'clip'
  | 'replay'
  | 'streak_halqa'
  | 'streak_duo'
  | 'hadith'
  | 'dua'
  | 'book'
  | 'daily'
  | 'donate';

export interface ShareHostInfo {
  name: string;
  avatarUrl: string | null;
}

export interface ClipAyahHighlight {
  surahNumber?: number;
  ayahStart?: number | null;
  ayahEnd?: number | null;
  pageNumber?: number | null;
  label?: string;
}

export interface SharePreviewData {
  entityType:
    | 'room'
    | 'room_session'
    | 'live_session'
    | 'event'
    | 'profile'
    | 'quran'
    | 'clip'
    | 'replay'
    | 'streak_halqa'
    | 'streak_duo'
    | 'hadith'
    | 'dua'
    | 'book'
    | 'daily'
    | 'donate';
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
  photoUrl: string | null;
  host: ShareHostInfo;
  status?: string | null;
  isPrivate: boolean;
  isLiveNow: boolean;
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
  surahNameTransliteration?: string | null;
  revelationPlace?: string | null;
  ayahCount?: number | null;
  arabicText?: string | null;
  translationText?: string | null;
  juzNumber?: number | null;
  pageNumber?: number | null;
  // Clip & Replay fields
  shareSlug?: string | null;
  durationMs?: number | null;
  waveformPeaks?: number[] | null;
  ayahHighlight?: ClipAyahHighlight | null;
  chaptersCount?: number | null;
  thumbnailUrl?: string | null;
  thumbnailContentType?: string | null;
  thumbnailWidth?: number | null;
  thumbnailHeight?: number | null;
  videoUrl?: string | null;
  videoContentType?: string | null;
  videoWidth?: number | null;
  videoHeight?: number | null;
  // Streak Invite fields
  inviteToken?: string | null;
  circleId?: string | null;
  circleName?: string | null;
  inviterId?: string | null;
  inviterName?: string | null;
  inviterStreak?: number | null;
  expiresAt?: string | null;
  // Hadith fields
  collectionId?: string | null;
  collectionName?: string | null;
  collectionNameArabic?: string | null;
  compiler?: string | null;
  totalHadith?: number | null;
  totalBooks?: number | null;
  bookNumber?: number | null;
  bookTitle?: string | null;
  bookTitleAr?: string | null;
  hadithNumber?: string | null;
  englishText?: string | null;
  grade?: string | null;
  grader?: string | null;
  // Dua fields
  groupId?: number | null;
  duaId?: number | null;
  groupTitleEn?: string | null;
  groupTitleAr?: string | null;
  counterNum?: number | null;
  counterEn?: string | null;
  transliteration?: string | null;
  // Book fields
  author?: string | null;
  category?: string | null;
  description?: string | null;
  language?: string | null;
  totalPages?: number | null;
  chapterTitle?: string | null;
  // Daily Inspiration fields
  dateKey?: string | null;
  badgeText?: string | null;
  quote?: string | null;
  source?: string | null;
  mentorInsight?: string | null;
  // Donate fields
  campaignId?: string | null;
  totalUsd?: number | null;
  totalNgn?: number | null;
  goalUsd?: number | null;
  goalNgn?: number | null;
  donorCount?: number | null;
  percentage?: number | null;
  canonicalPath: string;
  deepLinkPath: string;
}

export interface ResolveShareOptions {
  sessionId?: string;
  ayah?: string;
  book?: string;
  number?: string;
  duaId?: string;
  page?: string;
  token?: string;
  circleId?: string;
  inviterId?: string;
}

export interface ResolvedShareResult {
  preview: SharePreviewData | null;
  effectiveKind: ShareKind;
  notFound: boolean;
}

export interface SocialMetaBundle {
  title: string;
  ogTitle: string;
  description: string;
  ogType: string;
  ogImageUrl: string;
  ogAlternateImageUrl?: string | null;
  ogAlternateImageType?: string | null;
  ogAlternateImageWidth?: number | null;
  ogAlternateImageHeight?: number | null;
  ogVideoUrl?: string | null;
  ogVideoType?: string | null;
  ogVideoWidth?: number | null;
  ogVideoHeight?: number | null;
  ogVideoDurationSec?: number | null;
  canonicalUrl: string;
  deepLinkUrl: string;
  badgeLabel: string;
  versionHash: string;
}

export const CANONICAL_ORIGIN = 'https://qurapp.com';
export const DEFAULT_API_BASE_URL = (
  process.env.QURAPP_API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  'https://api.qurapp.com'
).replace(/\/+$/, '');

export const ANDROID_PACKAGE_NAME = 'com.qurapp.qurapp';

const ALLOWED_IMAGE_EXACT_HOSTS = new Set([
  'api.qurapp.com',
  'cdn.qurapp.com',
  'qurapp.com',
  'app.qurapp.com',
  'staging.qurapp.com',
  'lh3.googleusercontent.com',
  'platform-lookaside.fbsbx.com',
  'firebasestorage.googleapis.com',
]);

export function parseShareKind(raw?: string | string[] | null): ShareKind {
  const val = Array.isArray(raw) ? raw[0] : raw;
  switch (String(val || '').toLowerCase()) {
    case 'join':
      return 'join';
    case 'room':
      return 'room';
    case 'room_session':
      return 'room_session';
    case 'live':
      return 'live';
    case 'event':
      return 'event';
    case 'profile':
      return 'profile';
    case 'quran':
      return 'quran';
    case 'clip':
      return 'clip';
    case 'replay':
      return 'replay';
    case 'streak_halqa':
    case 'halqa':
      return 'streak_halqa';
    case 'streak_duo':
    case 'duo':
      return 'streak_duo';
    case 'hadith':
      return 'hadith';
    case 'dua':
    case 'duas':
      return 'dua';
    case 'book':
    case 'books':
      return 'book';
    case 'daily':
      return 'daily';
    case 'donate':
    case 'donation':
      return 'donate';
    default:
      return 'join';
  }
}

export function sanitizeIdParam(raw?: string | string[] | null): string {
  const val = Array.isArray(raw) ? raw[0] : raw;
  return Array.from(String(val || '').trim())
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 0x20 && code !== 0x7f;
    })
    .join('')
    .replace(/[<>'"]/g, '')
    .slice(0, 128);
}

export function isAllowedImageUrl(rawUrl?: string | null): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    if (ALLOWED_IMAGE_EXACT_HOSTS.has(host)) return true;
    return host.endsWith('.qurapp.com') || host.endsWith('.r2.dev');
  } catch {
    return false;
  }
}

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeSerializeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function isRtlText(text?: string | null): boolean {
  if (!text) return false;
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(
    text,
  );
}

export function formatDurationCompact(durationMs?: number | null): string | null {
  if (typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs <= 0) {
    return null;
  }
  const totalSec = Math.max(1, Math.round(durationMs / 1000));
  if (totalSec < 60) {
    return `0:${String(totalSec).padStart(2, '0')}`;
  }
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  }
  return secs > 0 && mins < 10 ? `${mins}:${String(secs).padStart(2, '0')}` : `${mins} min`;
}

async function fetchPreviewJson<T = SharePreviewData>(
  url: string,
  timeoutMs = 3000,
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const json = (await res.json()) as T;
    return { ok: true, status: res.status, data: json };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

interface RawStreakInviteResponse {
  invite?: {
    token: string;
    inviteType: 'halqa' | 'duo';
    circleId?: string | null;
    circleName?: string | null;
    circleDescription?: string | null;
    inviterId: string;
    inviterName?: string | null;
    inviterStreak?: number | null;
    memberCount?: number | null;
    expiresAt?: string | null;
  };
}

function buildStreakQuerySuffix(opts?: ResolveShareOptions): string {
  if (!opts) return '';
  const q = new URLSearchParams();
  if (opts.circleId) q.set('circleId', opts.circleId);
  if (opts.inviterId) q.set('inviterId', opts.inviterId);
  if (opts.token) q.set('token', opts.token);
  const str = q.toString();
  return str ? `?${str}` : '';
}

export async function resolveSharePreview(
  kind: ShareKind,
  id: string,
  opts?: ResolveShareOptions | string,
): Promise<ResolvedShareResult> {
  const options: ResolveShareOptions =
    typeof opts === 'string' ? { sessionId: opts } : (opts || {});
  const { sessionId, ayah, book, number, duaId, page, token, circleId, inviterId } = options;

  if (kind === 'daily') {
    const entry = resolveDailyInspiration(id || null);
    const hasExplicitDate = /^\d{4}-\d{2}-\d{2}$/.test(id.trim());
    const canonicalPath = hasExplicitDate ? `/daily/${entry.dateKey}` : '/daily';
    const preview: SharePreviewData = {
      entityType: 'daily',
      id: entry.dateKey,
      dateKey: entry.dateKey,
      badgeText: entry.badgeText,
      title: entry.title,
      subtitle: `${entry.quote} — ${entry.source}`,
      arabicText: entry.arabicText,
      quote: entry.quote,
      source: entry.source,
      mentorInsight: entry.mentorInsight,
      photoUrl: null,
      host: { name: 'QurAI Daily Reflection', avatarUrl: null },
      isPrivate: false,
      isLiveNow: false,
      canonicalPath,
      deepLinkPath: canonicalPath,
    };
    return { preview, effectiveKind: 'daily', notFound: false };
  }

  if (kind === 'donate') {
    const slug = id.trim().toLowerCase();
    const campaignTitles: Record<string, string> = {
      ramadan: 'Ramadan Perpetual Charity Campaign',
      mushaf: 'Global Mushaf & Audio Access Fund',
      qurai: 'Ethical Islamic AI Research Support',
      servers: 'Ad-Free Global Infrastructure Fund',
      mission: 'Support the QurApp Mission',
    };
    const title = campaignTitles[slug] || 'Support the QurApp Mission';
    const statsRes = await fetchPreviewJson<{
      totalUsd?: number;
      totalNgn?: number;
      donorCount?: number;
      percentage?: number;
      goalUsd?: number;
      goalNgn?: number;
    }>(`${DEFAULT_API_BASE_URL}/api/v1/donations/stats`, 2200);
    const stats = statsRes.ok && statsRes.data ? statsRes.data : null;
    const canonicalPath = slug ? `/donate/${encodeURIComponent(slug)}` : '/donate';
    const preview: SharePreviewData = {
      entityType: 'donate',
      id: slug || 'mission',
      campaignId: slug || null,
      title,
      subtitle:
        'Keep the Holy Quran, authentic Hadith, and live Khatmah circles 100% ad-free and accessible globally.',
      photoUrl: null,
      host: { name: 'QurApp Sadaqah Jariyah', avatarUrl: null },
      isPrivate: false,
      isLiveNow: false,
      totalUsd: typeof stats?.totalUsd === 'number' ? stats.totalUsd : null,
      totalNgn: typeof stats?.totalNgn === 'number' ? stats.totalNgn : null,
      goalUsd: typeof stats?.goalUsd === 'number' ? stats.goalUsd : 7680,
      goalNgn: typeof stats?.goalNgn === 'number' ? stats.goalNgn : 10598400,
      donorCount: typeof stats?.donorCount === 'number' ? stats.donorCount : null,
      percentage: typeof stats?.percentage === 'number' ? stats.percentage : null,
      canonicalPath,
      deepLinkPath: '/donate',
    };
    return { preview, effectiveKind: 'donate', notFound: false };
  }

  if (kind === 'dua') {
    const cleanGroup = id.trim();
    const cleanDua = duaId?.trim() || '';
    if (cleanGroup && !/^\d+$/.test(cleanGroup)) {
      return { preview: null, effectiveKind: 'dua', notFound: true };
    }
    if (cleanDua && !/^\d+$/.test(cleanDua)) {
      return { preview: null, effectiveKind: 'dua', notFound: true };
    }
    const parsedGroup = cleanGroup ? parseInt(cleanGroup, 10) : null;
    const parsedDua = cleanDua ? parseInt(cleanDua, 10) : null;
    const found = findHisnulPreview(parsedGroup, parsedDua);
    if (!found) {
      return { preview: null, effectiveKind: 'dua', notFound: true };
    }
    const canonicalPath =
      parsedDua !== null
        ? `/duas/${found.groupId}/${found.dua.id}`
        : parsedGroup !== null
          ? `/duas/${found.groupId}`
          : '/duas';
    const preview: SharePreviewData = {
      entityType: 'dua',
      id: `${found.groupId}:${found.dua.id}`,
      groupId: found.groupId,
      duaId: found.dua.id,
      groupTitleEn: found.titleEn,
      groupTitleAr: found.titleAr,
      title: found.titleEn || 'Hisnul Muslim Supplication',
      subtitle: found.dua.en || found.dua.transliteration || found.titleEn,
      arabicText: found.dua.arabic,
      translationText: found.dua.en,
      transliteration: found.dua.transliteration || null,
      counterNum: found.dua.counterNum,
      counterEn: found.dua.counterEn,
      photoUrl: null,
      host: { name: 'Hisnul Muslim', avatarUrl: null },
      isPrivate: false,
      isLiveNow: false,
      canonicalPath,
      deepLinkPath: canonicalPath,
    };
    return { preview, effectiveKind: 'dua', notFound: false };
  }

  if (kind === 'streak_halqa' || kind === 'streak_duo') {
    if (token) {
      const streakRes = await fetchPreviewJson<RawStreakInviteResponse>(
        `${DEFAULT_API_BASE_URL}/api/v1/activities/streak/invites/${encodeURIComponent(token)}`,
      );
      if (streakRes.ok && streakRes.data?.invite) {
        const inv = streakRes.data.invite;
        const resolvedKind: ShareKind =
          inv.inviteType === 'duo' ? 'streak_duo' : 'streak_halqa';
        const effectiveCircleId = inv.circleId || circleId || null;
        const effectiveInviterId = inv.inviterId || inviterId || null;
        const qs = new URLSearchParams();
        if (resolvedKind === 'streak_halqa' && effectiveCircleId) {
          qs.set('circleId', effectiveCircleId);
        }
        if (resolvedKind === 'streak_duo' && effectiveInviterId) {
          qs.set('inviterId', effectiveInviterId);
        }
        qs.set('token', inv.token || token);
        const queryString = qs.toString();
        const basePath =
          resolvedKind === 'streak_duo'
            ? (id ? `/invite/duo/${encodeURIComponent(id)}` : '/streak/duo')
            : '/streak/join';
        const fullPath = `${basePath}?${queryString}`;

        const inviterName = inv.inviterName?.trim() || 'A friend on QurApp';
        const preview: SharePreviewData = {
          entityType: resolvedKind,
          id: inv.token || id || effectiveCircleId || effectiveInviterId || 'streak',
          title:
            resolvedKind === 'streak_halqa'
              ? (inv.circleName?.trim() || 'Join Quran Halqa Accountability Circle')
              : `Join ${inviterName}'s Quran Streak Duo`,
          subtitle:
            resolvedKind === 'streak_halqa'
              ? (inv.circleDescription?.trim() ||
                `${inviterName} invited you to recite Quran daily together in this Halqa circle.`)
              : `${inviterName} has an active Quran streak on QurApp — team up for daily accountability.`,
          photoUrl: null,
          host: { name: inviterName, avatarUrl: null },
          isPrivate: false,
          isLiveNow: false,
          memberCount: inv.memberCount ?? null,
          inviteToken: inv.token || token,
          circleId: effectiveCircleId,
          circleName: inv.circleName ?? null,
          inviterId: effectiveInviterId,
          inviterName,
          inviterStreak: inv.inviterStreak ?? null,
          expiresAt: inv.expiresAt ?? null,
          canonicalPath: fullPath,
          deepLinkPath: fullPath,
        };
        return { preview, effectiveKind: resolvedKind, notFound: false };
      }
      if (streakRes.status === 404 || streakRes.status === 410) {
        return { preview: null, effectiveKind: kind, notFound: true };
      }
    }

    return { preview: null, effectiveKind: kind, notFound: false };
  }

  if (!id) {
    return { preview: null, effectiveKind: kind, notFound: true };
  }

  const encId = encodeURIComponent(id);

  if (kind === 'profile') {
    const cleanHandle = id.replace(/^@+/, '');
    if (!cleanHandle) {
      return { preview: null, effectiveKind: 'profile', notFound: true };
    }
    const profileRes = await fetchPreviewJson(
      `${DEFAULT_API_BASE_URL}/api/v1/users/public-preview/${encodeURIComponent(cleanHandle)}`,
    );
    if (profileRes.ok && profileRes.data) {
      return { preview: profileRes.data, effectiveKind: 'profile', notFound: false };
    }
    return { preview: null, effectiveKind: 'profile', notFound: profileRes.status === 404 };
  }

  if (kind === 'quran') {
    const quranUrl = ayah
      ? `${DEFAULT_API_BASE_URL}/api/v1/quran/public-preview/${encId}/${encodeURIComponent(ayah)}`
      : `${DEFAULT_API_BASE_URL}/api/v1/quran/public-preview/${encId}`;
    const quranRes = await fetchPreviewJson(quranUrl);
    if (quranRes.ok && quranRes.data) {
      return { preview: quranRes.data, effectiveKind: 'quran', notFound: false };
    }
    return {
      preview: null,
      effectiveKind: 'quran',
      notFound: quranRes.status === 404 || quranRes.status === 400,
    };
  }

  if (kind === 'clip') {
    const clipRes = await fetchPreviewJson(
      `${DEFAULT_API_BASE_URL}/api/v1/clips/public-preview/${encId}`,
    );
    if (clipRes.ok && clipRes.data) {
      return { preview: clipRes.data, effectiveKind: 'clip', notFound: false };
    }
    return { preview: null, effectiveKind: 'clip', notFound: clipRes.status === 404 };
  }

  if (kind === 'replay') {
    const replayRes = await fetchPreviewJson(
      `${DEFAULT_API_BASE_URL}/api/v1/replays/public-preview/${encId}`,
    );
    if (replayRes.ok && replayRes.data) {
      return { preview: replayRes.data, effectiveKind: 'replay', notFound: false };
    }
    return { preview: null, effectiveKind: 'replay', notFound: replayRes.status === 404 };
  }

  if (kind === 'hadith') {
    let hadithPath = `${DEFAULT_API_BASE_URL}/api/v1/knowledge/hadith/public-preview/${encId}`;
    if (book && number) {
      hadithPath += `/${encodeURIComponent(book)}/${encodeURIComponent(number)}`;
    } else if (number) {
      hadithPath += `/${encodeURIComponent(number)}`;
    } else if (book) {
      hadithPath += `/${encodeURIComponent(book)}`;
    }
    interface HadithPreviewPayload extends Omit<Partial<SharePreviewData>, 'hadithNumber'> {
      hadithNumber?: string | number | null;
      collectionName?: string;
      englishText?: string;
      bookTitle?: string;
      compiler?: string;
    }
    const hadithRes = await fetchPreviewJson<HadithPreviewPayload>(hadithPath);
    if (hadithRes.ok && hadithRes.data) {
      const d = hadithRes.data;
      const hadithNumberStr =
        d.hadithNumber != null && String(d.hadithNumber).trim() !== ''
          ? String(d.hadithNumber).trim()
          : null;
      const fallbackHadithPath =
        book && number
          ? `/hadith/${encId}/${encodeURIComponent(book)}/${encodeURIComponent(number)}`
          : number
            ? `/hadith/${encId}/${encodeURIComponent(number)}`
            : book
              ? `/hadith/${encId}/${encodeURIComponent(book)}`
              : `/hadith/${encId}`;
      const preview: SharePreviewData = {
        ...d,
        id: d.id || id,
        entityType: 'hadith',
        hadithNumber: hadithNumberStr,
        title: hadithNumberStr ? `${d.collectionName} #${hadithNumberStr}` : (d.collectionName || id),
        subtitle:
          d.englishText ||
          d.bookTitle ||
          (d.compiler ? `Compiled by ${d.compiler}` : 'Authentic Prophetic narration on QurApp.'),
        photoUrl: null,
        host: { name: d.compiler || d.collectionName || 'QurApp Hadith', avatarUrl: null },
        isPrivate: false,
        isLiveNow: false,
        canonicalPath: d.canonicalPath || fallbackHadithPath,
        deepLinkPath: d.deepLinkPath || d.canonicalPath || fallbackHadithPath,
      };
      return { preview, effectiveKind: 'hadith', notFound: false };
    }
    return { preview: null, effectiveKind: 'hadith', notFound: hadithRes.status === 404 };
  }

  if (kind === 'book') {
    const bookUrl = page && /^\d+$/.test(page)
      ? `${DEFAULT_API_BASE_URL}/api/v1/knowledge/books/public-preview/${encId}?page=${encodeURIComponent(page)}`
      : `${DEFAULT_API_BASE_URL}/api/v1/knowledge/books/public-preview/${encId}`;
    interface BookPreviewPayload extends Partial<SharePreviewData> {
      title?: string;
      description?: string;
      chapterTitle?: string;
      author?: string;
      photoUrl?: string | null;
    }
    const bookRes = await fetchPreviewJson<BookPreviewPayload>(bookUrl);
    if (bookRes.ok && bookRes.data) {
      const d = bookRes.data;
      const fallbackBookPath =
        page && /^\d+$/.test(page)
          ? `/books/${encId}/${encodeURIComponent(page)}`
          : `/books/${encId}`;
      const preview: SharePreviewData = {
        ...d,
        id: d.id || id,
        entityType: 'book',
        title: d.title || 'Islamic Library Book',
        subtitle:
          d.description ||
          d.chapterTitle ||
          (d.author ? `Authored by ${d.author}` : 'Read structured chapters on QurApp Library.'),
        photoUrl: d.photoUrl || null,
        host: { name: d.author || 'QurApp Islamic Library', avatarUrl: null },
        isPrivate: false,
        isLiveNow: false,
        canonicalPath: d.canonicalPath || fallbackBookPath,
        deepLinkPath: d.deepLinkPath || d.canonicalPath || fallbackBookPath,
      };
      return { preview, effectiveKind: 'book', notFound: false };
    }
    return { preview: null, effectiveKind: 'book', notFound: bookRes.status === 404 };
  }

  if (kind === 'join') {
    const roomRes = await fetchPreviewJson(
      `${DEFAULT_API_BASE_URL}/api/v1/rooms/public-preview/${encId}`,
    );
    if (roomRes.ok && roomRes.data) {
      return { preview: roomRes.data, effectiveKind: 'join', notFound: false };
    }
    // Legacy compatibility: previously shared `/join/:shortCode` links for LiveRooms (e.g. /join/5F990D)
    if (roomRes.status === 404 || roomRes.status === 0) {
      const liveRes = await fetchPreviewJson(
        `${DEFAULT_API_BASE_URL}/api/v1/events/live-rooms/public-preview/${encId}`,
      );
      if (liveRes.ok && liveRes.data) {
        return { preview: liveRes.data, effectiveKind: 'live', notFound: false };
      }
    }
    return { preview: null, effectiveKind: 'join', notFound: roomRes.status === 404 };
  }

  if (kind === 'room') {
    const roomRes = await fetchPreviewJson(
      `${DEFAULT_API_BASE_URL}/api/v1/rooms/public-preview/${encId}`,
    );
    if (roomRes.ok && roomRes.data) {
      return { preview: roomRes.data, effectiveKind: 'room', notFound: false };
    }
    return { preview: null, effectiveKind: 'room', notFound: roomRes.status === 404 };
  }

  if (kind === 'room_session' && sessionId) {
    const encSess = encodeURIComponent(sessionId);
    const sessRes = await fetchPreviewJson(
      `${DEFAULT_API_BASE_URL}/api/v1/rooms/${encId}/sessions/${encSess}/public-preview`,
    );
    if (sessRes.ok && sessRes.data) {
      return {
        preview: sessRes.data,
        effectiveKind: sessRes.data.isLiveNow ? 'live' : 'room_session',
        notFound: false,
      };
    }
    return { preview: null, effectiveKind: 'room_session', notFound: sessRes.status === 404 };
  }

  if (kind === 'live') {
    const liveRes = await fetchPreviewJson(
      `${DEFAULT_API_BASE_URL}/api/v1/events/live-rooms/public-preview/${encId}`,
    );
    if (liveRes.ok && liveRes.data) {
      return { preview: liveRes.data, effectiveKind: 'live', notFound: false };
    }
    return { preview: null, effectiveKind: 'live', notFound: liveRes.status === 404 };
  }

  const evtRes = await fetchPreviewJson(
    `${DEFAULT_API_BASE_URL}/api/v1/events/public-preview/${encId}`,
  );
  if (evtRes.ok && evtRes.data) {
    return { preview: evtRes.data, effectiveKind: 'event', notFound: false };
  }
  return { preview: null, effectiveKind: 'event', notFound: evtRes.status === 404 };
}

export function resolveScholarBadgeLabel(
  badge?: string | { type?: string; label?: string; labelAr?: string } | null,
): string | null {
  if (!badge) return null;
  if (typeof badge === 'string') {
    const clean = badge.trim();
    return clean || null;
  }
  if (typeof badge === 'object' && typeof badge.label === 'string') {
    const clean = badge.label.trim();
    return clean || null;
  }
  return null;
}

export function formatRoomTypeLabel(roomType?: string | null, isLiveNow?: boolean): string {
  const upper = String(roomType || '').toUpperCase();
  if (upper === 'KHATMAH') return isLiveNow ? 'LIVE KHATMAH' : 'KHATMAH ROOM';
  if (upper === 'MAJLIS') return isLiveNow ? 'LIVE MAJLIS' : 'MAJLIS ROOM';
  if (upper === 'MUSAFFA') return isLiveNow ? 'LIVE MUSAFFA' : 'MUSAFFA ROOM';
  if (upper === 'GENERAL_EVENT') return isLiveNow ? 'LIVE SESSION' : 'QURAPP LIVE';
  return isLiveNow ? 'LIVE NOW' : 'QURAPP ROOM';
}

export function formatShortDate(iso?: string | null): string | null {
  if (!iso) return null;
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return null;
  }
}

function toCustomSchemeDeepLink(path: string): string {
  const trimmed = path.replace(/^\/+/, '');
  const normalized = trimmed.startsWith('@') ? `u/${trimmed.slice(1)}` : trimmed;
  return `qurapp://${normalized}`;
}

export function buildSocialMeta(
  preview: SharePreviewData | null,
  fallbackKind: ShareKind,
  id: string,
  optsOrSessionId?: ResolveShareOptions | string,
  requestedPath?: string,
): SocialMetaBundle {
  const options: ResolveShareOptions =
    typeof optsOrSessionId === 'string'
      ? { sessionId: optsOrSessionId }
      : (optsOrSessionId || {});
  const { sessionId, ayah, book, number, duaId, page, token, circleId, inviterId } = options;

  const defaultPath = (() => {
    if (requestedPath && requestedPath.startsWith('/')) {
      if (fallbackKind === 'streak_halqa' || fallbackKind === 'streak_duo') {
        const qs = buildStreakQuerySuffix(options);
        return qs && !requestedPath.includes('?') ? `${requestedPath}${qs}` : requestedPath;
      }
      return requestedPath;
    }
    if (fallbackKind === 'profile') {
      const clean = id.replace(/^@+/, '');
      return clean ? `/@${encodeURIComponent(clean)}` : '/u/profile';
    }
    if (fallbackKind === 'quran') {
      return ayah
        ? `/quran/${encodeURIComponent(id)}/${encodeURIComponent(ayah)}`
        : `/quran/${encodeURIComponent(id)}`;
    }
    if (fallbackKind === 'hadith') {
      if (book && number) {
        return `/hadith/${encodeURIComponent(id)}/${encodeURIComponent(book)}/${encodeURIComponent(number)}`;
      }
      if (number) return `/hadith/${encodeURIComponent(id)}/${encodeURIComponent(number)}`;
      return `/hadith/${encodeURIComponent(id)}`;
    }
    if (fallbackKind === 'dua') {
      if (id && duaId) return `/duas/${encodeURIComponent(id)}/${encodeURIComponent(duaId)}`;
      if (id) return `/duas/${encodeURIComponent(id)}`;
      return '/duas';
    }
    if (fallbackKind === 'book') {
      return page
        ? `/books/${encodeURIComponent(id)}/${encodeURIComponent(page)}`
        : `/books/${encodeURIComponent(id)}`;
    }
    if (fallbackKind === 'daily') {
      return id && /^\d{4}-\d{2}-\d{2}$/.test(id)
        ? `/daily/${encodeURIComponent(id)}`
        : '/daily';
    }
    if (fallbackKind === 'donate') {
      return id && id !== 'mission' ? `/donate/${encodeURIComponent(id)}` : '/donate';
    }
    if (fallbackKind === 'clip') return `/clips/${encodeURIComponent(id)}`;
    if (fallbackKind === 'replay') return `/replays/${encodeURIComponent(id)}`;
    if (fallbackKind === 'streak_halqa') {
      return `/streak/join${buildStreakQuerySuffix(options)}`;
    }
    if (fallbackKind === 'streak_duo') {
      const base = id ? `/invite/duo/${encodeURIComponent(id)}` : '/streak/duo';
      return `${base}${buildStreakQuerySuffix(options)}`;
    }
    if (fallbackKind === 'live') return `/live/${encodeURIComponent(id)}`;
    if (fallbackKind === 'event') return `/events/${encodeURIComponent(id)}`;
    if (fallbackKind === 'room_session' && sessionId) {
      return `/room/${encodeURIComponent(id)}/session/${encodeURIComponent(sessionId)}`;
    }
    if (fallbackKind === 'room') return `/room/${encodeURIComponent(id)}`;
    return `/join/${encodeURIComponent(id)}`;
  })();

  if (!preview) {
    const cleanHandle = id.replace(/^@+/, '');
    const fallbackTitle = (() => {
      switch (fallbackKind) {
        case 'profile':
          return cleanHandle ? `@${cleanHandle} on QurApp` : 'Community Profile on QurApp';
        case 'quran':
          return ayah ? `Holy Quran (${id}:${ayah})` : `Surah ${id} — The Holy Quran`;
        case 'hadith':
          return number ? `${id.toUpperCase()} Hadith #${number}` : `${id.toUpperCase()} Hadith Collection`;
        case 'dua':
          return 'Hisnul Muslim Supplication — QurApp';
        case 'book':
          return 'Islamic Library Book — QurApp';
        case 'daily':
          return 'Daily Spiritual Reflection — QurApp';
        case 'donate':
          return 'Support the QurApp Mission';
        case 'clip':
          return 'Audio Recitation Clip on QurApp';
        case 'replay':
          return 'Session Replay on QurApp';
        case 'streak_halqa':
          return 'Join Halqa Accountability Circle';
        case 'streak_duo':
          return 'Join Quran Accountability Duo';
        case 'live':
          return 'Join Live Session on QurApp';
        case 'event':
          return 'Explore Event on QurApp';
        default:
          return 'Join Quran & Knowledge Room on QurApp';
      }
    })();

    const fallbackDesc = (() => {
      switch (fallbackKind) {
        case 'profile':
          return 'Follow recitation circles, live Khatmahs, and reflections on QurApp.';
        case 'quran':
          return 'Read Uthmani script, explore translations & tafsir, and listen to world-class reciters on QurApp.';
        case 'hadith':
          return 'Read authentic Prophetic narrations with Arabic matn, translation, and grading on QurApp.';
        case 'dua':
          return 'Read and recite authentic fortress-of-the-Muslim supplications with audio and dhikr counters.';
        case 'book':
          return 'Read classical and contemporary Islamic scholarship structured by chapters inside QurApp.';
        case 'daily':
          return 'Reflect on today’s Quranic verse, Prophetic wisdom, and QurAI insight.';
        case 'donate':
          return 'Help keep QurApp 100% ad-free and accessible to millions of Muslims worldwide.';
        case 'clip':
        case 'replay':
          return 'Listen to recorded Quran recitations and scholar reflections inside QurApp.';
        case 'streak_halqa':
        case 'streak_duo':
          return 'Stay consistent with daily Quran recitation together through gentle reminders and shared streak milestones.';
        default:
          return 'Connect, recite, and learn in live Khatmah circles, Majlis rooms, and Islamic community events on QurApp.';
      }
    })();

    const fallbackBadge = (() => {
      switch (fallbackKind) {
        case 'profile':
          return 'QURAPP PROFILE';
        case 'quran':
          return ayah ? `QURAN ${id}:${ayah}` : `SURAH ${id}`;
        case 'hadith':
          return 'AUTHENTIC HADITH';
        case 'dua':
          return 'HISNUL MUSLIM';
        case 'book':
          return 'ISLAMIC LIBRARY';
        case 'daily':
          return 'DAILY REFLECTION';
        case 'donate':
          return 'SADAQAH JARIYAH';
        case 'clip':
          return 'AUDIO CLIP';
        case 'replay':
          return 'SESSION REPLAY';
        case 'streak_halqa':
          return 'HALQA INVITE';
        case 'streak_duo':
          return 'DUO CHALLENGE';
        case 'live':
          return 'LIVE SESSION';
        case 'event':
          return 'QURAPP EVENT';
        default:
          return 'QURAPP INVITE';
      }
    })();

    const ogParams = new URLSearchParams({
      kind: fallbackKind,
      id: id || token || circleId || inviterId || 'qurapp',
      v: 'fallback3',
    });
    if (sessionId) ogParams.set('sessionId', sessionId);
    if (ayah) ogParams.set('ayah', ayah);
    if (book) ogParams.set('book', book);
    if (number) ogParams.set('number', number);
    if (duaId) ogParams.set('duaId', duaId);
    if (page) ogParams.set('page', page);
    if (token) ogParams.set('token', token);
    if (circleId) ogParams.set('circleId', circleId);
    if (inviterId) ogParams.set('inviterId', inviterId);

    return {
      title: `${fallbackTitle} | QurApp`,
      ogTitle: fallbackTitle,
      description: fallbackDesc,
      ogType:
        fallbackKind === 'profile'
          ? 'profile'
          : fallbackKind === 'quran' ||
              fallbackKind === 'hadith' ||
              fallbackKind === 'dua' ||
              fallbackKind === 'book' ||
              fallbackKind === 'daily'
            ? 'article'
            : fallbackKind === 'clip' || fallbackKind === 'replay'
              ? 'music.song'
              : 'website',
      ogImageUrl: `${CANONICAL_ORIGIN}/api/og?${ogParams.toString()}`,
      canonicalUrl: `${CANONICAL_ORIGIN}${defaultPath}`,
      deepLinkUrl: toCustomSchemeDeepLink(defaultPath),
      badgeLabel: fallbackBadge,
      versionHash: 'fallback3',
    };
  }

  const hostName = preview.host?.name || 'QurApp Host';
  const versionInput = [
    preview.entityType,
    preview.id,
    preview.title,
    preview.subtitle || '',
    (preview.photoUrl || '').split('?')[0],
    preview.status || '',
    String(preview.isPrivate),
    String(preview.isLiveNow),
    String(
      preview.followersCount ??
        preview.participantCount ??
        preview.memberCount ??
        preview.attendeeCount ??
        preview.inviterStreak ??
        '',
    ),
  ].join('|');
  const versionHash = crypto
    .createHash('sha1')
    .update(versionInput)
    .digest('hex')
    .slice(0, 8);

  const ogKind: ShareKind = (() => {
    switch (preview.entityType) {
      case 'live_session':
        return 'live';
      case 'event':
        return 'event';
      case 'room_session':
        return 'room_session';
      case 'profile':
        return 'profile';
      case 'quran':
        return 'quran';
      case 'clip':
        return 'clip';
      case 'replay':
        return 'replay';
      case 'streak_halqa':
        return 'streak_halqa';
      case 'streak_duo':
        return 'streak_duo';
      case 'hadith':
        return 'hadith';
      case 'dua':
        return 'dua';
      case 'book':
        return 'book';
      case 'daily':
        return 'daily';
      case 'donate':
        return 'donate';
      default:
        return 'join';
    }
  })();

  const ogId = (() => {
    if (ogKind === 'room_session' && preview.roomId) return preview.roomId;
    if (ogKind === 'profile') return preview.username || preview.id;
    if (ogKind === 'quran') return String(preview.surahNumber || id);
    if (ogKind === 'hadith') return String(preview.collectionId || id);
    if (ogKind === 'dua') return preview.groupId != null ? String(preview.groupId) : id;
    if (ogKind === 'book') return preview.id;
    if (ogKind === 'daily') return preview.dateKey || preview.id;
    if (ogKind === 'donate') return preview.campaignId || 'mission';
    if (ogKind === 'clip') return preview.shareSlug || preview.id;
    return preview.joinCode || preview.id;
  })();

  const ogParams = new URLSearchParams({
    kind: ogKind,
    id: ogId,
    v: versionHash,
  });
  if (ogKind === 'room_session' && preview.sessionId) {
    ogParams.set('sessionId', preview.sessionId);
  }
  if (ogKind === 'quran' && preview.ayahNumber) {
    ogParams.set('ayah', String(preview.ayahNumber));
  }
  if (ogKind === 'hadith') {
    if (preview.bookNumber) ogParams.set('book', String(preview.bookNumber));
    if (preview.hadithNumber) ogParams.set('number', String(preview.hadithNumber));
  }
  if (ogKind === 'dua' && preview.duaId != null) {
    ogParams.set('duaId', String(preview.duaId));
  }
  if (ogKind === 'book' && preview.pageNumber) {
    ogParams.set('page', String(preview.pageNumber));
  }
  if (ogKind === 'streak_halqa' || ogKind === 'streak_duo') {
    if (preview.inviteToken || token) ogParams.set('token', preview.inviteToken || token!);
    if (preview.circleId || circleId) ogParams.set('circleId', preview.circleId || circleId!);
    if (preview.inviterId || inviterId) ogParams.set('inviterId', preview.inviterId || inviterId!);
  }

  const canonicalUrl = `${CANONICAL_ORIGIN}${preview.canonicalPath || defaultPath}`;
  const deepLinkUrl = toCustomSchemeDeepLink(preview.deepLinkPath || defaultPath);
  const ogImageUrl = `${CANONICAL_ORIGIN}/api/og?${ogParams.toString()}`;

  if (preview.entityType === 'profile') {
    const handleSuffix = preview.username ? ` (@${preview.username})` : '';
    const ogTitle = `${preview.title}${handleSuffix}`;
    const roleTag = preview.isScholar
      ? resolveScholarBadgeLabel(preview.scholarBadge) || 'SCHOLAR'
      : preview.isVerified
        ? 'VERIFIED'
        : preview.isPrivate
          ? 'PRIVATE PROFILE'
          : 'QURAPP PROFILE';

    const descParts: string[] = [];
    if (preview.isPrivate) {
      descParts.push('Private profile on QurApp. Open the QurApp app to send a follow request.');
    } else {
      if (preview.subtitle) descParts.push(preview.subtitle);
      const statBits: string[] = [];
      if (typeof preview.followersCount === 'number' && preview.followersCount > 0) {
        statBits.push(`${preview.followersCount} followers`);
      }
      if (typeof preview.roomsCount === 'number' && preview.roomsCount > 0) {
        statBits.push(`${preview.roomsCount} circles`);
      }
      if (statBits.length > 0) descParts.push(statBits.join(' • '));
      descParts.push('Follow recitation circles and live sessions on QurApp.');
    }

    return {
      title: `${ogTitle} | QurApp`,
      ogTitle,
      description: descParts.join(' — '),
      ogType: 'profile',
      ogImageUrl,
      canonicalUrl,
      deepLinkUrl,
      badgeLabel: roleTag,
      versionHash,
    };
  }

  if (preview.entityType === 'quran') {
    const badgeLabel = preview.ayahNumber
      ? `HOLY QURAN • ${preview.surahNumber}:${preview.ayahNumber}`
      : `SURAH ${preview.surahNumber || id}`;
    const ogTitle = preview.title;
    const description = preview.ayahNumber
      ? [
          preview.translationText || preview.subtitle,
          `Juz ${preview.juzNumber || 1} • Page ${preview.pageNumber || 1} — Read & listen on QurApp.`,
        ]
          .filter(Boolean)
          .join(' — ')
      : [
          preview.subtitle,
          'Read Uthmani script, tafsir, and recitations on QurApp.',
        ]
          .filter(Boolean)
          .join(' — ');

    return {
      title: `${ogTitle} | QurApp`,
      ogTitle,
      description,
      ogType: 'article',
      ogImageUrl,
      canonicalUrl,
      deepLinkUrl,
      badgeLabel,
      versionHash,
    };
  }

  if (preview.entityType === 'hadith') {
    const colName = preview.collectionName || 'Hadith Collection';
    const badgeLabel = preview.hadithNumber
      ? `${colName.toUpperCase()} • #${preview.hadithNumber}`
      : colName.toUpperCase();
    const ogTitle = preview.title;
    const metaBits = [
      preview.bookTitle ? `Book: ${preview.bookTitle}` : null,
      preview.grade ? `Grade: ${preview.grade}` : null,
      preview.compiler,
    ].filter(Boolean);
    const description = [
      preview.englishText || preview.arabicText,
      metaBits.join(' • '),
    ]
      .filter(Boolean)
      .join(' — ');

    return {
      title: `${ogTitle} | QurApp`,
      ogTitle,
      description: description || `Read ${ogTitle} with Arabic matn and translation on QurApp.`,
      ogType: 'article',
      ogImageUrl,
      canonicalUrl,
      deepLinkUrl,
      badgeLabel,
      versionHash,
    };
  }

  if (preview.entityType === 'dua') {
    const badgeLabel = preview.counterEn
      ? `HISNUL MUSLIM • ${preview.counterEn.toUpperCase()}`
      : 'HISNUL MUSLIM';
    const ogTitle = preview.groupTitleEn || preview.title;
    const description = [
      preview.translationText || preview.transliteration,
      preview.groupTitleAr,
      'Recite with audio & counter in QurApp.',
    ]
      .filter(Boolean)
      .join(' — ');

    return {
      title: `${ogTitle} | QurApp`,
      ogTitle,
      description,
      ogType: 'article',
      ogImageUrl,
      canonicalUrl,
      deepLinkUrl,
      badgeLabel,
      versionHash,
    };
  }

  if (preview.entityType === 'book') {
    const badgeLabel = preview.pageNumber
      ? `ISLAMIC LIBRARY • P.${preview.pageNumber}`
      : 'ISLAMIC LIBRARY';
    const ogTitle = preview.author ? `${preview.title} — ${preview.author}` : preview.title;
    const metaBits = [
      preview.chapterTitle,
      preview.totalPages ? `${preview.totalPages} pages` : null,
      preview.category,
    ].filter(Boolean);
    const description = [
      metaBits.join(' • ') || null,
      preview.description || 'Read authentic Islamic books structured by chapters on QurApp.',
    ]
      .filter(Boolean)
      .join(' — ');

    return {
      title: `${ogTitle} | QurApp`,
      ogTitle,
      description,
      ogType: 'article',
      ogImageUrl,
      canonicalUrl,
      deepLinkUrl,
      badgeLabel,
      versionHash,
    };
  }

  if (preview.entityType === 'daily') {
    const badgeLabel = preview.badgeText || 'DAILY REFLECTION';
    const ogTitle = `${preview.title} — QurApp Daily`;
    const description = [
      preview.quote ? `"${preview.quote}" (${preview.source || 'QurApp'})` : null,
      preview.mentorInsight,
    ]
      .filter(Boolean)
      .join(' — ');

    return {
      title: `${ogTitle} | QurApp`,
      ogTitle,
      description,
      ogType: 'article',
      ogImageUrl,
      canonicalUrl,
      deepLinkUrl,
      badgeLabel,
      versionHash,
    };
  }

  if (preview.entityType === 'donate') {
    const badgeLabel = 'SADAQAH JARIYAH';
    const ogTitle = preview.title;
    const pctText =
      typeof preview.percentage === 'number'
        ? `${preview.percentage}% funded`
        : null;
    const donorsText =
      typeof preview.donorCount === 'number' && preview.donorCount > 0
        ? `${preview.donorCount} supporters`
        : null;
    const statsLead = [pctText, donorsText].filter(Boolean).join(' • ');
    const description = [
      statsLead || null,
      preview.subtitle ||
        'Help keep the Holy Quran, Hadith, and learning circles 100% ad-free worldwide.',
    ]
      .filter(Boolean)
      .join(' — ');

    return {
      title: `${ogTitle} | QurApp`,
      ogTitle,
      description,
      ogType: 'website',
      ogImageUrl,
      canonicalUrl,
      deepLinkUrl,
      badgeLabel,
      versionHash,
    };
  }

  if (preview.entityType === 'clip' || preview.entityType === 'replay') {
    const isClip = preview.entityType === 'clip';
    const rawVideoUrl = isClip && !preview.isPrivate ? preview.videoUrl : null;
    const safeVideoUrl = rawVideoUrl && isAllowedImageUrl(rawVideoUrl) ? rawVideoUrl : null;
    const rawThumbUrl = isClip && !preview.isPrivate ? (preview.thumbnailUrl || preview.photoUrl) : null;
    const safeThumbUrl = rawThumbUrl && isAllowedImageUrl(rawThumbUrl) ? rawThumbUrl : null;
    const hasVideo = Boolean(safeVideoUrl);

    const badgeLabel = preview.isPrivate
      ? (isClip ? 'PRIVATE CLIP' : 'PRIVATE REPLAY')
      : isClip
        ? (hasVideo ? 'VIDEO CLIP' : 'AUDIO CLIP')
        : 'SESSION REPLAY';
    const durationText = formatDurationCompact(preview.durationMs);
    const ogTitle = preview.title;
    const parts: string[] = [];
    if (!preview.isPrivate) {
      if (preview.ayahHighlight?.label) parts.push(preview.ayahHighlight.label);
      if (durationText) parts.push(durationText);
      if (preview.roomType) parts.push(preview.roomType.toUpperCase());
    }
    const lead = parts.join(' • ');
    const description = [
      lead || null,
      preview.subtitle ||
        (isClip
          ? (hasVideo ? 'Watch this video clip on QurApp.' : 'Listen to this QurApp clip.')
          : 'Listen to this session replay on QurApp.'),
    ]
      .filter(Boolean)
      .join(' — ');

    const durationSec =
      typeof preview.durationMs === 'number' && Number.isFinite(preview.durationMs) && preview.durationMs > 0
        ? Math.max(1, Math.round(preview.durationMs / 1000))
        : null;

    return {
      title: `${ogTitle} | QurApp`,
      ogTitle,
      description,
      ogType: hasVideo ? 'video.other' : 'music.song',
      ogImageUrl,
      ogAlternateImageUrl: safeThumbUrl,
      ogAlternateImageType: safeThumbUrl ? (preview.thumbnailContentType || 'image/jpeg') : null,
      ogAlternateImageWidth: safeThumbUrl ? (preview.thumbnailWidth || 540) : null,
      ogAlternateImageHeight: safeThumbUrl ? (preview.thumbnailHeight || 960) : null,
      ogVideoUrl: safeVideoUrl,
      ogVideoType: safeVideoUrl ? (preview.videoContentType || 'video/mp4') : null,
      ogVideoWidth: safeVideoUrl ? (preview.videoWidth || 1080) : null,
      ogVideoHeight: safeVideoUrl ? (preview.videoHeight || 1920) : null,
      ogVideoDurationSec: safeVideoUrl ? durationSec : null,
      canonicalUrl,
      deepLinkUrl,
      badgeLabel,
      versionHash,
    };
  }

  if (preview.entityType === 'streak_halqa' || preview.entityType === 'streak_duo') {
    const isHalqa = preview.entityType === 'streak_halqa';
    const badgeLabel = isHalqa ? 'STREAK HALQA' : 'DUO CHALLENGE';
    const ogTitle = preview.title;
    const metaBits: string[] = [];
    if (preview.inviterStreak && preview.inviterStreak > 0) {
      metaBits.push(`${preview.inviterStreak}-day streak`);
    }
    if (isHalqa && preview.memberCount && preview.memberCount > 0) {
      metaBits.push(`${preview.memberCount} members`);
    }
    const description = [
      metaBits.join(' • ') || null,
      preview.subtitle || 'Open in QurApp to accept this streak invitation.',
    ]
      .filter(Boolean)
      .join(' — ');

    return {
      title: `${ogTitle} | QurApp`,
      ogTitle,
      description,
      ogType: 'website',
      ogImageUrl,
      canonicalUrl,
      deepLinkUrl,
      badgeLabel,
      versionHash,
    };
  }

  if (preview.entityType === 'live_session') {
    const isLive = preview.isLiveNow;
    const isEnded = String(preview.status || '').toLowerCase() === 'ended';
    const badgeLabel = isLive
      ? 'LIVE NOW'
      : isEnded
        ? 'SESSION ENDED'
        : 'SCHEDULED LIVE';
    const ogTitle = isLive
      ? `LIVE: ${preview.title} — ${hostName}`
      : `${preview.title} — ${hostName}`;
    const listenerPart =
      !preview.isPrivate && typeof preview.participantCount === 'number' && preview.participantCount > 0
        ? `${preview.participantCount} listening now • `
        : '';
    const descParts = [
      preview.subtitle,
      isLive
        ? `${listenerPart}Hosted by ${hostName}. Tap to join the live session on QurApp.`
        : `Hosted by ${hostName}. Open this session in QurApp.`,
    ].filter(Boolean);

    return {
      title: `${ogTitle} | QurApp`,
      ogTitle,
      description: descParts.join(' — '),
      ogType: 'website',
      ogImageUrl,
      canonicalUrl,
      deepLinkUrl,
      badgeLabel,
      versionHash,
    };
  }

  if (preview.entityType === 'event') {
    const dateLabel = formatShortDate(preview.startTime);
    const badgeLabel = preview.isLiveNow ? 'LIVE EVENT' : 'QURAPP EVENT';
    const ogTitle = `${preview.title} — QurApp Event`;
    const metaParts = [
      `With ${hostName}`,
      dateLabel,
      preview.location,
      !preview.isPrivate && typeof preview.attendeeCount === 'number' && preview.attendeeCount > 0
        ? `${preview.attendeeCount} attending`
        : null,
    ].filter(Boolean);
    const description = [metaParts.join(' • '), preview.subtitle]
      .filter(Boolean)
      .join(' — ');

    return {
      title: `${ogTitle} | QurApp`,
      ogTitle,
      description:
        description || `Explore "${preview.title}" and RSVP on QurApp.`,
      ogType: 'website',
      ogImageUrl,
      canonicalUrl,
      deepLinkUrl,
      badgeLabel,
      versionHash,
    };
  }

  // Room invite or room_session
  const badgeLabel = formatRoomTypeLabel(preview.roomType, preview.isLiveNow);
  const typeWord =
    preview.roomType?.toUpperCase() === 'KHATMAH'
      ? 'Khatmah Room'
      : preview.roomType?.toUpperCase() === 'MAJLIS'
        ? 'Majlis Room'
        : preview.roomType?.toUpperCase() === 'MUSAFFA'
          ? 'Musaffa Room'
          : 'QurApp Room';

  const ogTitle = `${preview.title} — ${typeWord}`;
  const details: string[] = [`Hosted by ${hostName}`];
  if (!preview.isPrivate && typeof preview.memberCount === 'number' && preview.memberCount > 0) {
    details.push(`${preview.memberCount} members`);
  }
  if (preview.joinCode) {
    details.push(`Code: ${preview.joinCode}`);
  }
  const summaryLead = details.join(' • ');
  const description = [
    summaryLead,
    preview.subtitle,
    'Tap to open room details and join on QurApp.',
  ]
    .filter(Boolean)
    .join(' — ');

  return {
    title: `${ogTitle} | QurApp`,
    ogTitle,
    description,
    ogType: 'website',
    ogImageUrl,
    canonicalUrl,
    deepLinkUrl,
    badgeLabel,
    versionHash,
  };
}
