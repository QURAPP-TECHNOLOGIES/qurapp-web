import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Moon,
  Smartphone,
  Sun,
} from "lucide-react";
import { QurAppEmblem } from "@/components/QurAppLogo";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/i18n/LanguageContext";
import { useColorScheme } from "@/lib/theme";
import {
  detectClientPlatform,
  getAndroidPlayStoreUrl,
  getIosAppStoreUrl,
} from "@/lib/appLinks";

interface SharePageShellProps {
  children: ReactNode;
  aside?: ReactNode;
  statusAnnouncement?: string;
  contentClassName?: string;
}

export function SharePageShell({
  children,
  aside,
  statusAnnouncement = "",
  contentClassName = "",
}: SharePageShellProps) {
  const { t, dir } = useLanguage();
  const { isDark, toggleTheme } = useColorScheme();
  const nextThemeLabel = isDark
    ? t.dashboard.shell.themeLight
    : t.dashboard.shell.themeDark;

  return (
    <div
      dir={dir}
      className="relative min-h-screen min-h-dvh bg-background text-foreground flex flex-col overflow-x-clip"
    >
      {/* Subtle theme-aware ambient top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] -z-10 bg-gradient-subtle"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-[-140px] start-1/2 -translate-x-1/2 w-[min(780px,95vw)] h-[360px] rounded-full blur-3xl opacity-70 -z-10 bg-glow-spot"
      />

      <header className="sticky top-0 z-30 w-full border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            to="/products/qurapp"
            className="flex items-center gap-2.5 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg pe-2 shrink-0"
          >
            <QurAppEmblem
              variant="badge"
              className="h-8 w-8 sm:h-9 sm:w-9 shrink-0"
              aria-hidden="true"
            />
            <span className="font-display text-base sm:text-lg font-bold tracking-tight leading-normal">
              QurApp
            </span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`${t.dashboard.shell.themeAria}: ${nextThemeLabel}`}
              title={`${t.dashboard.shell.themeAria}: ${nextThemeLabel}`}
              aria-pressed={isDark}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {isDark ? (
                <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 py-6 sm:py-10 lg:py-12 flex flex-col justify-center">
        <div className="sr-only" aria-live="polite" role="status">
          {statusAnnouncement}
        </div>

        {aside ? (
          <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 lg:gap-8 items-start">
            <article
              className={`lg:col-span-7 w-full rounded-2xl border border-border bg-card/95 backdrop-blur-sm p-5 sm:p-7 shadow-[var(--shadow-card)] space-y-5 text-start leading-relaxed [container-type:inline-size] ${contentClassName}`}
            >
              {children}
            </article>
            <aside className="lg:col-span-5 lg:sticky lg:top-24 w-full rounded-2xl border border-border bg-card/95 backdrop-blur-sm p-5 sm:p-6 shadow-[var(--shadow-soft)] text-start">
              {aside}
            </aside>
          </div>
        ) : (
          <article
            className={`w-full max-w-xl mx-auto rounded-2xl border border-border bg-card/95 backdrop-blur-sm p-5 sm:p-7 shadow-[var(--shadow-card)] space-y-5 text-start leading-relaxed [container-type:inline-size] ${contentClassName}`}
          >
            {children}
          </article>
        )}
      </main>

      <footer className="py-5 px-4 text-center text-xs text-muted-foreground">
        <Link
          to="/products/qurapp"
          className="inline-flex items-center gap-1.5 hover:text-foreground underline-offset-4 hover:underline min-h-[44px] px-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span>{t.clipShare.backToHome}</span>
        </Link>
      </footer>
    </div>
  );
}

interface AppConversionBannerProps {
  deepLinkUrl: string;
  canonicalShareUrl: string;
  primaryCtaLabel?: string;
  onAnnouncement?: (msg: string) => void;
}

export function AppConversionBanner({
  deepLinkUrl,
  canonicalShareUrl,
  primaryCtaLabel,
  onAnnouncement,
}: AppConversionBannerProps) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  const platform = detectClientPlatform();
  const iosUrl = getIosAppStoreUrl();
  const androidUrl = getAndroidPlayStoreUrl();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(canonicalShareUrl);
      setCopied(true);
      onAnnouncement?.(t.clipShare.linkCopied);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API unavailable in non-secure / restricted context
    }
  };

  const iosButton = (
    <a
      key="ios"
      href={iosUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        platform === "ios"
          ? "bg-secondary text-secondary-foreground border-primary/40 hover:bg-secondary/80"
          : "bg-background/80 dark:bg-background/40 text-foreground border-border hover:bg-muted"
      }`}
    >
      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="leading-snug text-center">{t.clipShare.downloadAppStore}</span>
    </a>
  );

  const androidButton = (
    <a
      key="android"
      href={androidUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        platform === "android"
          ? "bg-secondary text-secondary-foreground border-primary/40 hover:bg-secondary/80"
          : "bg-background/80 dark:bg-background/40 text-foreground border-border hover:bg-muted"
      }`}
    >
      <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="leading-snug text-center">{t.clipShare.downloadGooglePlay}</span>
    </a>
  );

  const orderedStoreButtons =
    platform === "android"
      ? [androidButton, iosButton]
      : [iosButton, androidButton];

  return (
    <section
      aria-label={t.clipShare.getTheAppTitle}
      className="space-y-4"
    >
      <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5">
        <a
          href={deepLinkUrl}
          className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity text-center shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="leading-snug">{primaryCtaLabel || t.clipShare.openInApp}</span>
        </a>

        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? t.clipShare.linkCopied : t.clipShare.copyLink}
          className="min-h-[44px] px-4 py-2.5 rounded-xl border border-border bg-muted/50 hover:bg-muted text-foreground text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {copied ? (
            <Check className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
          ) : (
            <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span className="leading-snug">
            {copied ? t.clipShare.linkCopied : t.clipShare.copyLink}
          </span>
        </button>
      </div>

      <div className="rounded-xl border border-border/80 bg-muted/40 dark:bg-muted/60 p-4 space-y-3">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold leading-relaxed text-foreground">
            {t.clipShare.getTheAppTitle}
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t.clipShare.getTheAppSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
          {orderedStoreButtons}
        </div>

        <div className="pt-0.5 text-center">
          <Link
            to="/products/qurapp#download"
            className="inline-flex items-center justify-center min-h-[44px] text-xs font-medium text-primary underline underline-offset-4 px-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t.clipShare.earlyAccessWaitlist}
          </Link>
        </div>
      </div>
    </section>
  );
}
