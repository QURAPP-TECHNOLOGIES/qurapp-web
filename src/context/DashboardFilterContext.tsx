import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "react-router-dom";
import type { Language } from "@/i18n/types";

export type DashboardDateRange = "24h" | "7d" | "30d" | "90d" | "1y";
export type DashboardCompareMode = "none" | "prev_period" | "prev_year";
export type DashboardPlatformFilter = "all" | "ios" | "android" | "web" | "desktop";
export type DashboardEnvFilter = "production" | "staging";
export type DashboardLocaleFilter = "all" | Language;

export interface DashboardFiltersState {
  range: DashboardDateRange;
  compare: DashboardCompareMode;
  locale: DashboardLocaleFilter;
  platform: DashboardPlatformFilter;
  env: DashboardEnvFilter;
}

const DEFAULT_FILTERS: DashboardFiltersState = {
  range: "30d",
  compare: "prev_period",
  locale: "all",
  platform: "all",
  env: "production",
};

const VALID_RANGES = new Set<DashboardDateRange>(["24h", "7d", "30d", "90d", "1y"]);
const VALID_COMPARES = new Set<DashboardCompareMode>(["none", "prev_period", "prev_year"]);
const VALID_PLATFORMS = new Set<DashboardPlatformFilter>([
  "all",
  "ios",
  "android",
  "web",
  "desktop",
]);
const VALID_ENVS = new Set<DashboardEnvFilter>(["production", "staging"]);
const VALID_LOCALES = new Set<DashboardLocaleFilter>([
  "all",
  "en",
  "ar",
  "fr",
  "id",
  "ur",
  "tr",
  "ms",
  "bn",
  "fa",
  "es",
  "de",
  "ru",
  "zh",
  "ja",
  "hi",
]);

interface DashboardFilterContextValue {
  filters: DashboardFiltersState;
  activeFilterCount: number;
  setRange: (range: DashboardDateRange) => void;
  setCompare: (compare: DashboardCompareMode) => void;
  setLocale: (locale: DashboardLocaleFilter) => void;
  setPlatform: (platform: DashboardPlatformFilter) => void;
  setEnv: (env: DashboardEnvFilter) => void;
  resetFilters: () => void;
  buildLinkWithFilters: (path: string) => string;
  registerExportHandler: (fn: (() => void) | null) => void;
  triggerExport: () => boolean;
  hasExportHandler: boolean;
}

const DashboardFilterContext = createContext<DashboardFilterContextValue | null>(null);

export function DashboardFilterProvider({ children }: { children: React.ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const exportHandlerRef = useRef<(() => void) | null>(null);
  const [hasExportHandler, setHasExportHandler] = useState(false);

  const filters = useMemo<DashboardFiltersState>(() => {
    const rawRange = searchParams.get("range") as DashboardDateRange | null;
    const rawCompare = searchParams.get("compare") as DashboardCompareMode | null;
    const rawLocale = searchParams.get("locale") as DashboardLocaleFilter | null;
    const rawPlatform = searchParams.get("platform") as DashboardPlatformFilter | null;
    const rawEnv = searchParams.get("env") as DashboardEnvFilter | null;

    return {
      range: rawRange && VALID_RANGES.has(rawRange) ? rawRange : DEFAULT_FILTERS.range,
      compare:
        rawCompare && VALID_COMPARES.has(rawCompare)
          ? rawCompare
          : DEFAULT_FILTERS.compare,
      locale:
        rawLocale && VALID_LOCALES.has(rawLocale) ? rawLocale : DEFAULT_FILTERS.locale,
      platform:
        rawPlatform && VALID_PLATFORMS.has(rawPlatform)
          ? rawPlatform
          : DEFAULT_FILTERS.platform,
      env: rawEnv && VALID_ENVS.has(rawEnv) ? rawEnv : DEFAULT_FILTERS.env,
    };
  }, [searchParams]);

  const updateParam = useCallback(
    <K extends keyof DashboardFiltersState>(key: K, value: DashboardFiltersState[K]) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value === DEFAULT_FILTERS[key]) {
            next.delete(key);
          } else {
            next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const resetFilters = useCallback(() => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const k of Object.keys(DEFAULT_FILTERS)) {
          next.delete(k);
        }
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.compare !== DEFAULT_FILTERS.compare) count += 1;
    if (filters.locale !== DEFAULT_FILTERS.locale) count += 1;
    if (filters.platform !== DEFAULT_FILTERS.platform) count += 1;
    if (filters.env !== DEFAULT_FILTERS.env) count += 1;
    return count;
  }, [filters]);

  const buildLinkWithFilters = useCallback(
    (path: string) => {
      const next = new URLSearchParams();
      if (filters.range !== DEFAULT_FILTERS.range) next.set("range", filters.range);
      if (filters.compare !== DEFAULT_FILTERS.compare) next.set("compare", filters.compare);
      if (filters.locale !== DEFAULT_FILTERS.locale) next.set("locale", filters.locale);
      if (filters.platform !== DEFAULT_FILTERS.platform) next.set("platform", filters.platform);
      if (filters.env !== DEFAULT_FILTERS.env) next.set("env", filters.env);
      const qs = next.toString();
      return qs ? `${path}?${qs}` : path;
    },
    [filters],
  );

  const registerExportHandler = useCallback((fn: (() => void) | null) => {
    exportHandlerRef.current = fn;
    setHasExportHandler(Boolean(fn));
  }, []);

  const triggerExport = useCallback(() => {
    if (exportHandlerRef.current) {
      exportHandlerRef.current();
      return true;
    }
    return false;
  }, []);

  const value = useMemo<DashboardFilterContextValue>(
    () => ({
      filters,
      activeFilterCount,
      setRange: (v) => updateParam("range", v),
      setCompare: (v) => updateParam("compare", v),
      setLocale: (v) => updateParam("locale", v),
      setPlatform: (v) => updateParam("platform", v),
      setEnv: (v) => updateParam("env", v),
      resetFilters,
      buildLinkWithFilters,
      registerExportHandler,
      triggerExport,
      hasExportHandler,
    }),
    [
      filters,
      activeFilterCount,
      updateParam,
      resetFilters,
      buildLinkWithFilters,
      registerExportHandler,
      triggerExport,
      hasExportHandler,
    ],
  );

  return (
    <DashboardFilterContext.Provider value={value}>
      {children}
    </DashboardFilterContext.Provider>
  );
}

export function useDashboardFilters(): DashboardFilterContextValue {
  const ctx = useContext(DashboardFilterContext);
  if (!ctx) {
    throw new Error("useDashboardFilters must be used within DashboardFilterProvider");
  }
  return ctx;
}
