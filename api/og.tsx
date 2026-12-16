import React from 'react';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ImageResponse } from '@vercel/og';
import {
  buildSocialMeta,
  formatRoomTypeLabel,
  formatShortDate,
  isAllowedImageUrl,
  isRtlText,
  parseShareKind,
  resolveSharePreview,
  sanitizeIdParam,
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
  const [manropeRegular, manropeBold, arabicRegular, arabicBold] =
    await Promise.all([
      fs.readFile(path.join(fontDir, 'Manrope-Regular.ttf')),
      fs.readFile(path.join(fontDir, 'Manrope-Bold.ttf')),
      fs.readFile(path.join(fontDir, 'NotoSansArabic-Regular.ttf')),
      fs.readFile(path.join(fontDir, 'NotoSansArabic-Bold.ttf')),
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
      data: toArrayBuffer(arabicRegular),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'NotoSansArabic',
      data: toArrayBuffer(arabicBold),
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
  return `${clean.slice(0, maxChars - 1).trimEnd()}…`;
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const kind = parseShareKind(req.query.kind);
    const id = sanitizeIdParam(req.query.id);
    const sessionId = sanitizeIdParam(req.query.sessionId) || undefined;

    const [fonts, resolved] = await Promise.all([
      loadBundledFonts(),
      resolveSharePreview(kind, id, sessionId),
    ]);

    const preview = resolved.preview;
    const meta = buildSocialMeta(
      preview,
      resolved.effectiveKind,
      id,
      sessionId,
    );

    const [coverDataUri, hostAvatarDataUri] = await Promise.all([
      fetchSafeDataUri(preview?.photoUrl),
      preview?.host?.avatarUrl && preview.host.avatarUrl !== preview.photoUrl
        ? fetchSafeDataUri(preview.host.avatarUrl)
        : Promise.resolve(null),
    ]);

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
    const isLive = Boolean(preview?.isLiveNow);
    const isEnded = String(preview?.status || '').toLowerCase() === 'ended';

    const badgeText = preview
      ? preview.entityType === 'live_session'
        ? isLive
          ? 'LIVE NOW'
          : isEnded
            ? 'SESSION ENDED'
            : 'SCHEDULED LIVE'
        : preview.entityType === 'event'
          ? isLive
            ? 'LIVE EVENT'
            : 'QURAPP EVENT'
          : formatRoomTypeLabel(preview.roomType, preview.isLiveNow)
      : meta.badgeLabel;

    const badgeAccent = isLive
      ? '#FF5A5F'
      : preview?.roomType?.toUpperCase() === 'KHATMAH'
        ? '#55C49A'
        : '#D5A16D';

    const badgeBg = isLive
      ? 'rgba(255, 90, 95, 0.16)'
      : preview?.roomType?.toUpperCase() === 'KHATMAH'
        ? 'rgba(85, 196, 154, 0.14)'
        : 'rgba(213, 161, 109, 0.14)';

    const statPills: string[] = [];
    if (preview && !preview.isPrivate) {
      if (
        preview.entityType === 'live_session' &&
        typeof preview.participantCount === 'number'
      ) {
        statPills.push(
          isLive
            ? `${preview.participantCount} listening`
            : `${preview.participantCount} joined`,
        );
      } else if (
        typeof preview.memberCount === 'number' &&
        preview.memberCount > 0
      ) {
        statPills.push(`${preview.memberCount} members`);
      } else if (
        preview.entityType === 'event' &&
        typeof preview.attendeeCount === 'number' &&
        preview.attendeeCount > 0
      ) {
        statPills.push(`${preview.attendeeCount} attending`);
      }
    }
    if (preview?.joinCode) {
      statPills.push(`Code: ${preview.joinCode}`);
    }
    const eventDate = formatShortDate(preview?.startTime || preview?.scheduledAt || preview?.nextSessionAt);
    if (eventDate && statPills.length < 2) {
      statPills.push(eventDate);
    }

    const ctaLabel =
      preview?.entityType === 'live_session' || isLive
        ? 'Join Live Session'
        : preview?.entityType === 'event'
          ? 'View Event Details'
          : 'View Room & Join';

    const titleFontSize = title.length > 52 ? 36 : title.length > 32 ? 42 : 48;
    const coverInitials = getInitials(title);
    const hostInitials = getInitials(hostName);
    const resolvedHostUri = hostAvatarDataUri || (preview?.host?.avatarUrl === preview?.photoUrl ? coverDataUri : null);

    // Fixed inner content width (1200 - 52*2 padding = 1096px) prevents Yoga/Satori edge clipping
    const contentWidth = 1096;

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

          {/* Padded Inner Canvas: 1200 - 104 = 1096w, 624 - 64 = 560h */}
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

          {/* Header row: Brand lockup + Dynamic Type/Status Badge */}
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
                    <path d="M508.5 481.9 C498.2 481.1 491.9 475.7 483.3 470.1 C469.8 461.1 452.1 452.2 442.0 439.4 C443.0 427.8 451.3 420.6 457.8 411.2 C465.5 400.1 471.7 387.8 477.2 375.6 C493.8 338.4 495.5 299.3 492.0 259.5 C488.2 217.4 464.6 172.0 435.0 142.4 C408.7 116.0 376.9 96.9 340.4 88.0 C205.4 54.9 67.7 180.4 86.2 318.2 C96.0 390.8 138.5 459.3 206.7 489.8 C229.5 500.0 255.6 506.5 280.5 502.9 C294.6 482.5 277.9 460.9 261.2 448.3 C223.6 419.9 187.6 394.0 141.0 382.4 C197.2 358.4 246.5 414.1 289.5 439.9 C302.4 435.6 314.1 423.7 325.2 415.5 C356.2 392.7 401.8 365.6 441.0 382.4 C395.0 392.2 353.4 419.3 317.5 448.8 C302.1 461.5 283.8 481.5 297.5 501.9 C320.1 505.1 346.0 494.4 366.0 484.4 C377.1 478.9 387.2 471.2 399.5 469.9 C432.1 490.1 459.6 523.2 498.1 532.4 C509.3 535.1 522.0 534.6 533.4 532.7 C543.4 531.1 555.7 527.4 562.8 537.6 C570.0 547.9 565.1 562.0 559.3 571.6 C547.3 591.6 527.7 609.9 504.2 614.6 C463.8 622.7 428.6 590.6 397.5 569.9 C384.9 570.5 373.1 575.8 361.0 579.4 C344.4 584.3 326.7 588.4 309.4 589.8 C232.6 596.2 155.9 570.4 99.6 516.9 C43.8 463.9 3.4 388.2 0.1 310.4 C-6.2 161.3 104.1 24.3 252.7 3.1 C285.4 -1.6 318.7 -1.1 351.2 5.2 C375.7 10.0 399.7 18.5 422.0 29.4 C522.4 78.6 577.0 188.7 577.0 297.4 C577.0 346.7 563.7 399.0 538.3 441.6 C530.3 455.0 522.0 473.4 508.5 481.9 Z"/>
                    <path d="M290.5 382.9 C302.1 375.2 312.1 365.6 324.4 358.8 C358.2 339.9 399.5 331.2 437.0 343.4 C422.8 348.2 408.4 351.6 394.7 358.1 C356.8 376.1 323.7 402.3 291.5 428.9 C272.8 417.6 256.5 400.8 238.3 388.1 C219.1 374.7 198.7 362.5 177.0 353.5 C166.9 349.3 156.2 346.8 146.0 343.4 C184.2 332.4 225.2 338.8 259.3 359.1 C270.7 365.9 280.4 374.5 290.5 382.9 Z"/>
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

          {/* Main Content Row */}
          <div
            style={{
              display: 'flex',
              flexDirection: rtl ? 'row-reverse' : 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: `${contentWidth}px`,
            }}
          >
            {/* Text Column */}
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

              {/* Host Row */}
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
                  <span style={{ fontSize: '20px', fontWeight: 700, color: '#E5DFD5', fontFamily: isRtlText(hostName) ? 'NotoSansArabic, Manrope' : 'Manrope, NotoSansArabic' }}>
                    {hostName}
                  </span>
                </div>
              </div>
            </div>

            {/* Cover / Profile Photo Visual Column */}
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
                    background:
                      'radial-gradient(circle at 30% 25%, #45372D 0%, #2B221B 65%, #1B1511 100%)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    border: '1px solid rgba(213, 161, 109, 0.25)',
                  }}
                >
                  <span
                    style={{
                      fontSize: '74px',
                      fontWeight: 700,
                      color: '#D5A16D',
                      letterSpacing: '0.04em',
                    }}
                  >
                    {coverInitials}
                  </span>
                  <span
                    style={{
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#B9B5AE',
                      letterSpacing: '0.08em',
                    }}
                  >
                    QURAPP SANCTUARY
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Footer Row */}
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
              {statPills.map((pill) => (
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
    res.setHeader(
      'Cache-Control',
      isLive
        ? 'public, s-maxage=60, stale-while-revalidate=300'
        : 'public, s-maxage=300, stale-while-revalidate=3600',
    );
    res.setHeader('Content-Type', 'image/png');
    return res.status(200).send(pngBuffer);
  } catch (err) {
    console.error('OG image generation error:', err);
    return res.redirect(302, 'https://qurapp.com/og-image.png');
  }
}
