import React from 'react';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ImageResponse } from '@vercel/og';
import {
  buildSocialMeta,
  formatDurationCompact,
  formatRoomTypeLabel,
  formatShortDate,
  isAllowedImageUrl,
  isRtlText,
  parseShareKind,
  resolveScholarBadgeLabel,
  resolveSharePreview,
  sanitizeIdParam,
  type SharePreviewData,
} from './_lib/sharePreview.js';

interface FontEntry {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 700;
  style: 'normal';
}

let cachedFonts: FontEntry[] | null = null;

async function loadBundledFonts(): Promise<FontEntry[]> {
  if (cachedFonts) return cachedFonts;

  const fontDir = path.join(process.cwd(), 'api', '_fonts');
  const [
    manropeRegular,
    manropeBold,
    arabicSansRegular,
    arabicSansBold,
    arabicNaskhRegular,
    arabicNaskhBold,
  ] = await Promise.all([
    fs.readFile(path.join(fontDir, 'Manrope-Regular.ttf')),
    fs.readFile(path.join(fontDir, 'Manrope-Bold.ttf')),
    fs.readFile(path.join(fontDir, 'NotoSansArabic-Regular.ttf')),
    fs.readFile(path.join(fontDir, 'NotoSansArabic-Bold.ttf')),
    fs.readFile(path.join(fontDir, 'NotoNaskhArabic-Regular.ttf')),
    fs.readFile(path.join(fontDir, 'NotoNaskhArabic-Bold.ttf')),
  ]);

  const toArrayBuffer = (buf: Buffer): ArrayBuffer =>
    buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;

  cachedFonts = [
    {
      name: 'Manrope',
      data: toArrayBuffer(manropeRegular),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'Manrope',
      data: toArrayBuffer(manropeBold),
      weight: 700,
      style: 'normal',
    },
    {
      name: 'NotoSansArabic',
      data: toArrayBuffer(arabicSansRegular),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'NotoSansArabic',
      data: toArrayBuffer(arabicSansBold),
      weight: 700,
      style: 'normal',
    },
    {
      name: 'NotoNaskhArabic',
      data: toArrayBuffer(arabicNaskhRegular),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'NotoNaskhArabic',
      data: toArrayBuffer(arabicNaskhBold),
      weight: 700,
      style: 'normal',
    },
  ];
  return cachedFonts;
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

async function fetchSafeDataUri(rawUrl?: string | null): Promise<string | null> {
  if (!isAllowedImageUrl(rawUrl)) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(rawUrl!.trim(), {
      headers: { Accept: 'image/png, image/jpeg, image/*;q=0.5' },
      signal: controller.signal,
    });
    if (!res.ok) return null;

    const contentType = (res.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
    // Satori reliably decodes PNG and JPEG data URIs; WebP may fail on some images
    if (contentType !== 'image/png' && contentType !== 'image/jpeg' && contentType !== 'image/jpg') {
      return null;
    }

    const contentLength = Number(res.headers.get('content-length') || '0');
    if (contentLength > MAX_IMAGE_BYTES) return null;

    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
      return null;
    }

    const mime = contentType === 'image/jpg' ? 'image/jpeg' : contentType;
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    return `data:${mime};base64,${base64}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function clampText(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars - 1);
  const lastSpace = cut.lastIndexOf(' ');
  const safeCut = lastSpace > Math.floor((maxChars - 1) * 0.65) ? cut.slice(0, lastSpace) : cut;
  return `${safeCut.trimEnd()}…`;
}

function firstAlnumChar(word: string): string {
  for (const ch of Array.from(word)) {
    if (/[\p{L}\p{N}]/u.test(ch)) {
      return ch;
    }
  }
  return '';
}

function getInitials(name?: string | null): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .map(firstAlnumChar)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}${parts[1]}`.toUpperCase();
  }
  if (parts.length === 1) {
    const cleanWord = Array.from(String(name || '')).filter((ch) =>
      /[\p{L}\p{N}]/u.test(ch),
    );
    return cleanWord.slice(0, 2).join('').toUpperCase() || 'Q';
  }
  return 'Q';
}

const DEFAULT_WAVEFORM_PEAKS = [
  64, 118, 175, 140, 212, 245, 180, 128, 196, 232, 165, 110,
  148, 224, 255, 198, 152, 218, 184, 132, 170, 204, 136, 84,
];

function resolveWaveBars(peaks?: number[] | null): number[] {
  if (!Array.isArray(peaks) || peaks.length === 0) {
    return DEFAULT_WAVEFORM_PEAKS;
  }
  const cleaned = peaks
    .slice(0, 24)
    .map((n) => (Number.isFinite(Number(n)) ? Math.max(24, Math.min(255, Math.round(Number(n)))) : 48));
  while (cleaned.length < 24) {
    cleaned.push(DEFAULT_WAVEFORM_PEAKS[cleaned.length % DEFAULT_WAVEFORM_PEAKS.length]);
  }
  return cleaned;
}

function resolveBadge(
  preview: SharePreviewData | null,
  fallbackBadge: string,
): { badgeText: string; badgeAccent: string; badgeBg: string } {
  const isLive = Boolean(preview?.isLiveNow);
  if (!preview) {
    return {
      badgeText: fallbackBadge,
      badgeAccent: '#D5A16D',
      badgeBg: 'rgba(213, 161, 109, 0.14)',
    };
  }

  switch (preview.entityType) {
    case 'profile': {
      if (preview.isScholar) {
        const badgeLabel = resolveScholarBadgeLabel(preview.scholarBadge);
        return {
          badgeText: badgeLabel ? badgeLabel.toUpperCase() : 'SCHOLAR PROFILE',
          badgeAccent: '#D5A16D',
          badgeBg: 'rgba(213, 161, 109, 0.16)',
        };
      }
      if (preview.isVerified) {
        return {
          badgeText: 'VERIFIED PROFILE',
          badgeAccent: '#55C49A',
          badgeBg: 'rgba(85, 196, 154, 0.14)',
        };
      }
      if (preview.isPrivate) {
        return {
          badgeText: 'PRIVATE PROFILE',
          badgeAccent: '#E7B45F',
          badgeBg: 'rgba(231, 180, 95, 0.14)',
        };
      }
      return {
        badgeText: 'QURAPP PROFILE',
        badgeAccent: '#D5A16D',
        badgeBg: 'rgba(213, 161, 109, 0.14)',
      };
    }
    case 'quran':
      return {
        badgeText: preview.ayahNumber
          ? `HOLY QURAN • ${preview.surahNumber}:${preview.ayahNumber}`
          : `SURAH ${preview.surahNumber || preview.id}`,
        badgeAccent: '#D5A16D',
        badgeBg: 'rgba(213, 161, 109, 0.16)',
      };
    case 'clip':
      return {
        badgeText: preview.isPrivate
          ? 'PRIVATE CLIP'
          : preview.videoUrl
            ? 'VIDEO CLIP'
            : 'AUDIO CLIP',
        badgeAccent: preview.isPrivate ? '#E7B45F' : '#D5A16D',
        badgeBg: preview.isPrivate ? 'rgba(231, 180, 95, 0.14)' : 'rgba(213, 161, 109, 0.15)',
      };
    case 'replay':
      return {
        badgeText: preview.isPrivate ? 'PRIVATE REPLAY' : 'SESSION REPLAY',
        badgeAccent: preview.isPrivate ? '#E7B45F' : '#70B8DF',
        badgeBg: preview.isPrivate ? 'rgba(231, 180, 95, 0.14)' : 'rgba(112, 184, 223, 0.15)',
      };
    case 'streak_halqa':
      return {
        badgeText: 'STREAK HALQA',
        badgeAccent: '#55C49A',
        badgeBg: 'rgba(85, 196, 154, 0.14)',
      };
    case 'streak_duo':
      return {
        badgeText: 'DUO CHALLENGE',
        badgeAccent: '#E7B45F',
        badgeBg: 'rgba(231, 180, 95, 0.16)',
      };
    case 'hadith':
      return {
        badgeText: preview.hadithNumber
          ? `${(preview.collectionName || 'HADITH').toUpperCase()} • #${preview.hadithNumber}`
          : (preview.collectionName || 'AUTHENTIC HADITH').toUpperCase(),
        badgeAccent: '#D5A16D',
        badgeBg: 'rgba(213, 161, 109, 0.16)',
      };
    case 'dua':
      return {
        badgeText: preview.counterEn
          ? `HISNUL MUSLIM • ${preview.counterEn.toUpperCase()}`
          : 'HISNUL MUSLIM',
        badgeAccent: '#55C49A',
        badgeBg: 'rgba(85, 196, 154, 0.14)',
      };
    case 'book':
      return {
        badgeText: preview.pageNumber
          ? `ISLAMIC LIBRARY • P.${preview.pageNumber}`
          : 'ISLAMIC LIBRARY',
        badgeAccent: '#D5A16D',
        badgeBg: 'rgba(213, 161, 109, 0.16)',
      };
    case 'daily':
      return {
        badgeText: preview.badgeText || 'DAILY REFLECTION',
        badgeAccent: '#E7B45F',
        badgeBg: 'rgba(231, 180, 95, 0.16)',
      };
    case 'donate':
      return {
        badgeText: 'SADAQAH JARIYAH',
        badgeAccent: '#55C49A',
        badgeBg: 'rgba(85, 196, 154, 0.16)',
      };
    case 'live_session': {
      const isEnded = String(preview.status || '').toLowerCase() === 'ended';
      return {
        badgeText: isLive ? 'LIVE NOW' : isEnded ? 'SESSION ENDED' : 'SCHEDULED LIVE',
        badgeAccent: isLive ? '#FF5A5F' : '#D5A16D',
        badgeBg: isLive ? 'rgba(255, 90, 95, 0.16)' : 'rgba(213, 161, 109, 0.14)',
      };
    }
    case 'event':
      return {
        badgeText: isLive ? 'LIVE EVENT' : 'QURAPP EVENT',
        badgeAccent: isLive ? '#FF5A5F' : '#D5A16D',
        badgeBg: isLive ? 'rgba(255, 90, 95, 0.16)' : 'rgba(213, 161, 109, 0.14)',
      };
    default: {
      const isKhatmah = preview.roomType?.toUpperCase() === 'KHATMAH';
      return {
        badgeText: formatRoomTypeLabel(preview.roomType, preview.isLiveNow),
        badgeAccent: isLive ? '#FF5A5F' : isKhatmah ? '#55C49A' : '#D5A16D',
        badgeBg: isLive
          ? 'rgba(255, 90, 95, 0.16)'
          : isKhatmah
            ? 'rgba(85, 196, 154, 0.14)'
            : 'rgba(213, 161, 109, 0.14)',
      };
    }
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const kind = parseShareKind(req.query.kind);
    const id = sanitizeIdParam(req.query.id);
    const sessionId = sanitizeIdParam(req.query.sessionId) || undefined;
    const ayah = sanitizeIdParam(req.query.ayah) || undefined;
    const book = sanitizeIdParam(req.query.book) || undefined;
    const number = sanitizeIdParam(req.query.number) || undefined;
    const duaId = sanitizeIdParam(req.query.duaId) || undefined;
    const page = sanitizeIdParam(req.query.page) || undefined;
    const token = sanitizeIdParam(req.query.token) || undefined;
    const circleId = sanitizeIdParam(req.query.circleId) || undefined;
    const inviterId = sanitizeIdParam(req.query.inviterId) || undefined;

    const resolveOpts = { sessionId, ayah, book, number, duaId, page, token, circleId, inviterId };
    const [fonts, resolved] = await Promise.all([
      loadBundledFonts(),
      resolveSharePreview(kind, id, resolveOpts),
    ]);

    const preview = resolved.preview;
    const effectiveKind = resolved.effectiveKind;
    const meta = buildSocialMeta(preview, effectiveKind, id, resolveOpts);

    const [coverDataUri, hostAvatarDataUri] = await Promise.all([
      fetchSafeDataUri(preview?.thumbnailUrl || preview?.photoUrl),
      preview?.host?.avatarUrl && preview.host.avatarUrl !== (preview?.thumbnailUrl || preview?.photoUrl)
        ? fetchSafeDataUri(preview.host.avatarUrl)
        : Promise.resolve(null),
    ]);

    const { badgeText, badgeAccent, badgeBg } = resolveBadge(preview, meta.badgeLabel);
    const isLive = Boolean(preview?.isLiveNow);
    const contentWidth = 1096;

    const renderHeader = () => (
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: `${contentWidth}px`,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #D5A16D 0%, #8C5A2B 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="26" height="26" viewBox="0 0 64 64" fill="none">
              <g transform="translate(12.3250 11.0000) scale(0.068198 0.068193)" fill="#141210">
                <path d="M508.5 481.9 C498.2 481.1 491.9 475.7 483.3 470.1 C469.8 461.1 452.1 452.2 442.0 439.4 C443.0 427.8 451.3 420.6 457.8 411.2 C465.5 400.1 471.7 387.8 477.2 375.6 C493.8 338.4 495.5 299.3 492.0 259.5 C488.2 217.4 464.6 172.0 435.0 142.4 C408.7 116.0 376.9 96.9 340.4 88.0 C205.4 54.9 67.7 180.4 86.2 318.2 C96.0 390.8 138.5 459.3 206.7 489.8 C229.5 500.0 255.6 506.5 280.5 502.9 C294.6 482.5 277.9 460.9 261.2 448.3 C223.6 419.9 187.6 394.0 141.0 382.4 C197.2 358.4 246.5 414.1 289.5 439.9 C302.4 435.6 314.1 423.7 325.2 415.5 C356.2 392.7 401.8 365.6 441.0 382.4 C395.0 392.2 353.4 419.3 317.5 448.8 C302.1 461.5 283.8 481.5 297.5 501.9 C320.1 505.1 346.0 494.4 366.0 484.4 C377.1 478.9 387.2 471.2 399.5 469.9 C432.1 490.1 459.6 523.2 498.1 532.4 C509.3 535.1 522.0 534.6 533.4 532.7 C543.4 531.1 555.7 527.4 562.8 537.6 C570.0 547.9 565.1 562.0 559.3 571.6 C547.3 591.6 527.7 609.9 504.2 614.6 C463.8 622.7 428.6 590.6 397.5 569.9 C384.9 570.5 373.1 575.8 361.0 579.4 C344.4 584.3 326.7 588.4 309.4 589.8 C232.6 596.2 155.9 570.4 99.6 516.9 C43.8 463.9 3.4 388.2 0.1 310.4 C-6.2 161.3 104.1 24.3 252.7 3.1 C285.4 -1.6 318.7 -1.1 351.2 5.2 C375.7 10.0 399.7 18.5 422.0 29.4 C522.4 78.6 577.0 188.7 577.0 297.4 C577.0 346.7 563.7 399.0 538.3 441.6 C530.3 455.0 522.0 473.4 508.5 481.9 Z" />
                <path d="M290.5 382.9 C302.1 375.2 312.1 365.6 324.4 358.8 C358.2 339.9 399.5 331.2 437.0 343.4 C422.8 348.2 408.4 351.6 394.7 358.1 C356.8 376.1 323.7 402.3 291.5 428.9 C272.8 417.6 256.5 400.8 238.3 388.1 C219.1 374.7 198.7 362.5 177.0 353.5 C166.9 349.3 156.2 346.8 146.0 343.4 C184.2 332.4 225.2 338.8 259.3 359.1 C270.7 365.9 280.4 374.5 290.5 382.9 Z" />
              </g>
            </svg>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '23px', fontWeight: 700, color: '#F3EEE6' }}>
              QurApp
            </span>
            <span style={{ fontSize: '13px', fontWeight: 400, color: '#B9B5AE' }}>
              qurapp.com
            </span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: '10px',
            padding: '9px 18px',
            borderRadius: '999px',
            backgroundColor: badgeBg,
            border: `1.5px solid ${badgeAccent}`,
          }}
        >
          <div
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '999px',
              backgroundColor: badgeAccent,
              display: 'flex',
            }}
          />
          <span
            style={{
              fontSize: '15px',
              fontWeight: 700,
              color: badgeAccent,
              letterSpacing: '0.05em',
            }}
          >
            {badgeText}
          </span>
        </div>
      </div>
    );

    const renderFooter = (pills: string[], ctaLabel: string) => (
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: `${contentWidth}px`,
          paddingTop: '14px',
          borderTop: '1px solid rgba(243, 238, 230, 0.12)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
          {pills.map((pill) => (
            <div
              key={pill}
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '8px 16px',
                borderRadius: '12px',
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                fontSize: '16px',
                fontWeight: 700,
                color: '#E5DFD5',
              }}
            >
              {pill}
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: '8px',
            padding: '11px 22px',
            borderRadius: '14px',
            backgroundColor: '#D5A16D',
            color: '#141210',
            fontSize: '17px',
            fontWeight: 700,
          }}
        >
          <span>{ctaLabel}</span>
          <span>→</span>
        </div>
      </div>
    );

    let mainBody: React.ReactNode;
    const footerPills: string[] = [];
    let ctaLabel = 'Open in QurApp';

    const resolvedEntity = preview?.entityType || (
      effectiveKind === 'profile'
        ? 'profile'
        : effectiveKind === 'quran'
          ? 'quran'
          : effectiveKind === 'hadith'
            ? 'hadith'
            : effectiveKind === 'dua'
              ? 'dua'
              : effectiveKind === 'book'
                ? 'book'
                : effectiveKind === 'daily'
                  ? 'daily'
                  : effectiveKind === 'donate'
                    ? 'donate'
                    : effectiveKind === 'clip'
                      ? 'clip'
                      : effectiveKind === 'replay'
                        ? 'replay'
                        : effectiveKind === 'streak_halqa'
                          ? 'streak_halqa'
                          : effectiveKind === 'streak_duo'
                            ? 'streak_duo'
                            : 'room'
    );

    if (resolvedEntity === 'profile') {
      const displayName = clampText(preview?.title || meta.ogTitle, 44);
      const handleLabel = preview?.username ? `@${preview.username}` : (id ? `@${id.replace(/^@+/, '')}` : '');
      const bioText = clampText(
        preview?.isPrivate
          ? 'Private account on QurApp. Open the app to send a follow request and connect.'
          : (preview?.subtitle || 'Reciting, learning, and participating in live Khatmah & Majlis circles on QurApp.'),
        125,
      );
      const rtl = isRtlText(displayName);
      const avatarInitials = getInitials(displayName);

      if (preview && !preview.isPrivate) {
        if (typeof preview.followersCount === 'number' && preview.followersCount > 0) {
          footerPills.push(`${preview.followersCount} followers`);
        }
        if (typeof preview.roomsCount === 'number' && preview.roomsCount > 0) {
          footerPills.push(`${preview.roomsCount} circles`);
        }
        if (typeof preview.memorizationLevel === 'number' && preview.memorizationLevel >= 30) {
          footerPills.push('Hafiz Al-Quran');
        }
      }
      if (footerPills.length === 0) {
        footerPills.push(preview?.isPrivate ? 'Private Account' : 'QurApp Community');
      }
      ctaLabel = 'View Profile';

      mainBody = (
        <div
          style={{
            display: 'flex',
            flexDirection: rtl ? 'row-reverse' : 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: `${contentWidth}px`,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: rtl ? 'flex-end' : 'flex-start',
              textAlign: rtl ? 'right' : 'left',
              width: '770px',
              gap: '12px',
            }}
          >
            <div
              style={{
                fontSize: displayName.length > 26 ? '40px' : '48px',
                fontWeight: 700,
                lineHeight: 1.22,
                color: '#F3EEE6',
                fontFamily: rtl ? 'NotoSansArabic, Manrope' : 'Manrope, NotoSansArabic',
                display: 'flex',
              }}
            >
              {displayName}
            </div>
            {handleLabel && (
              <div
                style={{
                  fontSize: '24px',
                  fontWeight: 700,
                  color: '#D5A16D',
                  display: 'flex',
                }}
              >
                {handleLabel}
              </div>
            )}
            <div
              style={{
                fontSize: '21px',
                fontWeight: 400,
                lineHeight: 1.45,
                color: '#B9B5AE',
                fontFamily: isRtlText(bioText) ? 'NotoSansArabic, Manrope' : 'Manrope, NotoSansArabic',
                display: 'flex',
                marginTop: '4px',
              }}
            >
              {bioText}
            </div>
          </div>

          <div
            style={{
              width: '260px',
              height: '260px',
              borderRadius: '999px',
              padding: '8px',
              backgroundColor: '#241D17',
              border: '3px solid #D5A16D',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {coverDataUri ? (
              <img
                src={coverDataUri}
                width={238}
                height={238}
                style={{
                  width: '238px',
                  height: '238px',
                  borderRadius: '999px',
                  objectFit: 'cover',
                }}
              />
            ) : (
              <div
                style={{
                  width: '238px',
                  height: '238px',
                  borderRadius: '999px',
                  background: 'radial-gradient(circle at 30% 25%, #45372D 0%, #2B221B 65%, #1B1511 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '78px',
                  fontWeight: 700,
                  color: '#D5A16D',
                }}
              >
                {avatarInitials}
              </div>
            )}
          </div>
        </div>
      );
    } else if (resolvedEntity === 'quran') {
      const surahEn = preview?.surahNameEnglish || (id ? `Surah ${id}` : 'The Holy Quran');
      const surahAr = preview?.surahNameArabic || '';
      const rawArabic = (preview?.arabicText || '').trim();
      const arabicSnippet = rawArabic
        ? clampText(rawArabic, 205)
        : 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
      const arabicFontSize =
        arabicSnippet.length <= 75 ? 40 : arabicSnippet.length <= 140 ? 31 : 24;
      const englishSnippet = clampText(
        preview?.translationText || meta.description,
        150,
      );

      if (preview?.juzNumber) footerPills.push(`Juz ${preview.juzNumber}`);
      if (preview?.pageNumber) footerPills.push(`Page ${preview.pageNumber}`);
      if (!preview?.ayahNumber && preview?.ayahCount) {
        footerPills.push(`${preview.ayahCount} Verses`);
      }
      if (preview?.revelationPlace) footerPills.push(preview.revelationPlace);
      if (footerPills.length === 0) footerPills.push('The Holy Quran');
      ctaLabel = 'Read in QurApp';

      mainBody = (
        <div
          style={{
            width: `${contentWidth - 4}px`,
            borderRadius: '24px',
            backgroundColor: '#1E1915',
            border: '1.5px solid rgba(213, 161, 109, 0.36)',
            padding: '24px 0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          {/* Surah header bar */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '1024px',
              borderBottom: '1px solid rgba(213, 161, 109, 0.18)',
              paddingBottom: '10px',
            }}
          >
            <span style={{ fontSize: '20px', fontWeight: 700, color: '#D5A16D' }}>
              {preview?.ayahNumber ? `Surah ${surahEn} • ${preview.surahNumber}:${preview.ayahNumber}` : `Surah ${surahEn}`}
            </span>
            {surahAr && (
              <span
                style={{
                  fontSize: '26px',
                  fontWeight: 700,
                  color: '#E5DFD5',
                  fontFamily: 'NotoNaskhArabic, NotoSansArabic',
                }}
              >
                {surahAr}
              </span>
            )}
          </div>

          {/* Illuminated Arabic Ayah */}
          <div
            style={{
              width: '1024px',
              display: 'flex',
              justifyContent: 'flex-end',
              textAlign: 'right',
              fontFamily: 'NotoNaskhArabic, NotoSansArabic',
              fontSize: `${arabicFontSize}px`,
              fontWeight: 700,
              lineHeight: 1.72,
              color: '#F3EEE6',
            }}
          >
            {arabicSnippet}
          </div>

          {/* English Translation */}
          <div
            style={{
              width: '1024px',
              display: 'flex',
              fontSize: '19px',
              fontWeight: 400,
              lineHeight: 1.45,
              color: '#CFC9BF',
            }}
          >
            {englishSnippet}
          </div>
        </div>
      );
    } else if (resolvedEntity === 'clip' || resolvedEntity === 'replay') {
      const isClip = resolvedEntity === 'clip';
      const hasVideoPoster = isClip && Boolean(coverDataUri) && !preview?.isPrivate;
      const isVideoClip = isClip && Boolean(preview?.videoUrl) && !preview?.isPrivate;
      const title = clampText(preview?.title || meta.ogTitle, hasVideoPoster ? 56 : 64);
      const subtitle = clampText(preview?.subtitle || meta.description, hasVideoPoster ? 92 : 105);
      const bars = resolveWaveBars(preview?.waveformPeaks);
      const durationLabel = formatDurationCompact(preview?.durationMs);
      const titleRtl = isRtlText(title);
      const subtitleRtl = isRtlText(subtitle);

      if (durationLabel && !preview?.isPrivate) footerPills.push(durationLabel);
      if (preview?.roomType && !preview?.isPrivate) footerPills.push(preview.roomType.toUpperCase());
      if (preview?.ayahHighlight?.label && !preview?.isPrivate) {
        footerPills.push(preview.ayahHighlight.label);
      } else if (!isClip && typeof preview?.chaptersCount === 'number' && preview.chaptersCount > 0) {
        footerPills.push(`${preview.chaptersCount} chapters`);
      }
      if (footerPills.length === 0) {
        footerPills.push(isClip ? (isVideoClip ? 'Video Clip' : 'Recitation Clip') : 'Session Replay');
      }
      ctaLabel = isVideoClip ? 'Watch on QurApp' : 'Listen on QurApp';

      if (hasVideoPoster && coverDataUri) {
        mainBody = (
          <div
            style={{
              width: `${contentWidth}px`,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '36px',
            }}
          >
            <div
              style={{
                width: '810px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: titleRtl ? 'flex-end' : 'flex-start',
                gap: '18px',
              }}
            >
              <div
                style={{
                  fontSize: title.length > 38 ? '36px' : '42px',
                  fontWeight: 700,
                  lineHeight: 1.24,
                  color: '#F3EEE6',
                  display: 'flex',
                  textAlign: titleRtl ? 'right' : 'left',
                  fontFamily: titleRtl ? 'NotoSansArabic, Manrope' : 'Manrope, NotoSansArabic',
                }}
              >
                {title}
              </div>
              <div
                style={{
                  fontSize: '20px',
                  fontWeight: 400,
                  lineHeight: 1.42,
                  color: '#B9B5AE',
                  display: 'flex',
                  textAlign: subtitleRtl ? 'right' : 'left',
                  fontFamily: subtitleRtl ? 'NotoSansArabic, Manrope' : 'Manrope, NotoSansArabic',
                }}
              >
                {subtitle}
              </div>

              {/* Compact 24-bar Obsidian Gold Waveform */}
              <div
                style={{
                  width: '808px',
                  height: '84px',
                  borderRadius: '18px',
                  backgroundColor: '#1E1915',
                  border: '1px solid rgba(213, 161, 109, 0.3)',
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    width: '760px',
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  {bars.map((peak, idx) => {
                    const h = Math.max(12, Math.round((peak / 255) * 54));
                    const played = idx < 11;
                    return (
                      <div
                        key={idx}
                        style={{
                          width: '14px',
                          height: `${h}px`,
                          borderRadius: '999px',
                          backgroundColor: played ? '#D5A16D' : 'rgba(213, 161, 109, 0.35)',
                          display: 'flex',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 9:16 Luxury Clip Poster with Play Badge */}
            <div
              style={{
                width: '230px',
                height: '392px',
                borderRadius: '22px',
                border: '2px solid rgba(213, 161, 109, 0.55)',
                backgroundColor: '#1E1915',
                overflow: 'hidden',
                display: 'flex',
                position: 'relative',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={coverDataUri}
                width={226}
                height={388}
                style={{
                  width: '226px',
                  height: '388px',
                  objectFit: 'cover',
                }}
              />
              {isVideoClip && (
                <div
                  style={{
                    position: 'absolute',
                    width: '66px',
                    height: '66px',
                    borderRadius: '999px',
                    backgroundColor: 'rgba(13, 22, 42, 0.72)',
                    border: '2px solid rgba(213, 161, 109, 0.9)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="#F3EEE6">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              )}
            </div>
          </div>
        );
      } else {
        mainBody = (
          <div
            style={{
              width: `${contentWidth}px`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: titleRtl ? 'flex-end' : 'flex-start',
              gap: '18px',
            }}
          >
            <div
              style={{
                fontSize: title.length > 44 ? '38px' : '46px',
                fontWeight: 700,
                lineHeight: 1.22,
                color: '#F3EEE6',
                display: 'flex',
                textAlign: titleRtl ? 'right' : 'left',
                fontFamily: titleRtl ? 'NotoSansArabic, Manrope' : 'Manrope, NotoSansArabic',
              }}
            >
              {title}
            </div>
            <div
              style={{
                fontSize: '21px',
                fontWeight: 400,
                lineHeight: 1.4,
                color: '#B9B5AE',
                display: 'flex',
                textAlign: subtitleRtl ? 'right' : 'left',
                fontFamily: subtitleRtl ? 'NotoSansArabic, Manrope' : 'Manrope, NotoSansArabic',
              }}
            >
              {subtitle}
            </div>

            {/* 24-bar Obsidian Gold Waveform */}
            <div
              style={{
                width: `${contentWidth - 2}px`,
                height: '92px',
                borderRadius: '18px',
                backgroundColor: '#1E1915',
                border: '1px solid rgba(213, 161, 109, 0.3)',
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  width: '1044px',
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                {bars.map((peak, idx) => {
                  const h = Math.max(14, Math.round((peak / 255) * 62));
                  const played = idx < 11;
                  return (
                    <div
                      key={idx}
                      style={{
                        width: '18px',
                        height: `${h}px`,
                        borderRadius: '999px',
                        backgroundColor: played ? '#D5A16D' : 'rgba(213, 161, 109, 0.35)',
                        display: 'flex',
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        );
      }
    } else if (resolvedEntity === 'streak_halqa' || resolvedEntity === 'streak_duo') {
      const isHalqa = resolvedEntity === 'streak_halqa';
      const title = clampText(preview?.title || meta.ogTitle, 64);
      const subtitle = clampText(preview?.subtitle || meta.description, 110);
      const streakDays = preview?.inviterStreak ?? 0;

      if (preview?.inviterName) footerPills.push(`From ${preview.inviterName}`);
      if (isHalqa && preview?.memberCount && preview.memberCount > 0) {
        footerPills.push(`${preview.memberCount} members`);
      }
      if (footerPills.length === 0) footerPills.push('Daily Quran Accountability');
      ctaLabel = isHalqa ? 'Join Halqa' : 'Accept Challenge';

      mainBody = (
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: `${contentWidth}px`,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              width: '760px',
              gap: '14px',
            }}
          >
            <div
              style={{
                fontSize: title.length > 42 ? '38px' : '46px',
                fontWeight: 700,
                lineHeight: 1.24,
                color: '#F3EEE6',
                display: 'flex',
                fontFamily: isRtlText(title) ? 'NotoSansArabic, Manrope' : 'Manrope, NotoSansArabic',
              }}
            >
              {title}
            </div>
            <div
              style={{
                fontSize: '21px',
                fontWeight: 400,
                lineHeight: 1.42,
                color: '#B9B5AE',
                display: 'flex',
              }}
            >
              {subtitle}
            </div>
          </div>

          <div
            style={{
              width: '264px',
              height: '264px',
              borderRadius: '34px',
              background: 'radial-gradient(circle at 30% 25%, #45372D 0%, #2B221B 65%, #1B1511 100%)',
              border: '2px solid rgba(213, 161, 109, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
            }}
          >
            <svg width="68" height="68" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2C12 2 7 7.5 7 13.5C7 17.09 9.24 20 12 20C14.76 20 17 17.09 17 13.5C17 11.4 16.1 9.5 14.9 7.8C14.6 9.8 13.5 10.8 12.6 11C13.2 8.2 12 5 12 2Z"
                fill="#D5A16D"
              />
            </svg>
            <span style={{ fontSize: '42px', fontWeight: 700, color: '#F3EEE6' }}>
              {streakDays > 0 ? `${streakDays}d` : 'STREAK'}
            </span>
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#D5A16D', letterSpacing: '0.08em' }}>
              {isHalqa ? 'HALQA CIRCLE' : 'DUO GOAL'}
            </span>
          </div>
        </div>
      );
    } else if (resolvedEntity === 'hadith') {
      const colEn = preview?.collectionName || (id ? id.toUpperCase() : 'Authentic Hadith');
      const colAr = preview?.collectionNameArabic || '';
      const rawAr = (preview?.arabicText || '').trim();
      const arabicSnippet = rawAr ? clampText(rawAr, 195) : '';
      const arabicFontSize = arabicSnippet.length <= 80 ? 32 : arabicSnippet.length <= 140 ? 27 : 23;
      const englishSnippet = clampText(
        preview?.englishText || preview?.subtitle || meta.description,
        arabicSnippet ? 185 : 260,
      );

      if (preview?.grade) footerPills.push(clampText(preview.grade, 28));
      if (preview?.bookNumber) {
        footerPills.push(
          preview.bookTitle
            ? clampText(`Book ${preview.bookNumber} • ${preview.bookTitle}`, 34)
            : `Book ${preview.bookNumber}`,
        );
      }
      if (preview?.compiler && footerPills.length < 3) {
        footerPills.push(clampText(preview.compiler, 30));
      }
      if (footerPills.length === 0) footerPills.push('Authentic Hadith');
      ctaLabel = 'Read Hadith';

      mainBody = (
        <div
          style={{
            width: `${contentWidth - 4}px`,
            borderRadius: '24px',
            backgroundColor: '#1E1915',
            border: '1.5px solid rgba(213, 161, 109, 0.36)',
            padding: '22px 0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '1024px',
              borderBottom: '1px solid rgba(213, 161, 109, 0.18)',
              paddingBottom: '10px',
            }}
          >
            <span style={{ fontSize: '20px', fontWeight: 700, color: '#D5A16D' }}>
              {preview?.hadithNumber ? `${colEn} • Hadith #${preview.hadithNumber}` : colEn}
            </span>
            {colAr && (
              <span
                style={{
                  fontSize: '24px',
                  fontWeight: 700,
                  color: '#E5DFD5',
                  fontFamily: 'NotoNaskhArabic, NotoSansArabic',
                }}
              >
                {colAr}
              </span>
            )}
          </div>

          {arabicSnippet && (
            <div
              style={{
                width: '1024px',
                display: 'flex',
                justifyContent: 'flex-end',
                textAlign: 'right',
                fontFamily: 'NotoNaskhArabic, NotoSansArabic',
                fontSize: `${arabicFontSize}px`,
                fontWeight: 700,
                lineHeight: 1.7,
                color: '#F3EEE6',
              }}
            >
              {arabicSnippet}
            </div>
          )}

          <div
            style={{
              width: '1024px',
              display: 'flex',
              fontSize: arabicSnippet ? '19px' : '22px',
              fontWeight: 400,
              lineHeight: 1.46,
              color: '#CFC9BF',
            }}
          >
            {englishSnippet}
          </div>
        </div>
      );
    } else if (resolvedEntity === 'dua') {
      const groupEn = clampText(preview?.groupTitleEn || preview?.title || 'Hisnul Muslim', 54);
      const groupAr = preview?.groupTitleAr || '';
      const rawAr = (preview?.arabicText || '').trim();
      const arabicSnippet = rawAr ? clampText(rawAr, 195) : '';
      const arabicFontSize = arabicSnippet.length <= 80 ? 34 : arabicSnippet.length <= 145 ? 27 : 23;
      const englishSnippet = clampText(
        preview?.translationText || preview?.transliteration || preview?.subtitle || meta.description,
        165,
      );

      footerPills.push('Hisnul Muslim');
      if (preview?.counterEn) footerPills.push(preview.counterEn);
      if (preview?.duaId != null) footerPills.push(`Dua #${preview.duaId}`);
      ctaLabel = 'Read Dua';

      mainBody = (
        <div
          style={{
            width: `${contentWidth - 4}px`,
            borderRadius: '24px',
            backgroundColor: '#1E1915',
            border: '1.5px solid rgba(213, 161, 109, 0.36)',
            padding: '22px 0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '1024px',
              borderBottom: '1px solid rgba(213, 161, 109, 0.18)',
              paddingBottom: '10px',
            }}
          >
            <span style={{ fontSize: '19px', fontWeight: 700, color: '#D5A16D' }}>
              {groupEn}
            </span>
            {groupAr && (
              <span
                style={{
                  fontSize: '23px',
                  fontWeight: 700,
                  color: '#E5DFD5',
                  fontFamily: 'NotoNaskhArabic, NotoSansArabic',
                }}
              >
                {clampText(groupAr, 42)}
              </span>
            )}
          </div>

          {arabicSnippet && (
            <div
              style={{
                width: '1024px',
                display: 'flex',
                justifyContent: 'flex-end',
                textAlign: 'right',
                fontFamily: 'NotoNaskhArabic, NotoSansArabic',
                fontSize: `${arabicFontSize}px`,
                fontWeight: 700,
                lineHeight: 1.72,
                color: '#F3EEE6',
              }}
            >
              {arabicSnippet}
            </div>
          )}

          <div
            style={{
              width: '1024px',
              display: 'flex',
              fontSize: '19px',
              fontWeight: 400,
              lineHeight: 1.45,
              color: '#CFC9BF',
            }}
          >
            {englishSnippet}
          </div>
        </div>
      );
    } else if (resolvedEntity === 'book') {
      const bookTitle = clampText(preview?.title || meta.ogTitle, 64);
      const rtl = isRtlText(bookTitle);
      const authorName = clampText(preview?.author || 'Classical Islamic Scholarship', 58);
      const rtlChapter = preview?.chapterTitle ? isRtlText(preview.chapterTitle) : rtl;
      const excerpt = clampText(
        preview?.chapterTitle
          ? `${rtlChapter ? '' : 'Chapter: '}${preview.chapterTitle}${preview.description ? ` — ${preview.description}` : ''}`
          : (preview?.description || 'Structured Islamic books & study rooms on QurApp.'),
        135,
      );
      const titleFontSize = rtl ? (bookTitle.length > 36 ? 38 : 44) : (bookTitle.length > 44 ? 36 : 44);

      footerPills.push('Islamic Library');
      if (preview?.totalPages) footerPills.push(`${preview.totalPages} pages`);
      if (preview?.pageNumber) footerPills.push(`Page ${preview.pageNumber}`);
      if (preview?.category && footerPills.length < 4) footerPills.push(clampText(preview.category, 24));
      ctaLabel = 'Read Book';

      mainBody = (
        <div
          style={{
            display: 'flex',
            flexDirection: rtl ? 'row-reverse' : 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: `${contentWidth}px`,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: rtl ? 'flex-end' : 'flex-start',
              textAlign: rtl ? 'right' : 'left',
              width: '810px',
              gap: '14px',
            }}
          >
            <div
              style={{
                fontSize: `${titleFontSize}px`,
                fontWeight: 700,
                lineHeight: rtl ? 1.72 : 1.22,
                paddingTop: rtl ? '6px' : '0px',
                color: '#F3EEE6',
                display: 'flex',
                justifyContent: rtl ? 'flex-end' : 'flex-start',
                width: '810px',
                fontFamily: rtl ? 'NotoNaskhArabic, NotoSansArabic' : 'Manrope, NotoSansArabic',
              }}
            >
              {bookTitle}
            </div>
            <div
              style={{
                fontSize: '22px',
                fontWeight: 700,
                lineHeight: 1.5,
                color: '#D5A16D',
                display: 'flex',
                justifyContent: isRtlText(authorName) ? 'flex-end' : 'flex-start',
                width: '810px',
                fontFamily: isRtlText(authorName) ? 'NotoNaskhArabic, NotoSansArabic' : 'Manrope, NotoSansArabic',
              }}
            >
              {authorName}
            </div>
            <div
              style={{
                fontSize: '19px',
                fontWeight: 400,
                lineHeight: 1.52,
                color: '#B9B5AE',
                display: 'flex',
                justifyContent: isRtlText(excerpt) ? 'flex-end' : 'flex-start',
                textAlign: isRtlText(excerpt) ? 'right' : 'left',
                width: '810px',
                fontFamily: isRtlText(excerpt) ? 'NotoNaskhArabic, NotoSansArabic' : 'Manrope, NotoSansArabic',
              }}
            >
              {excerpt}
            </div>
          </div>

          <div
            style={{
              width: '216px',
              height: '276px',
              borderRadius: '22px',
              overflow: 'hidden',
              backgroundColor: '#252B35',
              border: '2px solid rgba(213, 161, 109, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {coverDataUri ? (
              <img
                src={coverDataUri}
                width={216}
                height={276}
                style={{
                  width: '216px',
                  height: '276px',
                  objectFit: 'cover',
                }}
              />
            ) : (
              <div
                style={{
                  width: '216px',
                  height: '276px',
                  background: 'radial-gradient(circle at 30% 20%, #45372D 0%, #251E18 65%, #171310 100%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '16px',
                }}
              >
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 5.5C4 4.12 5.12 3 6.5 3H20V21H6.5C5.12 21 4 19.88 4 18.5V5.5Z"
                    stroke="#D5A16D"
                    strokeWidth="1.7"
                  />
                  <path d="M8 7.5H16M8 11.5H14" stroke="#E5DFD5" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
                <span style={{ fontSize: '15px', fontWeight: 700, color: '#D5A16D', letterSpacing: '0.08em' }}>
                  {preview?.totalPages ? `${preview.totalPages} PAGES` : 'SHAMELA ARCHIVE'}
                </span>
              </div>
            )}
          </div>
        </div>
      );
    } else if (resolvedEntity === 'daily') {
      const titleText = clampText(preview?.title || 'Daily Reflection', 52);
      const rawAr = (preview?.arabicText || '').trim();
      const arabicSnippet = rawAr ? clampText(rawAr, 160) : '';
      const arabicFontSize = arabicSnippet.length <= 70 ? 32 : 26;
      const quoteSnippet = clampText(preview?.quote || meta.description, 150);
      const insightSnippet = clampText(preview?.mentorInsight || '', 110);

      if (preview?.source) footerPills.push(clampText(preview.source, 32));
      if (preview?.dateKey) footerPills.push(preview.dateKey);
      footerPills.push('QurAI Reflection');
      ctaLabel = 'Reflect in QurApp';

      mainBody = (
        <div
          style={{
            width: `${contentWidth - 4}px`,
            borderRadius: '24px',
            backgroundColor: '#1E1915',
            border: '1.5px solid rgba(213, 161, 109, 0.36)',
            padding: '22px 0',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '1024px',
              borderBottom: '1px solid rgba(213, 161, 109, 0.18)',
              paddingBottom: '10px',
            }}
          >
            <span style={{ fontSize: '22px', fontWeight: 700, color: '#D5A16D' }}>
              {titleText}
            </span>
            <span style={{ fontSize: '18px', fontWeight: 600, color: '#B9B5AE' }}>
              {preview?.source || 'QurApp Daily'}
            </span>
          </div>

          {arabicSnippet && (
            <div
              style={{
                width: '1024px',
                display: 'flex',
                justifyContent: 'flex-end',
                textAlign: 'right',
                fontFamily: 'NotoNaskhArabic, NotoSansArabic',
                fontSize: `${arabicFontSize}px`,
                fontWeight: 700,
                lineHeight: 1.7,
                color: '#F3EEE6',
              }}
            >
              {arabicSnippet}
            </div>
          )}

          <div
            style={{
              width: '1024px',
              display: 'flex',
              fontSize: '20px',
              fontWeight: 600,
              lineHeight: 1.42,
              color: '#E5DFD5',
            }}
          >
            {`“${quoteSnippet}”`}
          </div>

          {insightSnippet && (
            <div
              style={{
                width: '1024px',
                display: 'flex',
                fontSize: '17px',
                fontWeight: 400,
                lineHeight: 1.4,
                color: '#D5A16D',
              }}
            >
              {insightSnippet}
            </div>
          )}
        </div>
      );
    } else if (resolvedEntity === 'donate') {
      const titleText = clampText(preview?.title || 'Support the QurApp Mission', 52);
      const subtitleText = clampText(
        preview?.subtitle ||
          'Keep the Holy Quran, authentic Hadith, and live Khatmah circles 100% ad-free and accessible globally.',
        140,
      );
      const totalUsd = preview?.totalUsd ?? 0;
      const goalUsd = preview?.goalUsd && preview.goalUsd > 0 ? preview.goalUsd : 7680;
      const pct = preview?.percentage ?? (totalUsd > 0 ? Math.min(100, Math.round((totalUsd / goalUsd) * 1000) / 10) : 0);
      const donors = preview?.donorCount ?? 0;
      const barWidth = Math.max(48, Math.round((Math.min(100, Math.max(5, pct || 8)) / 100) * 1024));

      footerPills.push('Sadaqah Jariyah');
      footerPills.push('100% Ad-Free');
      if (donors > 0) footerPills.push(`${donors} supporters`);
      ctaLabel = 'Support Mission';

      mainBody = (
        <div
          style={{
            width: `${contentWidth}px`,
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
          }}
        >
          <div
            style={{
              fontSize: '46px',
              fontWeight: 700,
              lineHeight: 1.18,
              color: '#F3EEE6',
              display: 'flex',
            }}
          >
            {titleText}
          </div>
          <div
            style={{
              fontSize: '21px',
              fontWeight: 400,
              lineHeight: 1.4,
              color: '#B9B5AE',
              display: 'flex',
            }}
          >
            {subtitleText}
          </div>

          <div
            style={{
              width: `${contentWidth - 4}px`,
              borderRadius: '20px',
              backgroundColor: '#1E1915',
              border: '1.5px solid rgba(213, 161, 109, 0.34)',
              padding: '20px 0',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '14px',
            }}
          >
            <div
              style={{
                width: '1024px',
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ fontSize: '22px', fontWeight: 700, color: '#D5A16D' }}>
                {totalUsd > 0
                  ? `$${Math.round(totalUsd).toLocaleString('en-US')} raised of $${Math.round(goalUsd).toLocaleString('en-US')} goal`
                  : 'Keep Authentic Islamic Knowledge Free'}
              </span>
              <span style={{ fontSize: '20px', fontWeight: 700, color: '#55C49A' }}>
                {pct > 0 ? `${pct}% funded` : 'Active Campaign'}
              </span>
            </div>

            <div
              style={{
                width: '1024px',
                height: '14px',
                borderRadius: '999px',
                backgroundColor: '#2B231C',
                display: 'flex',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${barWidth}px`,
                  height: '14px',
                  borderRadius: '999px',
                  background: 'linear-gradient(90deg, #B98A60 0%, #D5A16D 60%, #E7B45F 100%)',
                  display: 'flex',
                }}
              />
            </div>
          </div>
        </div>
      );
    } else {
      // Room / Room Session / Live Session / Event
      const rawTitle = preview?.title || meta.ogTitle;
      const title = clampText(rawTitle, 72);
      const subtitle = clampText(
        preview?.subtitle ||
          (preview?.isPrivate
            ? 'Private room invitation on QurApp. Tap to inspect and request access.'
            : 'Connect, recite, and learn in a spiritual Islamic community on QurApp.'),
        96,
      );
      const rtl = isRtlText(title);
      const hostName = clampText(preview?.host?.name || 'QurApp Community', 32);
      const titleFontSize = title.length > 52 ? 36 : title.length > 32 ? 42 : 48;
      const coverInitials = getInitials(title);
      const hostInitials = getInitials(hostName);
      const resolvedHostUri =
        hostAvatarDataUri || (preview?.host?.avatarUrl === preview?.photoUrl ? coverDataUri : null);

      if (preview && !preview.isPrivate) {
        if (preview.entityType === 'live_session' && typeof preview.participantCount === 'number') {
          footerPills.push(isLive ? `${preview.participantCount} listening` : `${preview.participantCount} joined`);
        } else if (typeof preview.memberCount === 'number' && preview.memberCount > 0) {
          footerPills.push(`${preview.memberCount} members`);
        } else if (preview.entityType === 'event' && typeof preview.attendeeCount === 'number' && preview.attendeeCount > 0) {
          footerPills.push(`${preview.attendeeCount} attending`);
        }
      }
      if (preview?.joinCode) footerPills.push(`Code: ${preview.joinCode}`);
      const eventDate = formatShortDate(preview?.startTime || preview?.scheduledAt || preview?.nextSessionAt);
      if (eventDate && footerPills.length < 2) footerPills.push(eventDate);

      ctaLabel =
        preview?.entityType === 'live_session' || isLive
          ? 'Join Live Session'
          : preview?.entityType === 'event'
            ? 'View Event Details'
            : 'View Room & Join';

      mainBody = (
        <div
          style={{
            display: 'flex',
            flexDirection: rtl ? 'row-reverse' : 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: `${contentWidth}px`,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: rtl ? 'flex-end' : 'flex-start',
              textAlign: rtl ? 'right' : 'left',
              width: '760px',
              gap: '14px',
            }}
          >
            <div
              style={{
                fontSize: `${titleFontSize}px`,
                fontWeight: 700,
                lineHeight: 1.24,
                color: '#F3EEE6',
                fontFamily: 'Manrope, NotoSansArabic',
                display: 'flex',
                width: '760px',
                justifyContent: rtl ? 'flex-end' : 'flex-start',
              }}
            >
              {title}
            </div>

            <div
              style={{
                fontSize: '21px',
                fontWeight: 400,
                lineHeight: 1.42,
                color: '#B9B5AE',
                fontFamily: isRtlText(subtitle) ? 'NotoSansArabic, Manrope' : 'Manrope, NotoSansArabic',
                display: 'flex',
                width: '760px',
                justifyContent: rtl ? 'flex-end' : 'flex-start',
              }}
            >
              {subtitle}
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: rtl ? 'row-reverse' : 'row',
                alignItems: 'center',
                gap: '12px',
                marginTop: '6px',
              }}
            >
              {resolvedHostUri ? (
                <img
                  src={resolvedHostUri}
                  width={46}
                  height={46}
                  style={{
                    width: '46px',
                    height: '46px',
                    borderRadius: '999px',
                    objectFit: 'cover',
                    border: '2px solid rgba(213, 161, 109, 0.7)',
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '46px',
                    height: '46px',
                    borderRadius: '999px',
                    backgroundColor: '#382E27',
                    border: '2px solid rgba(213, 161, 109, 0.65)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '18px',
                    fontWeight: 700,
                    color: '#D5A16D',
                  }}
                >
                  {hostInitials}
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                <span style={{ fontSize: '12px', fontWeight: 400, color: '#8F9299', letterSpacing: '0.06em' }}>
                  HOSTED BY
                </span>
                <span
                  style={{
                    fontSize: '20px',
                    fontWeight: 700,
                    color: '#E5DFD5',
                    fontFamily: isRtlText(hostName) ? 'NotoSansArabic, Manrope' : 'Manrope, NotoSansArabic',
                  }}
                >
                  {hostName}
                </span>
              </div>
            </div>
          </div>

          <div
            style={{
              width: '276px',
              height: '276px',
              borderRadius: '34px',
              padding: '8px',
              backgroundColor: '#241D17',
              border: '2px solid rgba(213, 161, 109, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {coverDataUri ? (
              <img
                src={coverDataUri}
                width={256}
                height={256}
                style={{
                  width: '256px',
                  height: '256px',
                  borderRadius: '26px',
                  objectFit: 'cover',
                }}
              />
            ) : (
              <div
                style={{
                  width: '256px',
                  height: '256px',
                  borderRadius: '26px',
                  background: 'radial-gradient(circle at 30% 25%, #45372D 0%, #2B221B 65%, #1B1511 100%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                  border: '1px solid rgba(213, 161, 109, 0.25)',
                }}
              >
                <span style={{ fontSize: '74px', fontWeight: 700, color: '#D5A16D', letterSpacing: '0.04em' }}>
                  {coverInitials}
                </span>
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#B9B5AE', letterSpacing: '0.08em' }}>
                  QURAPP SANCTUARY
                </span>
              </div>
            )}
          </div>
        </div>
      );
    }

    const imageResponse = new ImageResponse(
      (
        <div
          style={{
            width: '1200px',
            height: '630px',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: '#141210',
            backgroundImage:
              'radial-gradient(circle at 86% 24%, rgba(213, 161, 109, 0.20) 0%, rgba(20, 18, 16, 0) 54%), linear-gradient(145deg, #141210 0%, #1C1713 55%, #241D17 100%)',
            fontFamily: 'Manrope, NotoSansArabic',
            color: '#F3EEE6',
          }}
        >
          {/* Top bronze accent strip */}
          <div
            style={{
              width: '1200px',
              height: '6px',
              background: 'linear-gradient(90deg, #9E6B3B 0%, #D5A16D 50%, #F0D2A9 100%)',
              display: 'flex',
            }}
          />

          {/* Padded Inner Canvas */}
          <div
            style={{
              width: `${contentWidth}px`,
              height: '560px',
              marginTop: '32px',
              marginLeft: '52px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {renderHeader()}
            {mainBody}
            {renderFooter(footerPills, ctaLabel)}
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        fonts,
      },
    );

    const pngBuffer = Buffer.from(await imageResponse.arrayBuffer());
    const isImmutableScripture = effectiveKind === 'quran';
    res.setHeader(
      'Cache-Control',
      isLive
        ? 'public, s-maxage=60, stale-while-revalidate=300'
        : isImmutableScripture
          ? 'public, s-maxage=3600, stale-while-revalidate=86400'
          : 'public, s-maxage=300, stale-while-revalidate=3600',
    );
    res.setHeader('Content-Type', 'image/png');
    return res.status(200).send(pngBuffer);
  } catch (err) {
    console.error('OG image generation error:', err);
    return res.redirect(302, 'https://qurapp.com/og-image.png');
  }
}
