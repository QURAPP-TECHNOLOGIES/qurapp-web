import { useCallback, useEffect, useState } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const THEME_STORAGE_KEY = "theme";
const LIGHT_THEME_COLOR = "#F9F6F1";
const DARK_THEME_COLOR = "#0D162A";

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function getStoredTheme(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    // Storage may be blocked in strict privacy / sandbox contexts
  }
  return "system";
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  return pref === "system" ? getSystemTheme() : pref;
}

export function applyThemePreference(
  pref: ThemePreference,
  options?: { persist?: boolean },
): ResolvedTheme {
  const resolved = resolveTheme(pref);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(resolved);

    let colorSchemeMeta = document.querySelector(
      'meta[name="color-scheme"]',
    ) as HTMLMetaElement | null;
    if (!colorSchemeMeta) {
      colorSchemeMeta = document.createElement("meta");
      colorSchemeMeta.setAttribute("name", "color-scheme");
      document.head.appendChild(colorSchemeMeta);
    }
    colorSchemeMeta.setAttribute(
      "content",
      pref === "system" ? "light dark" : pref,
    );

    const themeColor = resolved === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
    document.querySelectorAll('meta[name="theme-color"]').forEach((el) => {
      el.setAttribute("content", themeColor);
    });
  }

  if (options?.persist !== false && typeof window !== "undefined") {
    try {
      if (pref === "system") {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, pref);
      }
    } catch {
      // Ignore storage persistence errors cleanly
    }
  }

  return resolved;
}

export function useColorScheme() {
  const [preference, setPreference] = useState<ThemePreference>(() =>
    getStoredTheme(),
  );
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(getStoredTheme()),
  );

  useEffect(() => {
    setResolvedTheme(applyThemePreference(preference, { persist: false }));

    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => {
      // Never remove an explicit user override; only re-resolve when following system
      if (preference === "system") {
        setResolvedTheme(applyThemePreference("system", { persist: false }));
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key !== THEME_STORAGE_KEY && e.key !== null) return;
      const nextPref = getStoredTheme();
      setPreference(nextPref);
      setResolvedTheme(applyThemePreference(nextPref, { persist: false }));
    };

    mediaQuery.addEventListener("change", handleMediaChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      mediaQuery.removeEventListener("change", handleMediaChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, [preference]);

  const setTheme = useCallback((nextPref: ThemePreference) => {
    setPreference(nextPref);
    setResolvedTheme(applyThemePreference(nextPref, { persist: true }));
  }, []);

  /**
   * Two-state toggle per Modern Web Guidance:
   * flips to the opposite of the currently rendered scheme, and removes the
   * stored override when that target matches the current OS preference.
   */
  const toggleTheme = useCallback(() => {
    const currentResolved = resolveTheme(preference);
    const target: ResolvedTheme = currentResolved === "dark" ? "light" : "dark";
    const system = getSystemTheme();
    const nextPref: ThemePreference = target === system ? "system" : target;
    setPreference(nextPref);
    setResolvedTheme(applyThemePreference(nextPref, { persist: true }));
  }, [preference]);

  return {
    preference,
    resolvedTheme,
    isDark: resolvedTheme === "dark",
    setTheme,
    toggleTheme,
  };
}
