import crypto from 'node:crypto';

export type ShareKind = 'join' | 'room' | 'room_session' | 'live' | 'event';

export interface ShareHostInfo {
  name: string;
  avatarUrl: string | null;
}

export interface SharePreviewData {
  entityType: 'room' | 'room_session' | 'live_session' | 'event';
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
  canonicalPath: string;
  deepLinkPath: string;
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
    default:
      return 'join';
  }
}

export function sanitizeIdParam(raw?: string | string[] | null): string {
  const val = Array.isArray(raw) ? raw[0] : raw;
  return String(val || '')
    .trim()
    .replace(/[\u0000-\u001F\u007F<>'"]/g, '')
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

async function fetchPreviewJson(
  url: string,
  timeoutMs = 3000,
): Promise<{ ok: boolean; status: number; data: SharePreviewData | null }> {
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
    const json = (await res.json()) as SharePreviewData;
    return { ok: true, status: res.status, data: json };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveSharePreview(
  kind: ShareKind,
  id: string,
  sessionId?: string,
): Promise<ResolvedShareResult> {
  if (!id) {
    return { preview: null, effectiveKind: kind, notFound: true };
  }

  const encId = encodeURIComponent(id);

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

export function buildSocialMeta(
  preview: SharePreviewData | null,
  fallbackKind: ShareKind,
  id: string,
  sessionId?: string,
  requestedPath?: string,
): SocialMetaBundle {
  const defaultPath = (() => {
    if (requestedPath && requestedPath.startsWith('/')) return requestedPath;
    if (fallbackKind === 'live') return `/live/${encodeURIComponent(id)}`;
    if (fallbackKind === 'event') return `/events/${encodeURIComponent(id)}`;
    if (fallbackKind === 'room_session' && sessionId) {
      return `/room/${encodeURIComponent(id)}/session/${encodeURIComponent(sessionId)}`;
    }
    if (fallbackKind === 'room') return `/room/${encodeURIComponent(id)}`;
    return `/join/${encodeURIComponent(id)}`;
  })();

  if (!preview) {
    const fallbackTitle =
      fallbackKind === 'live'
        ? 'Join Live Session on QurApp'
        : fallbackKind === 'event'
          ? 'Explore Event on QurApp'
          : 'Join Quran & Knowledge Room on QurApp';
    const fallbackDesc =
      'Connect, recite, and learn in live Khatmah circles, Majlis rooms, and Islamic community events on QurApp.';
    const ogParams = new URLSearchParams({
      kind: fallbackKind,
      id: id || 'qurapp',
      v: 'fallback1',
    });
    if (sessionId) ogParams.set('sessionId', sessionId);
    const trimmedDeep = defaultPath.replace(/^\/+/, '');
    return {
      title: `${fallbackTitle} | QurApp`,
      ogTitle: fallbackTitle,
      description: fallbackDesc,
      ogType: 'website',
      ogImageUrl: `${CANONICAL_ORIGIN}/api/og?${ogParams.toString()}`,
      canonicalUrl: `${CANONICAL_ORIGIN}${defaultPath}`,
      deepLinkUrl: `qurapp://${trimmedDeep}`,
      badgeLabel: fallbackKind === 'live' ? 'LIVE SESSION' : fallbackKind === 'event' ? 'QURAPP EVENT' : 'QURAPP INVITE',
      versionHash: 'fallback1',
    };
  }

  const hostName = preview.host?.name || 'QurApp Host';
  const versionInput = [
    preview.entityType,
    preview.id,
    preview.title,
    preview.photoUrl || '',
    preview.status || '',
    String(preview.isLiveNow),
    String(preview.participantCount ?? preview.memberCount ?? preview.attendeeCount ?? ''),
  ].join('|');
  const versionHash = crypto
    .createHash('sha1')
    .update(versionInput)
    .digest('hex')
    .slice(0, 8);

  const ogKind: ShareKind =
    preview.entityType === 'live_session'
      ? 'live'
      : preview.entityType === 'event'
        ? 'event'
        : preview.entityType === 'room_session'
          ? 'room_session'
          : 'join';

  const ogParams = new URLSearchParams({
    kind: ogKind,
    id: preview.roomId && ogKind === 'room_session' ? preview.roomId : preview.joinCode || preview.id,
    v: versionHash,
  });
  if (ogKind === 'room_session' && preview.sessionId) {
    ogParams.set('sessionId', preview.sessionId);
  }

  const canonicalUrl = `${CANONICAL_ORIGIN}${preview.canonicalPath || defaultPath}`;
  const deepLinkUrl = `qurapp://${(preview.deepLinkPath || defaultPath).replace(/^\/+/, '')}`;
  const ogImageUrl = `${CANONICAL_ORIGIN}/api/og?${ogParams.toString()}`;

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
