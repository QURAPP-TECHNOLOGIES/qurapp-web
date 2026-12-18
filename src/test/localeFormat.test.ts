import { describe, expect, it } from "vitest";
import { translations } from "@/i18n/translations";
import { languages } from "@/i18n/types";
import {
  formatCompactNumber,
  formatLocaleCurrency,
  formatLocaleDate,
  formatLocaleDateTime,
  formatLocaleNumber,
  formatRelativeTime,
  isolateBidi,
  selectPluralRule,
  toBcp47Locale,
  withLtrMark,
  withRtlMark,
} from "@/lib/localeFormat";

function collectLeafPaths(obj: Record<string, unknown>, prefix = ""): string[] {
  const paths: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const nextPath = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      paths.push(...collectLeafPaths(value as Record<string, unknown>, nextPath));
    } else {
      paths.push(nextPath);
    }
  }
  return paths.sort();
}

function getValueByPath(obj: Record<string, unknown>, dottedPath: string): unknown {
  let cursor: unknown = obj;
  for (const segment of dottedPath.split(".")) {
    if (cursor === null || typeof cursor !== "object") return undefined;
    cursor = (cursor as Record<string, unknown>)[segment];
  }
  return cursor;
}

describe("locale formatting, bidi safety, CLDR plurals, and 15-language parity", () => {
  it("maps all 15 supported languages to BCP-47 locale tags", () => {
    expect(languages).toHaveLength(15);
    for (const lang of languages) {
      expect(toBcp47Locale(lang.code)).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
    }
  });

  it("formats dates, numbers, compact metrics, currencies, and relative timestamps cleanly", () => {
    const sampleDate = "2026-06-15T10:30:00.000Z";
    const now = new Date("2026-06-15T12:30:00.000Z");

    expect(formatLocaleDate(sampleDate, "en")).toContain("2026");
    expect(formatLocaleDate(sampleDate, "ar").length).toBeGreaterThan(3);
    expect(formatLocaleDateTime(sampleDate, "fr").length).toBeGreaterThan(5);
    expect(formatLocaleDate("invalid-date", "en")).toBe("—");
    expect(formatLocaleDateTime("invalid-date", "ar")).toBe("—");

    expect(formatLocaleNumber(18240, "en")).toBe("18,240");
    expect(formatCompactNumber(45200, "en")).toContain("K");
    expect(formatLocaleCurrency(1250, "USD", "en")).toContain("$");

    expect(formatRelativeTime(sampleDate, "en", now)).toContain("2");
    expect(formatRelativeTime("invalid-date", "en", now)).toBe("—");
  });

  it("resolves all 6 Arabic CLDR plural rules", () => {
    expect(selectPluralRule(0, "ar")).toBe("zero");
    expect(selectPluralRule(1, "ar")).toBe("one");
    expect(selectPluralRule(2, "ar")).toBe("two");
    expect(selectPluralRule(5, "ar")).toBe("few");
    expect(selectPluralRule(15, "ar")).toBe("many");
    expect(selectPluralRule(100, "ar")).toBe("other");
  });

  it("applies Unicode bidi isolates and directional marks without inverting strings", () => {
    expect(isolateBidi("admin@qurapp.org", "ltr")).toBe("\u2066admin@qurapp.org\u2069");
    expect(isolateBidi("مستخدم", "rtl")).toBe("\u2067مستخدم\u2069");
    expect(isolateBidi("mixed")).toBe("\u2068mixed\u2069");
    expect(isolateBidi("")).toBe("");
    expect(withLtrMark("+123")).toBe("\u200E+123\u200E");
    expect(withRtlMark("مرحبا")).toBe("\u200Fمرحبا\u200F");
  });

  it("maintains full dashboard translation parity across all 15 languages", () => {
    const englishRecord = translations.en.dashboard as unknown as Record<string, unknown>;
    const expectedKeys = collectLeafPaths(englishRecord);
    expect(expectedKeys.length).toBeGreaterThan(80);

    for (const lang of languages) {
      const targetRecord = translations[lang.code].dashboard as unknown as Record<string, unknown>;
      expect(collectLeafPaths(targetRecord)).toEqual(expectedKeys);
      for (const path of expectedKeys) {
        const val = getValueByPath(targetRecord, path);
        expect(typeof val).toBe("string");
        expect(String(val).trim().length).toBeGreaterThan(0);
      }
    }
  });
});
