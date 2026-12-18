import type { Language } from "@/i18n/types";

const BCP47_LOCALE_MAP: Record<Language, string> = {
  en: "en-US",
  ar: "ar-SA",
  fr: "fr-FR",
  id: "id-ID",
  ur: "ur-PK",
  tr: "tr-TR",
  ms: "ms-MY",
  bn: "bn-BD",
  fa: "fa-IR",
  es: "es-ES",
  de: "de-DE",
  ru: "ru-RU",
  zh: "zh-CN",
  ja: "ja-JP",
  hi: "hi-IN",
};

/** Maps a QurApp Language code to its BCP-47 locale tag for `Intl` APIs. */
export function toBcp47Locale(lang: Language): string {
  return BCP47_LOCALE_MAP[lang] || "en-US";
}

function toValidDate(input: Date | string | number): Date | null {
  const date = input instanceof Date ? input : new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Formats a date using `Intl.DateTimeFormat` aligned with the active language. */
export function formatLocaleDate(
  input: Date | string | number,
  lang: Language,
  options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
  },
): string {
  const date = toValidDate(input);
  if (!date) return "—";
  return new Intl.DateTimeFormat(toBcp47Locale(lang), options).format(date);
}

/** Formats a date + time using `Intl.DateTimeFormat`. */
export function formatLocaleDateTime(
  input: Date | string | number,
  lang: Language,
  options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  },
): string {
  const date = toValidDate(input);
  if (!date) return "—";
  return new Intl.DateTimeFormat(toBcp47Locale(lang), options).format(date);
}

/** Formats a standard number using `Intl.NumberFormat`. */
export function formatLocaleNumber(
  value: number,
  lang: Language,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(toBcp47Locale(lang), options).format(value);
}

/** Formats large metrics into compact localized notation (e.g., `45.2K`, `1.2M`). */
export function formatCompactNumber(value: number, lang: Language): string {
  return new Intl.NumberFormat(toBcp47Locale(lang), {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

/** Formats currency values using `Intl.NumberFormat`. */
export function formatLocaleCurrency(
  amount: number,
  currency: string,
  lang: Language,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(toBcp47Locale(lang), {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
    ...options,
  }).format(amount);
}

/** Formats a relative timestamp (e.g., "2 minutes ago" / "منذ دقيقتين") using `Intl.RelativeTimeFormat`. */
export function formatRelativeTime(
  input: Date | string | number,
  lang: Language,
  now: Date = new Date(),
): string {
  const date = toValidDate(input);
  if (!date) return "—";

  const diffSeconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const rtf = new Intl.RelativeTimeFormat(toBcp47Locale(lang), { numeric: "auto" });

  if (absSeconds < 60) {
    return rtf.format(diffSeconds, "second");
  }
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) {
    return rtf.format(diffMinutes, "minute");
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, "hour");
  }
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 30) {
    return rtf.format(diffDays, "day");
  }
  const diffMonths = Math.round(diffDays / 30);
  if (Math.abs(diffMonths) < 12) {
    return rtf.format(diffMonths, "month");
  }
  const diffYears = Math.round(diffDays / 365);
  return rtf.format(diffYears, "year");
}

/** Resolves the CLDR plural category (`zero`, `one`, `two`, `few`, `many`, `other`) via `Intl.PluralRules`. */
export function selectPluralRule(
  count: number,
  lang: Language,
): Intl.LDMLPluralRule {
  return new Intl.PluralRules(toBcp47Locale(lang)).select(count);
}

/** Wraps mixed-direction text in Unicode bidi isolate characters (`FSI`/`LRI`/`RLI` ... `PDI`) to prevent punctuation inversion. */
export function isolateBidi(
  text: string,
  dir: "ltr" | "rtl" | "auto" = "auto",
): string {
  if (!text) return "";
  const open = dir === "ltr" ? "\u2066" : dir === "rtl" ? "\u2067" : "\u2068";
  return `${open}${text}\u2069`;
}

/** Appends a Left-to-Right Mark (`\u200E`) for LTR handles/codes inside RTL strings. */
export function withLtrMark(text: string): string {
  return `\u200E${text}\u200E`;
}

/** Appends a Right-to-Left Mark (`\u200F`) for RTL segments inside LTR strings. */
export function withRtlMark(text: string): string {
  return `\u200F${text}\u200F`;
}
