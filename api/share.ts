import fs from 'node:fs/promises';
import path from 'node:path';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  ANDROID_PACKAGE_NAME,
  buildSocialMeta,
  CANONICAL_ORIGIN,
  escapeHtml,
  parseShareKind,
  resolveSharePreview,
  safeSerializeJsonForScript,
  sanitizeIdParam,
  type SocialMetaBundle,
} from './_lib/sharePreview.js';

let cachedTemplateHtml: string | null = null;
let cachedTemplateExpiresAt = 0;

function stripExistingSocialAndTitleTags(html: string): string {
  return html
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<link\s+rel=["']canonical["'][^>]*>/gi, '')
    .replace(
      /<meta\s+(?:name|property)=["'](?:title|description|robots|og:[^"']+|video:[^"']+|twitter:[^"']+|al:[^"']+|apple-itunes-app)["'][^>]*>/gi,
      '',
    );
}

function buildMetaTagsBlock(
  meta: SocialMetaBundle,
  notFound: boolean,
): string {
  const titleEsc = escapeHtml(meta.title);
  const ogTitleEsc = escapeHtml(meta.ogTitle);
  const descEsc = escapeHtml(meta.description);
  const imgEsc = escapeHtml(meta.ogImageUrl);
  const urlEsc = escapeHtml(meta.canonicalUrl);
  const deepEsc = escapeHtml(meta.deepLinkUrl);
  const typeEsc = escapeHtml(meta.ogType);

  const tags = [
    `<title>${titleEsc}</title>`,
    `<meta name="title" content="${titleEsc}" />`,
    `<meta name="description" content="${descEsc}" />`,
    `<meta name="robots" content="${notFound ? 'noindex, follow' : 'index, follow'}" />`,
    `<link rel="canonical" href="${urlEsc}" />`,
    `<meta property="og:type" content="${typeEsc}" />`,
    `<meta property="og:url" content="${urlEsc}" />`,
    `<meta property="og:title" content="${ogTitleEsc}" />`,
    `<meta property="og:description" content="${descEsc}" />`,
    `<meta property="og:image" content="${imgEsc}" />`,
    `<meta property="og:image:secure_url" content="${imgEsc}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${ogTitleEsc}" />`,
  ];

  if (meta.ogAlternateImageUrl) {
    const altEsc = escapeHtml(meta.ogAlternateImageUrl);
    const altTypeEsc = escapeHtml(meta.ogAlternateImageType || 'image/jpeg');
    tags.push(
      `<meta property="og:image" content="${altEsc}" />`,
      `<meta property="og:image:secure_url" content="${altEsc}" />`,
      `<meta property="og:image:type" content="${altTypeEsc}" />`,
      `<meta property="og:image:width" content="${meta.ogAlternateImageWidth || 540}" />`,
      `<meta property="og:image:height" content="${meta.ogAlternateImageHeight || 960}" />`,
      `<meta property="og:image:alt" content="${ogTitleEsc}" />`,
    );
  }

  if (meta.ogVideoUrl) {
    const vidEsc = escapeHtml(meta.ogVideoUrl);
    const vidTypeEsc = escapeHtml(meta.ogVideoType || 'video/mp4');
    tags.push(
      `<meta property="og:video" content="${vidEsc}" />`,
      `<meta property="og:video:url" content="${vidEsc}" />`,
      `<meta property="og:video:secure_url" content="${vidEsc}" />`,
      `<meta property="og:video:type" content="${vidTypeEsc}" />`,
      `<meta property="og:video:width" content="${meta.ogVideoWidth || 1080}" />`,
      `<meta property="og:video:height" content="${meta.ogVideoHeight || 1920}" />`,
    );
    if (meta.ogVideoDurationSec && meta.ogVideoDurationSec > 0) {
      tags.push(`<meta property="video:duration" content="${meta.ogVideoDurationSec}" />`);
    }
  }

  tags.push(
    `<meta property="og:site_name" content="QurApp" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:url" content="${urlEsc}" />`,
    `<meta name="twitter:title" content="${ogTitleEsc}" />`,
    `<meta name="twitter:description" content="${descEsc}" />`,
    `<meta name="twitter:image" content="${imgEsc}" />`,
    `<meta name="twitter:image:alt" content="${ogTitleEsc}" />`,
    `<meta property="al:ios:url" content="${deepEsc}" />`,
    `<meta property="al:ios:app_name" content="QurApp" />`,
    `<meta property="al:android:url" content="${deepEsc}" />`,
    `<meta property="al:android:package" content="${ANDROID_PACKAGE_NAME}" />`,
    `<meta property="al:android:app_name" content="QurApp" />`,
  );

  return tags.join('\n    ');
}

function buildMinimalFallbackDocument(
  metaBlock: string,
  bootstrapScript: string,
  meta: SocialMetaBundle,
): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light dark" />
    ${metaBlock}
    ${bootstrapScript}
    <style>
      :root {
        color-scheme: light dark;
        --bg: #F9F6F1;
        --card: #FCFBF9;
        --border: #E5DED4;
        --fg: #423024;
        --muted: #847061;
        --accent: #825331;
        --accent-fg: #FCFBF9;
      }
      @media (prefers-color-scheme: dark) {
        :root {
          --bg: #0D162A;
          --card: #1A273D;
          --border: #2C3A50;
          --fg: #F5F3EF;
          --muted: #A5B0C0;
          --accent: #A66B3F;
          --accent-fg: #F9F6F1;
        }
      }
      * { box-sizing: border-box; }
      body {
        background: var(--bg);
        color: var(--fg);
        font-family: system-ui, -apple-system, sans-serif;
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100dvh;
        margin: 0;
        padding: 24px;
      }
      main {
        max-width: 520px;
        width: 100%;
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 20px;
        padding: 28px;
        text-align: center;
      }
      .badge {
        font-size: 12px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--accent);
        font-weight: 700;
        margin: 0 0 12px;
      }
      h1 { font-size: clamp(1.25rem, 1rem + 0.8vw, 1.5rem); line-height: 1.35; margin: 0 0 12px; }
      p.desc { font-size: 14px; line-height: 1.55; color: var(--muted); margin: 0 0 24px; }
      a.cta {
        display: inline-block;
        background: var(--accent);
        color: var(--accent-fg);
        font-weight: 700;
        padding: 12px 24px;
        border-radius: 12px;
        text-decoration: none;
        min-height: 44px;
      }
    </style>
  </head>
  <body>
    <main>
      <p class="badge">${escapeHtml(meta.badgeLabel)}</p>
      <h1 dir="auto">${escapeHtml(meta.ogTitle)}</h1>
      <p class="desc" dir="auto">${escapeHtml(meta.description)}</p>
      <a class="cta" href="${escapeHtml(meta.deepLinkUrl)}">Open in QurApp</a>
    </main>
  </body>
</html>`;
}

const ALLOWED_TEMPLATE_HOSTS = new Set([
  'qurapp.com',
  'www.qurapp.com',
  'app.qurapp.com',
  'staging.qurapp.com',
]);

function resolveSafeTemplateOrigin(req: VercelRequest): string {
  const rawHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const candidateHost = rawHeader
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '');

  const vercelHost = (process.env.VERCEL_URL || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0];

  if (
    candidateHost &&
    (ALLOWED_TEMPLATE_HOSTS.has(candidateHost) ||
      (vercelHost.length > 0 && candidateHost === vercelHost))
  ) {
    return `https://${candidateHost}`;
  }
  return CANONICAL_ORIGIN;
}

function isProductionSpaHtml(html: string): boolean {
  return html.includes('<div id="root">') && !html.includes('/src/main.tsx');
}

async function loadSpaTemplateHtml(reqOrigin: string): Promise<string | null> {
  const now = Date.now();
  if (cachedTemplateHtml && now < cachedTemplateExpiresAt) {
    return cachedTemplateHtml;
  }

  // 1. Local built dist/index.html when bundled/tested
  const localCandidates = [path.join(process.cwd(), 'dist', 'index.html')];
  for (const candidate of localCandidates) {
    try {
      const content = await fs.readFile(candidate, 'utf8');
      if (isProductionSpaHtml(content)) {
        cachedTemplateHtml = content;
        cachedTemplateExpiresAt = now + 5 * 60 * 1000;
        return content;
      }
    } catch {
      // Try next source
    }
  }

  // 2. Fetch static /index.html directly from verified deployment origin
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${reqOrigin}/index.html`, {
      headers: { Accept: 'text/html' },
      signal: controller.signal,
    });
    if (res.ok) {
      const text = await res.text();
      if (isProductionSpaHtml(text)) {
        cachedTemplateHtml = text;
        cachedTemplateExpiresAt = now + 5 * 60 * 1000;
        return text;
      }
    }
  } catch {
    // Fallback below
  } finally {
    clearTimeout(timer);
  }

  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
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

  const reqOrigin = resolveSafeTemplateOrigin(req);

  const requestedPath = typeof req.url === 'string' && !req.url.startsWith('/api/')
    ? req.url.split('?')[0]
    : undefined;

  const resolveOpts = { sessionId, ayah, book, number, duaId, page, token, circleId, inviterId };
  const resolved = await resolveSharePreview(kind, id, resolveOpts);
  const meta = buildSocialMeta(
    resolved.preview,
    resolved.effectiveKind,
    id,
    resolveOpts,
    requestedPath,
  );

  const metaBlock = buildMetaTagsBlock(meta, resolved.notFound);
  const bootstrapPayload = {
    preview: resolved.preview,
    effectiveKind: resolved.effectiveKind,
    requestedId: id,
    requestedSessionId: sessionId || null,
    requestedAyah: ayah || null,
    requestedBook: book || null,
    requestedNumber: number || null,
    requestedDuaId: duaId || null,
    requestedPage: page || null,
    notFound: resolved.notFound,
    resolvedAt: new Date().toISOString(),
  };
  const bootstrapScript = `<script>window.__QURAPP_PREVIEW__=${safeSerializeJsonForScript(bootstrapPayload)};</script>`;

  const baseHtml = await loadSpaTemplateHtml(reqOrigin);
  let outputHtml: string;
  if (baseHtml && baseHtml.includes('</head>')) {
    const cleaned = stripExistingSocialAndTitleTags(baseHtml);
    outputHtml = cleaned.replace(
      '</head>',
      `    ${metaBlock}\n    ${bootstrapScript}\n  </head>`,
    );
  } else {
    outputHtml = buildMinimalFallbackDocument(metaBlock, bootstrapScript, meta);
  }

  const isLive = resolved.preview?.isLiveNow || resolved.effectiveKind === 'live';
  const isLongCacheEntity =
    resolved.effectiveKind === 'quran' ||
    resolved.effectiveKind === 'hadith' ||
    resolved.effectiveKind === 'dua' ||
    resolved.effectiveKind === 'book' ||
    resolved.effectiveKind === 'daily';
  res.setHeader(
    'Cache-Control',
    isLive
      ? 'public, s-maxage=15, stale-while-revalidate=120'
      : isLongCacheEntity
        ? 'public, s-maxage=3600, stale-while-revalidate=86400'
        : 'public, s-maxage=60, stale-while-revalidate=300',
  );
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(outputHtml);
}
