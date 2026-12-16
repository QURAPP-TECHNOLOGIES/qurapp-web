import type { Language } from "@/i18n/types";

export const CANONICAL_WEB_ORIGIN = "https://qurapp.com";
export const ANDROID_PACKAGE_NAME = "com.qurapp.qurapp";

export type ClientPlatform = "ios" | "android" | "desktop";

export function getIosAppStoreUrl(): string {
  const configured = import.meta.env.VITE_IOS_APP_STORE_URL;
  return (configured && String(configured).trim()) ||
    "https://apps.apple.com/search?term=QurApp";
}

export function getAndroidPlayStoreUrl(): string {
  const configured = import.meta.env.VITE_ANDROID_PLAY_STORE_URL;
  return (configured && String(configured).trim()) ||
    `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE_NAME}`;
}

export function detectClientPlatform(userAgent?: string): ClientPlatform {
  const ua =
    userAgent ??
    (typeof navigator !== "undefined" ? navigator.userAgent : "");
  const lower = ua.toLowerCase();

  if (/android/.test(lower)) {
    return "android";
  }

  if (/iphone|ipad|ipod/.test(lower)) {
    return "ios";
  }

  // Detect iPadOS 13+ reporting Macintosh desktop UA with touch points.
  if (
    typeof navigator !== "undefined" &&
    /macintosh/.test(lower) &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1
  ) {
    return "ios";
  }

  return "desktop";
}

export function buildAppDeepLink(path: string, query?: string): string {
  const trimmedPath = path.replace(/^\/+/, "");
  const customSchemePath = trimmedPath.startsWith("@")
    ? `u/${trimmedPath.slice(1)}`
    : trimmedPath;
  const normalizedQuery = query
    ? query.startsWith("?")
      ? query
      : `?${query}`
    : "";
  return `qurapp://${customSchemePath}${normalizedQuery}`;
}

export function buildCanonicalWebUrl(path: string, query?: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const normalizedQuery = query
    ? query.startsWith("?")
      ? query
      : `?${query}`
    : "";
  return `${CANONICAL_WEB_ORIGIN}${normalizedPath}${normalizedQuery}`;
}

export const LANGUAGE_TO_OG_LOCALE: Record<Language, string> = {
  en: "en_US",
  ar: "ar_SA",
  fr: "fr_FR",
  id: "id_ID",
  ur: "ur_PK",
  tr: "tr_TR",
  ms: "ms_MY",
  bn: "bn_BD",
  fa: "fa_IR",
  es: "es_ES",
  de: "de_DE",
  ru: "ru_RU",
  zh: "zh_CN",
  ja: "ja_JP",
  hi: "hi_IN",
};
