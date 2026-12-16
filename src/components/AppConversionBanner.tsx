import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Download, ExternalLink, Smartphone } from "lucide-react";
import { QurAppEmblem } from "@/components/QurAppLogo";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  detectClientPlatform,
  getAndroidPlayStoreUrl,
  getIosAppStoreUrl,
} from "@/lib/appLinks";

interface SharePageShellProps {
  children: ReactNode;
  statusAnnouncement?: string;
}

export function SharePageShell({
  children,
  statusAnnouncement = "",
}: SharePageShellProps) {
  const { t, dir } = useLanguage();

  return (
    <div
      dir={dir}
      className="min-h-screen bg-background text-foreground flex flex-col"
    >
      <header className="w-full border-b border-border/60 bg-background/90 backdrop-blur-md">
        <div className="container max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <Link
            to="/products/qurapp"
            className="flex items-center gap-2.5 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg pe-2"
          >
            <QurAppEmblem
              variant="badge"
              className="h-8 w-8 shrink-0"
              aria-hidden="true"
            />
            <span className="font-display text-base font-bold tracking-tight leading-normal">
              QurApp
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
        <div className="sr-only" aria-live="polite" role="status">
          {statusAnnouncement}
        </div>
        <article className="w-full max-w-md rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-5 text-start leading-relaxed">
          {children}
        </article>
      </main>

      <footer className="py-5 px-4 text-center text-xs text-muted-foreground">
        <Link
          to="/products/qurapp"
          className="inline-flex items-center gap-1.5 hover:text-foreground underline-offset-4 hover:underline min-h-[44px] px-2"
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
      className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors border ${
        platform === "ios"
          ? "bg-secondary text-secondary-foreground border-primary/40 hover:bg-secondary/80"
          : "bg-muted/50 text-foreground border-border hover:bg-muted"
      }`}
    >
      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="leading-snug">{t.clipShare.downloadAppStore}</span>
    </a>
  );

  const androidButton = (
    <a
      key="android"
      href={androidUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors border ${
        platform === "android"
          ? "bg-secondary text-secondary-foreground border-primary/40 hover:bg-secondary/80"
          : "bg-muted/50 text-foreground border-border hover:bg-muted"
      }`}
    >
      <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="leading-snug">{t.clipShare.downloadGooglePlay}</span>
    </a>
  );

  const orderedStoreButtons =
    platform === "android"
      ? [androidButton, iosButton]
      : [iosButton, androidButton];

  return (
    <section
      aria-label={t.clipShare.getTheAppTitle}
      className="space-y-3 pt-1"
    >
      <div className="flex flex-col sm:flex-row gap-2.5">
        <a
          href={deepLinkUrl}
          className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity text-center"
        >
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="leading-snug">{primaryCtaLabel || t.clipShare.openInApp}</span>
        </a>

        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? t.clipShare.linkCopied : t.clipShare.copyLink}
          className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-border bg-muted/40 hover:bg-muted text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors shrink-0"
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

      <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 space-y-2.5">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold leading-relaxed">
            {t.clipShare.getTheAppTitle}
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t.clipShare.getTheAppSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {orderedStoreButtons}
        </div>

        <div className="pt-0.5 text-center">
          <Link
            to="/products/qurapp#download"
            className="inline-flex items-center justify-center min-h-[44px] text-xs font-medium text-primary underline underline-offset-4 px-2"
          >
            {t.clipShare.earlyAccessWaitlist}
          </Link>
        </div>
      </div>
    </section>
  );
}
