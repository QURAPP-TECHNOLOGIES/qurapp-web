import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { QurAppEmblem } from "@/components/QurAppLogo";
import { ThemeToggle } from "@/components/dashboard/ThemeToggle";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSEO } from "@/hooks/useSEO";
import { useLanguage } from "@/i18n/LanguageContext";
import { apiGatewayUrl, TRUSTED_DEVICE_STORAGE_KEY } from "@/lib/api";
import {
  downloadBackupCodesFile,
  generateQrDataUrl,
  isValidBackupCodeFormat,
  isValidTotpDigits,
  normalizeBackupCodeInput,
  resolveAuthErrorMessage,
  sanitizeTotpDigits,
} from "@/lib/auth2faUtils";
import { formatLocaleNumber, isolateBidi } from "@/lib/localeFormat";
import { hasAnyDashboardRole, normalizeDashboardRoles } from "@/lib/rbac";

type AuthStage = "email" | "otp" | "setup_qr" | "setup_backup" | "verify_2fa";
type VerifyMode = "totp" | "backup";

interface AuthSessionPayload {
  token?: {
    accessToken?: string;
    refreshToken?: string;
  };
  role?: string;
  roles?: string[];
  trustedDeviceToken?: string;
  user?: Record<string, unknown> | null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Auth = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { language, dir, t } = useLanguage();
  const a = t.dashboard.auth;

  const reason = searchParams.get("reason");
  const nextParam = searchParams.get("next");
  const safeNext =
    nextParam &&
    nextParam.startsWith("/dashboard") &&
    !nextParam.startsWith("//") &&
    !nextParam.includes("://")
      ? nextParam
      : "/dashboard";

  useSEO({
    title: "Admin Sign In",
    description: "Sign in to the QurApp administrative management console.",
    url: "/auth",
    noindex: true,
  });

  const [stage, setStage] = useState<AuthStage>("email");
  const [isLoading, setIsLoading] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Step 1: Email
  const [email, setEmail] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);

  // Step 2: Resend Email OTP
  const [otp, setOtp] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  // Step 3: Challenge state held strictly in memory (never persisted to localStorage)
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);
  const [trustDevice, setTrustDevice] = useState(false);

  // Step 3A: Inline 2FA Setup
  const [setupSecret, setSetupSecret] = useState("");
  const [setupQrDataUrl, setSetupQrDataUrl] = useState("");
  const [showManualKey, setShowManualKey] = useState(false);
  const [setupTotpCode, setSetupTotpCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [backupAcknowledged, setBackupAcknowledged] = useState(false);
  const [pendingSetupSession, setPendingSetupSession] =
    useState<AuthSessionPayload | null>(null);

  // Step 3B: Returning 2FA Verification
  const [verifyMode, setVerifyMode] = useState<VerifyMode>("totp");
  const [verifyTotpCode, setVerifyTotpCode] = useState("");
  const [verifyBackupCode, setVerifyBackupCode] = useState("");
  const [backupCodesRemaining, setBackupCodesRemaining] = useState<number | null>(
    null,
  );

  // Focus refs for Modern Web Guidance accessibility
  const headingRef = useRef<HTMLHeadingElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const otpInputRef = useRef<HTMLInputElement>(null);
  const setupCodeInputRef = useRef<HTMLInputElement>(null);
  const verifyCodeInputRef = useRef<HTMLInputElement>(null);
  const verifyBackupInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    setFormError(null);
    const frame = window.requestAnimationFrame(() => {
      if (stage === "email") {
        emailInputRef.current?.focus();
        setStatusAnnouncement(a.emailHeading);
      } else if (stage === "otp") {
        otpInputRef.current?.focus();
        setStatusAnnouncement(a.resendOtpHeading);
      } else if (stage === "setup_qr") {
        setupCodeInputRef.current?.focus();
        setStatusAnnouncement(a.setupHeading);
      } else if (stage === "setup_backup") {
        headingRef.current?.focus();
        setStatusAnnouncement(a.backupStepHeading);
      } else if (stage === "verify_2fa") {
        verifyCodeInputRef.current?.focus();
        setStatusAnnouncement(a.verify2faHeading);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [stage, a.emailHeading, a.resendOtpHeading, a.setupHeading, a.backupStepHeading, a.verify2faHeading]);

  const activeStepNumber =
    stage === "email" ? 1 : stage === "otp" ? 2 : 3;

  const persistSessionAndEnter = (payload: AuthSessionPayload) => {
    const accessToken = payload.token?.accessToken;
    const refreshToken = payload.token?.refreshToken;
    const resolvedRoles = normalizeDashboardRoles(payload.roles ?? payload.role);

    if (!accessToken || !hasAnyDashboardRole(resolvedRoles)) {
      setFormError(a.adminAccessDeniedError);
      return;
    }

    localStorage.setItem("token", accessToken);
    if (refreshToken) {
      localStorage.setItem("refreshToken", refreshToken);
    }
    localStorage.setItem("role", resolvedRoles[0]);
    localStorage.setItem("roles", JSON.stringify(resolvedRoles));
    if (payload.user) {
      localStorage.setItem("adminUser", JSON.stringify(payload.user));
    }
    if (payload.trustedDeviceToken) {
      localStorage.setItem(TRUSTED_DEVICE_STORAGE_KEY, payload.trustedDeviceToken);
    }

    setMfaChallengeToken(null);
    setPendingSetupSession(null);
    navigate(safeNext, { replace: true });
  };

  const resetToEmailStep = () => {
    setFormError(null);
    setOtp("");
    setMfaChallengeToken(null);
    setSetupSecret("");
    setSetupQrDataUrl("");
    setSetupTotpCode("");
    setBackupCodes([]);
    setBackupAcknowledged(false);
    setPendingSetupSession(null);
    setVerifyTotpCode("");
    setVerifyBackupCode("");
    setStage("email");
  };

  const handleRequestEmailOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setEmailTouched(true);
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setFormError(a.emailInvalidError);
      emailInputRef.current?.focus();
      return;
    }

    setFormError(null);
    setIsLoading(true);
    try {
      const res = await fetch(`${apiGatewayUrl}/api/v1/auth/request-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          preferredChannel: "email",
          preferredLanguage: language,
          clientContext: "admin_web",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        canResendInSeconds?: number;
      };
      if (!res.ok) {
        setFormError(resolveAuthErrorMessage(data.error, data.message, a));
        emailInputRef.current?.focus();
        return;
      }

      setEmail(cleanEmail);
      setOtp("");
      setResendCooldown(
        typeof data.canResendInSeconds === "number" && data.canResendInSeconds > 0
          ? data.canResendInSeconds
          : 30,
      );
      setStage("otp");
    } catch {
      setFormError(a.genericAuthError);
      emailInputRef.current?.focus();
    } finally {
      setIsLoading(false);
    }
  };

  const beginInlineTwoFactorSetup = async (challengeJwt: string) => {
    const res = await fetch(`${apiGatewayUrl}/api/v1/auth/2fa/setup/begin`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${challengeJwt}`,
      },
      body: JSON.stringify({}),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      secret?: string;
      otpauthUri?: string;
      error?: string;
      message?: string;
    };
    if (!res.ok || !data.otpauthUri || !data.secret) {
      throw new Error(resolveAuthErrorMessage(data.error, data.message, a));
    }

    const qrUrl = await generateQrDataUrl(data.otpauthUri);
    setSetupSecret(data.secret);
    setSetupQrDataUrl(qrUrl);
    setSetupTotpCode("");
    setShowManualKey(false);
    setTrustDevice(false);
    setStage("setup_qr");
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = sanitizeTotpDigits(otp);
    if (!isValidTotpDigits(cleanOtp)) {
      setFormError(a.otpInvalidError);
      otpInputRef.current?.focus();
      return;
    }

    setFormError(null);
    setIsLoading(true);
    try {
      const storedTrustedDevice =
        localStorage.getItem(TRUSTED_DEVICE_STORAGE_KEY) || undefined;
      const res = await fetch(`${apiGatewayUrl}/api/v1/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: cleanOtp,
          preferredChannel: "email",
          preferredLanguage: language,
          clientContext: "admin_web",
          ...(storedTrustedDevice ? { trustedDeviceToken: storedTrustedDevice } : {}),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as AuthSessionPayload & {
        error?: string;
        message?: string;
        mfaRequired?: boolean;
        mfaStatus?: "setup_required" | "verify_required";
        mfaChallengeToken?: string;
        mfaVerified?: boolean;
        backupCodesRemaining?: number;
      };

      if (!res.ok) {
        setFormError(resolveAuthErrorMessage(data.error, data.message, a));
        otpInputRef.current?.focus();
        return;
      }

      if (data.mfaRequired && data.mfaChallengeToken) {
        setMfaChallengeToken(data.mfaChallengeToken);
        if (data.mfaStatus === "setup_required") {
          await beginInlineTwoFactorSetup(data.mfaChallengeToken);
          return;
        }
        setBackupCodesRemaining(
          typeof data.backupCodesRemaining === "number"
            ? data.backupCodesRemaining
            : null,
        );
        setVerifyMode("totp");
        setVerifyTotpCode("");
        setVerifyBackupCode("");
        setTrustDevice(false);
        setStage("verify_2fa");
        return;
      }

      persistSessionAndEnter(data);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : a.genericAuthError);
      otpInputRef.current?.focus();
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmTwoFactorSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = sanitizeTotpDigits(setupTotpCode);
    if (!isValidTotpDigits(cleanCode)) {
      setFormError(a.setupErrorInvalidCode);
      setupCodeInputRef.current?.focus();
      return;
    }
    if (!mfaChallengeToken) {
      resetToEmailStep();
      return;
    }

    setFormError(null);
    setIsLoading(true);
    try {
      const res = await fetch(`${apiGatewayUrl}/api/v1/auth/2fa/setup/confirm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${mfaChallengeToken}`,
        },
        body: JSON.stringify({
          code: cleanCode,
          trustDevice,
          preferredLanguage: language,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as AuthSessionPayload & {
        ok?: boolean;
        backupCodes?: string[];
        error?: string;
        message?: string;
      };

      if (!res.ok) {
        setFormError(resolveAuthErrorMessage(data.error, data.message, a));
        setupCodeInputRef.current?.focus();
        return;
      }

      const issuedCodes = Array.isArray(data.backupCodes) ? data.backupCodes : [];
      if (issuedCodes.length > 0) {
        setBackupCodes(issuedCodes);
        setBackupAcknowledged(false);
        setPendingSetupSession(data);
        setStage("setup_backup");
        return;
      }

      persistSessionAndEnter(data);
    } catch {
      setFormError(a.genericAuthError);
      setupCodeInputRef.current?.focus();
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompleteBackupHandover = (e: React.FormEvent) => {
    e.preventDefault();
    if (!backupAcknowledged) {
      setFormError(a.backupAcknowledgeRequired);
      return;
    }
    if (!pendingSetupSession) {
      resetToEmailStep();
      return;
    }
    persistSessionAndEnter(pendingSetupSession);
  };

  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallengeToken) {
      resetToEmailStep();
      return;
    }

    if (verifyMode === "totp") {
      if (!isValidTotpDigits(verifyTotpCode)) {
        setFormError(a.setupErrorInvalidCode);
        verifyCodeInputRef.current?.focus();
        return;
      }
    } else if (!isValidBackupCodeFormat(verifyBackupCode)) {
      setFormError(a.verifyBackupHint);
      verifyBackupInputRef.current?.focus();
      return;
    }

    setFormError(null);
    setIsLoading(true);
    try {
      const res = await fetch(`${apiGatewayUrl}/api/v1/auth/2fa/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${mfaChallengeToken}`,
        },
        body: JSON.stringify({
          ...(verifyMode === "totp"
            ? { code: sanitizeTotpDigits(verifyTotpCode) }
            : { backupCode: verifyBackupCode.trim().toUpperCase() }),
          trustDevice,
          preferredLanguage: language,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as AuthSessionPayload & {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setFormError(resolveAuthErrorMessage(data.error, data.message, a));
        if (verifyMode === "totp") {
          verifyCodeInputRef.current?.focus();
        } else {
          verifyBackupInputRef.current?.focus();
        }
        return;
      }

      persistSessionAndEnter(data);
    } catch {
      setFormError(a.genericAuthError);
    } finally {
      setIsLoading(false);
    }
  };

  const reasonBannerText =
    reason === "mfa_required"
      ? a.mfaRequiredBanner
      : reason === "expired"
        ? a.sessionExpiredBanner
        : reason === "idle"
          ? a.idleLogoutBanner
          : null;

  const DirectionalArrow = dir === "rtl" ? ArrowLeft : ArrowRight;
  const BackArrow = dir === "rtl" ? ArrowRight : ArrowLeft;

  return (
    <div
      dir={dir}
      className="min-h-screen w-full overflow-x-hidden bg-[#F6F2E9] text-[#1F1A14] dark:bg-[#0A1527] dark:text-[#F8FAFC] transition-colors flex flex-col justify-between"
    >
      {/* Top Bar: Brand + Language + Theme Toggle */}
      <header className="w-full max-w-2xl mx-auto px-4 pt-5 pb-2 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#6B5E4F] hover:text-[#713700] dark:text-[#CBD5E1] dark:hover:text-[#E1B16E] transition-colors"
        >
          <BackArrow className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{a.returnHome}</span>
        </Link>

        <div className="flex items-center gap-2">
          <LanguageSwitcher compact />
          <ThemeToggle />
        </div>
      </header>

      {/* Main Centered Figma Warm Ivory / Dark Obsidian Gold 2.0 Card */}
      <main className="w-full max-w-md mx-auto px-4 py-6 flex-1 flex flex-col justify-center">
        <div
          role="status"
          aria-live="polite"
          className="sr-only"
        >
          {statusAnnouncement}
        </div>

        <div className="rounded-2xl border border-[#E6DED1] bg-white shadow-[0_14px_40px_-14px_rgba(31,26,20,0.14)] dark:border-[#2B3F59] dark:bg-[#142235] dark:shadow-[0_18px_46px_-14px_rgba(0,0,0,0.55)] overflow-hidden">
          {/* Card Header (matches Figma EM-01 Top Emblem + Gold Rule Accent) */}
          <div className="px-6 pt-6 pb-5 border-b border-[#E6DED1] dark:border-[#2B3F59] bg-gradient-to-b from-[#FAF7F0] to-white dark:from-[#16263B] dark:to-[#142235]">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-xl bg-[#EEE7DA] dark:bg-[#1C2C42] border border-[#E6DED1] dark:border-[#2B3F59] flex items-center justify-center shrink-0">
                  <QurAppEmblem variant="auto" decorative className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold tracking-tight text-[#713700] dark:text-[#E1B16E] leading-snug">
                    {a.brandTitle}
                  </p>
                  <p className="text-[11px] text-[#6B5E4F] dark:text-[#CBD5E1] leading-snug">
                    {a.brandSubtitle}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold bg-[#EEE7DA] text-[#713700] border border-[#E6DED1] dark:bg-[#1C2C42] dark:text-[#E1B16E] dark:border-[#2B3F59] shrink-0">
                <Lock className="w-3 h-3" aria-hidden="true" />
                2FA
              </span>
            </div>

            {/* 3-Step Semantic Navigation Indicator */}
            <nav aria-label={a.stepNavLabel}>
              <ol className="grid grid-cols-3 gap-1.5 text-[11px]">
                {[
                  { num: 1, label: a.stepEmail },
                  { num: 2, label: a.stepVerifyOtp },
                  { num: 3, label: a.stepTwoFactor },
                ].map((item) => {
                  const isCurrent = activeStepNumber === item.num;
                  const isCompleted = activeStepNumber > item.num;
                  return (
                    <li
                      key={item.num}
                      aria-current={isCurrent ? "step" : undefined}
                      className={`rounded-lg px-2 py-1.5 text-center font-medium leading-snug transition-colors border ${
                        isCurrent
                          ? "bg-[#713700] text-white border-[#713700] dark:bg-[#E1B16E] dark:text-[#0A1527] dark:border-[#E1B16E]"
                          : isCompleted
                            ? "bg-[#EEE7DA] text-[#713700] border-[#D8CDBE] dark:bg-[#1C2C42] dark:text-[#E1B16E] dark:border-[#2B3F59]"
                            : "bg-transparent text-[#6B5E4F] border-[#E6DED1]/80 dark:text-[#94A3B8] dark:border-[#2B3F59]/70"
                      }`}
                    >
                      {item.label}
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>

          {/* Card Body */}
          <div className="p-6">
            {reasonBannerText && stage === "email" && (
              <Alert className="mb-4 border-[#9A5B13]/30 bg-[#FDF3E3] text-[#713700] dark:border-[#E1B16E]/40 dark:bg-[#2A2215] dark:text-[#E1B16E]">
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <AlertDescription className="text-xs leading-relaxed">
                  {reasonBannerText}
                </AlertDescription>
              </Alert>
            )}

            <AnimatePresence mode="wait">
              {stage === "email" && (
                <motion.form
                  key="step-email"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  noValidate
                  onSubmit={(e) => void handleRequestEmailOtp(e)}
                  className="space-y-4"
                >
                  <div className="space-y-1.5 text-start">
                    <h1
                      ref={headingRef}
                      tabIndex={-1}
                      className="text-xl font-bold text-[#1F1A14] dark:text-[#F8FAFC] leading-relaxed focus:outline-none"
                    >
                      {a.emailHeading}
                    </h1>
                    <p className="text-sm text-[#6B5E4F] dark:text-[#CBD5E1] leading-relaxed">
                      {a.emailDesc}
                    </p>
                  </div>

                  <div className="space-y-1.5 text-start">
                    <Label
                      htmlFor="admin-email"
                      className="text-xs font-semibold text-[#1F1A14] dark:text-[#E2E8F0] leading-relaxed"
                    >
                      {a.emailLabel}
                    </Label>
                    <p
                      id="admin-email-hint"
                      className="text-xs text-[#6B5E4F] dark:text-[#94A3B8] leading-relaxed"
                    >
                      {a.emailHint}
                    </p>
                    <div className="relative">
                      <Mail
                        className="w-4 h-4 text-[#6B5E4F] dark:text-[#94A3B8] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                        aria-hidden="true"
                      />
                      <Input
                        ref={emailInputRef}
                        id="admin-email"
                        type="email"
                        autoComplete="email"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        dir="ltr"
                        placeholder={a.emailPlaceholder}
                        value={email}
                        aria-invalid={Boolean(formError)}
                        aria-describedby={
                          formError ? "admin-email-hint auth-form-error" : "admin-email-hint"
                        }
                        onBlur={() => {
                          setEmailTouched(true);
                          const clean = email.trim().toLowerCase();
                          if (clean && !EMAIL_PATTERN.test(clean)) {
                            setFormError(a.emailInvalidError);
                          }
                        }}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (emailTouched && formError) {
                            setFormError(null);
                          } else if (formError) {
                            setFormError(null);
                          }
                        }}
                        className="ps-9 h-11 bg-[#FAF7F0] dark:bg-[#0A1527] border-[#E6DED1] dark:border-[#2B3F59] text-[#1F1A14] dark:text-[#F8FAFC]"
                      />
                    </div>
                  </div>

                  {formError && (
                    <Alert id="auth-form-error" variant="destructive" role="alert">
                      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <AlertDescription className="leading-relaxed">
                        {formError}
                      </AlertDescription>
                    </Alert>
                  )}

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 font-semibold bg-[#713700] hover:bg-[#5A2C00] text-white dark:bg-[#E1B16E] dark:hover:bg-[#D4A25D] dark:text-[#0A1527] gap-2"
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>{a.sendingCodeButton}</span>
                      </>
                    ) : (
                      <>
                        <span>{a.sendCodeButton}</span>
                        <DirectionalArrow className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </motion.form>
              )}

              {stage === "otp" && (
                <motion.form
                  key="step-otp"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  noValidate
                  onSubmit={(e) => void handleVerifyEmailOtp(e)}
                  className="space-y-4"
                >
                  <div className="space-y-1.5 text-start">
                    <h1
                      ref={headingRef}
                      tabIndex={-1}
                      className="text-xl font-bold text-[#1F1A14] dark:text-[#F8FAFC] leading-relaxed focus:outline-none"
                    >
                      {a.resendOtpHeading}
                    </h1>
                    <p className="text-sm text-[#6B5E4F] dark:text-[#CBD5E1] leading-relaxed">
                      {a.resendOtpDescPrefix}{" "}
                      <span className="font-semibold text-[#1F1A14] dark:text-[#F8FAFC]">
                        {isolateBidi(email, "ltr")}
                      </span>
                      .{" "}
                      <button
                        type="button"
                        onClick={resetToEmailStep}
                        className="text-[#713700] dark:text-[#E1B16E] underline font-medium"
                      >
                        {a.changeEmailButton}
                      </button>
                    </p>
                  </div>

                  {/* Recessed Figma OTP Code Box Well */}
                  <div className="rounded-xl border border-[#E6DED1] dark:border-[#2B3F59] bg-[#EEE7DA] dark:bg-[#1C2C42] p-4 space-y-2 text-start">
                    <Label
                      htmlFor="admin-email-otp"
                      className="text-xs font-semibold text-[#1F1A14] dark:text-[#F8FAFC] leading-relaxed"
                    >
                      {a.otpLabel}
                    </Label>
                    <p
                      id="admin-email-otp-hint"
                      className="text-xs text-[#6B5E4F] dark:text-[#CBD5E1] leading-relaxed"
                    >
                      {a.resendOtpHint}
                    </p>
                    <Input
                      ref={otpInputRef}
                      id="admin-email-otp"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="one-time-code"
                      maxLength={6}
                      dir="ltr"
                      placeholder="••••••"
                      value={otp}
                      aria-invalid={Boolean(formError)}
                      aria-describedby={
                        formError
                          ? "admin-email-otp-hint auth-form-error"
                          : "admin-email-otp-hint"
                      }
                      onChange={(e) => {
                        setOtp(sanitizeTotpDigits(e.target.value));
                        if (formError) setFormError(null);
                      }}
                      className="h-12 text-center font-mono text-2xl font-bold tracking-[0.35em] bg-white dark:bg-[#0A1527] border-[#D8CDBE] dark:border-[#2B3F59] text-[#1F1A14] dark:text-[#E1B16E]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#6B5E4F] dark:text-[#CBD5E1]">
                      <span>
                        {a.expiryMetaLabel}:{" "}
                        <strong className="text-[#1F1A14] dark:text-[#F8FAFC]">
                          {a.expiryFiveMinutes}
                        </strong>
                      </span>
                      <span>
                        {a.channelMetaLabel}:{" "}
                        <strong className="text-[#713700] dark:text-[#E1B16E]">
                          {a.channelResendEmail}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Figma Security Callout Banner */}
                  <div className="rounded-xl border border-[#9A5B13]/25 bg-[#FDF3E3] dark:border-[#E1B16E]/30 dark:bg-[#2A2215] px-3.5 py-2.5 text-start">
                    <p className="text-xs font-semibold text-[#9A5B13] dark:text-[#E1B16E] leading-relaxed">
                      {a.securityCalloutTitle}
                    </p>
                    <p className="text-xs text-[#6B5E4F] dark:text-[#E2E8F0] leading-relaxed">
                      {a.securityCalloutBody}
                    </p>
                  </div>

                  {formError && (
                    <Alert id="auth-form-error" variant="destructive" role="alert">
                      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <AlertDescription className="leading-relaxed">
                        {formError}
                      </AlertDescription>
                    </Alert>
                  )}

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 font-semibold bg-[#713700] hover:bg-[#5A2C00] text-white dark:bg-[#E1B16E] dark:hover:bg-[#D4A25D] dark:text-[#0A1527] gap-2"
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>{a.verifyingOtpButton}</span>
                      </>
                    ) : (
                      <>
                        <span>{a.otpVerifyButton}</span>
                        <DirectionalArrow className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || isLoading}
                      onClick={() => void handleRequestEmailOtp()}
                      className="inline-flex items-center gap-1.5 font-medium text-[#713700] dark:text-[#E1B16E] disabled:opacity-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      {resendCooldown > 0
                        ? `${formatLocaleNumber(resendCooldown, language)} ${a.resendCountdownSuffix}`
                        : a.resendButton}
                    </button>
                  </div>
                </motion.form>
              )}

              {stage === "setup_qr" && (
                <motion.form
                  key="step-setup-qr"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  noValidate
                  onSubmit={(e) => void handleConfirmTwoFactorSetup(e)}
                  className="space-y-4"
                >
                  <div className="space-y-1.5 text-start">
                    <div className="flex items-center gap-2">
                      <ShieldCheck
                        className="w-5 h-5 text-[#713700] dark:text-[#E1B16E] shrink-0"
                        aria-hidden="true"
                      />
                      <h1
                        ref={headingRef}
                        tabIndex={-1}
                        className="text-lg font-bold text-[#1F1A14] dark:text-[#F8FAFC] leading-relaxed focus:outline-none"
                      >
                        {a.setupHeading}
                      </h1>
                    </div>
                    <p className="text-sm text-[#6B5E4F] dark:text-[#CBD5E1] leading-relaxed">
                      {a.setupDesc}
                    </p>
                  </div>

                  {/* QR Code recessed well */}
                  <div className="rounded-xl border border-[#E6DED1] dark:border-[#2B3F59] bg-[#EEE7DA] dark:bg-[#1C2C42] p-4 flex flex-col items-center gap-3">
                    {setupQrDataUrl && (
                      <img
                        src={setupQrDataUrl}
                        alt={a.setupQrAlt}
                        width={184}
                        height={184}
                        className="rounded-xl border border-[#E6DED1] bg-white p-2"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setShowManualKey((prev) => !prev)}
                      className="text-xs font-medium text-[#713700] dark:text-[#E1B16E] underline"
                    >
                      {a.setupManualSecretToggle}
                    </button>
                    {showManualKey && (
                      <div className="w-full space-y-2">
                        <div
                          dir="ltr"
                          className="rounded-lg border border-[#E6DED1] dark:border-[#2B3F59] bg-white dark:bg-[#0A1527] px-3 py-2 font-mono text-xs text-center break-all select-all"
                        >
                          {setupSecret}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="w-full gap-1.5 text-xs"
                          onClick={() => {
                            void navigator.clipboard
                              .writeText(setupSecret)
                              .then(() => toast.success(a.setupSecretCopied))
                              .catch(() => {});
                          }}
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          {a.setupCopySecret}
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 text-start">
                    <Label
                      htmlFor="admin-setup-totp"
                      className="text-xs font-semibold text-[#1F1A14] dark:text-[#E2E8F0] leading-relaxed"
                    >
                      {a.setupCodeLabel}
                    </Label>
                    <p
                      id="admin-setup-totp-hint"
                      className="text-xs text-[#6B5E4F] dark:text-[#94A3B8] leading-relaxed"
                    >
                      {a.setupCodeHint}
                    </p>
                    <Input
                      ref={setupCodeInputRef}
                      id="admin-setup-totp"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="one-time-code"
                      maxLength={6}
                      dir="ltr"
                      placeholder="123456"
                      value={setupTotpCode}
                      aria-invalid={Boolean(formError)}
                      aria-describedby={
                        formError
                          ? "admin-setup-totp-hint auth-form-error"
                          : "admin-setup-totp-hint"
                      }
                      onChange={(e) => {
                        setSetupTotpCode(sanitizeTotpDigits(e.target.value));
                        if (formError) setFormError(null);
                      }}
                      className="h-11 text-center font-mono text-xl font-bold tracking-[0.3em] bg-[#FAF7F0] dark:bg-[#0A1527] border-[#E6DED1] dark:border-[#2B3F59]"
                    />
                  </div>

                  <div className="flex items-start gap-2.5 text-start">
                    <Checkbox
                      id="trust-device-setup"
                      checked={trustDevice}
                      onCheckedChange={(checked) => setTrustDevice(checked === true)}
                      className="mt-0.5"
                    />
                    <div className="space-y-0.5">
                      <Label
                        htmlFor="trust-device-setup"
                        className="text-xs font-medium leading-relaxed cursor-pointer"
                      >
                        {a.trustDeviceCheckbox}
                      </Label>
                      <p className="text-[11px] text-[#6B5E4F] dark:text-[#94A3B8] leading-relaxed">
                        {a.trustDeviceHint}
                      </p>
                    </div>
                  </div>

                  {formError && (
                    <Alert id="auth-form-error" variant="destructive" role="alert">
                      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <AlertDescription className="leading-relaxed">
                        {formError}
                      </AlertDescription>
                    </Alert>
                  )}

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 font-semibold bg-[#713700] hover:bg-[#5A2C00] text-white dark:bg-[#E1B16E] dark:hover:bg-[#D4A25D] dark:text-[#0A1527] gap-2"
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>{a.setupVerifyingButton}</span>
                      </>
                    ) : (
                      <>
                        <span>{a.setupVerifyButton}</span>
                        <DirectionalArrow className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </motion.form>
              )}

              {stage === "setup_backup" && (
                <motion.form
                  key="step-setup-backup"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  noValidate
                  onSubmit={handleCompleteBackupHandover}
                  className="space-y-4"
                >
                  <div className="space-y-1.5 text-start">
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                      <h1
                        ref={headingRef}
                        tabIndex={-1}
                        className="text-lg font-bold text-[#1F1A14] dark:text-[#F8FAFC] leading-relaxed focus:outline-none"
                      >
                        {a.backupStepHeading}
                      </h1>
                    </div>
                    <p className="text-sm text-[#6B5E4F] dark:text-[#CBD5E1] leading-relaxed">
                      {a.backupStepDesc}
                    </p>
                  </div>

                  <div
                    dir="ltr"
                    className="grid grid-cols-2 gap-2 rounded-xl border border-[#E6DED1] dark:border-[#2B3F59] bg-[#EEE7DA] dark:bg-[#1C2C42] p-3 font-mono text-sm"
                  >
                    {backupCodes.map((code) => (
                      <div
                        key={code}
                        className="rounded-lg border border-[#E6DED1] dark:border-[#2B3F59] bg-white dark:bg-[#0A1527] px-2.5 py-1.5 text-center font-semibold tracking-wider text-[#1F1A14] dark:text-[#E1B16E]"
                      >
                        {code}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => {
                        void navigator.clipboard
                          .writeText(backupCodes.join("\n"))
                          .then(() => toast.success(a.backupCopiedToast))
                          .catch(() => {});
                      }}
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      {a.backupCopyAll}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => downloadBackupCodesFile(backupCodes, email)}
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      {a.backupDownloadTxt}
                    </Button>
                  </div>

                  <div className="flex items-start gap-2.5 text-start">
                    <Checkbox
                      id="backup-ack"
                      checked={backupAcknowledged}
                      onCheckedChange={(checked) => {
                        setBackupAcknowledged(checked === true);
                        if (formError) setFormError(null);
                      }}
                      className="mt-0.5"
                    />
                    <Label
                      htmlFor="backup-ack"
                      className="text-xs font-medium leading-relaxed cursor-pointer"
                    >
                      {a.backupAcknowledgeCheckbox}
                    </Label>
                  </div>

                  {formError && (
                    <Alert id="auth-form-error" variant="destructive" role="alert">
                      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <AlertDescription className="leading-relaxed">
                        {formError}
                      </AlertDescription>
                    </Alert>
                  )}

                  <Button
                    type="submit"
                    className="w-full h-11 font-semibold bg-[#713700] hover:bg-[#5A2C00] text-white dark:bg-[#E1B16E] dark:hover:bg-[#D4A25D] dark:text-[#0A1527] gap-2"
                  >
                    <span>{a.backupContinueButton}</span>
                    <DirectionalArrow className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </motion.form>
              )}

              {stage === "verify_2fa" && (
                <motion.form
                  key="step-verify-2fa"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  noValidate
                  onSubmit={(e) => void handleVerifyTwoFactor(e)}
                  className="space-y-4"
                >
                  <div className="space-y-1.5 text-start">
                    <div className="flex items-center gap-2">
                      <KeyRound
                        className="w-5 h-5 text-[#713700] dark:text-[#E1B16E] shrink-0"
                        aria-hidden="true"
                      />
                      <h1
                        ref={headingRef}
                        tabIndex={-1}
                        className="text-lg font-bold text-[#1F1A14] dark:text-[#F8FAFC] leading-relaxed focus:outline-none"
                      >
                        {a.verify2faHeading}
                      </h1>
                    </div>
                    <p className="text-sm text-[#6B5E4F] dark:text-[#CBD5E1] leading-relaxed">
                      {a.verify2faDesc}
                    </p>
                  </div>

                  {/* Mode Switcher */}
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#EEE7DA] dark:bg-[#1C2C42] p-1 border border-[#E6DED1] dark:border-[#2B3F59]">
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyMode("totp");
                        setFormError(null);
                      }}
                      className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                        verifyMode === "totp"
                          ? "bg-white text-[#713700] shadow-sm dark:bg-[#0A1527] dark:text-[#E1B16E]"
                          : "text-[#6B5E4F] dark:text-[#94A3B8]"
                      }`}
                    >
                      {a.verifyModeTotp}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyMode("backup");
                        setFormError(null);
                      }}
                      className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                        verifyMode === "backup"
                          ? "bg-white text-[#713700] shadow-sm dark:bg-[#0A1527] dark:text-[#E1B16E]"
                          : "text-[#6B5E4F] dark:text-[#94A3B8]"
                      }`}
                    >
                      {a.verifyModeBackup}
                    </button>
                  </div>

                  {verifyMode === "totp" ? (
                    <div className="space-y-1.5 text-start">
                      <Label
                        htmlFor="admin-verify-totp"
                        className="text-xs font-semibold text-[#1F1A14] dark:text-[#E2E8F0] leading-relaxed"
                      >
                        {a.verifyTotpLabel}
                      </Label>
                      <p
                        id="admin-verify-totp-hint"
                        className="text-xs text-[#6B5E4F] dark:text-[#94A3B8] leading-relaxed"
                      >
                        {a.verifyTotpHint}
                      </p>
                      <Input
                        ref={verifyCodeInputRef}
                        id="admin-verify-totp"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete="one-time-code"
                        maxLength={6}
                        dir="ltr"
                        placeholder="123456"
                        value={verifyTotpCode}
                        aria-invalid={Boolean(formError)}
                        aria-describedby={
                          formError
                            ? "admin-verify-totp-hint auth-form-error"
                            : "admin-verify-totp-hint"
                        }
                        onChange={(e) => {
                          setVerifyTotpCode(sanitizeTotpDigits(e.target.value));
                          if (formError) setFormError(null);
                        }}
                        className="h-11 text-center font-mono text-xl font-bold tracking-[0.3em] bg-[#FAF7F0] dark:bg-[#0A1527] border-[#E6DED1] dark:border-[#2B3F59]"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5 text-start">
                      <Label
                        htmlFor="admin-verify-backup"
                        className="text-xs font-semibold text-[#1F1A14] dark:text-[#E2E8F0] leading-relaxed"
                      >
                        {a.verifyBackupLabel}
                      </Label>
                      <p
                        id="admin-verify-backup-hint"
                        className="text-xs text-[#6B5E4F] dark:text-[#94A3B8] leading-relaxed"
                      >
                        {a.verifyBackupHint}
                      </p>
                      <Input
                        ref={verifyBackupInputRef}
                        id="admin-verify-backup"
                        type="text"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        maxLength={12}
                        dir="ltr"
                        placeholder={a.verifyBackupPlaceholder}
                        value={verifyBackupCode}
                        aria-invalid={Boolean(formError)}
                        aria-describedby={
                          formError
                            ? "admin-verify-backup-hint auth-form-error"
                            : "admin-verify-backup-hint"
                        }
                        onChange={(e) => {
                          setVerifyBackupCode(normalizeBackupCodeInput(e.target.value));
                          if (formError) setFormError(null);
                        }}
                        className="h-11 text-center font-mono text-lg font-bold tracking-widest bg-[#FAF7F0] dark:bg-[#0A1527] border-[#E6DED1] dark:border-[#2B3F59]"
                      />
                      {backupCodesRemaining !== null && (
                        <p className="text-[11px] text-[#6B5E4F] dark:text-[#94A3B8]">
                          {a.verifyRemainingCodesPrefix}{" "}
                          <strong className="text-[#1F1A14] dark:text-[#F8FAFC]">
                            {formatLocaleNumber(backupCodesRemaining, language)}
                          </strong>
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex items-start gap-2.5 text-start">
                    <Checkbox
                      id="trust-device-verify"
                      checked={trustDevice}
                      onCheckedChange={(checked) => setTrustDevice(checked === true)}
                      className="mt-0.5"
                    />
                    <div className="space-y-0.5">
                      <Label
                        htmlFor="trust-device-verify"
                        className="text-xs font-medium leading-relaxed cursor-pointer"
                      >
                        {a.trustDeviceCheckbox}
                      </Label>
                      <p className="text-[11px] text-[#6B5E4F] dark:text-[#94A3B8] leading-relaxed">
                        {a.trustDeviceHint}
                      </p>
                    </div>
                  </div>

                  {formError && (
                    <Alert id="auth-form-error" variant="destructive" role="alert">
                      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <AlertDescription className="leading-relaxed">
                        {formError}
                      </AlertDescription>
                    </Alert>
                  )}

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-11 font-semibold bg-[#713700] hover:bg-[#5A2C00] text-white dark:bg-[#E1B16E] dark:hover:bg-[#D4A25D] dark:text-[#0A1527] gap-2"
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>{a.verifying2faButton}</span>
                      </>
                    ) : (
                      <>
                        <span>{a.verify2faButton}</span>
                        <DirectionalArrow className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={resetToEmailStep}
                      className="text-xs text-[#6B5E4F] hover:text-[#713700] dark:text-[#94A3B8] dark:hover:text-[#E1B16E] underline"
                    >
                      {a.useDifferentEmail}
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </div>

          {/* Card Footer (matches Figma EM-01 Warm Ivory / Dark Obsidian Footer) */}
          <div className="px-6 py-3.5 border-t border-[#E6DED1] bg-[#EEE7DA] text-[#6B5E4F] dark:border-[#2B3F59] dark:bg-[#101C2E] dark:text-[#94A3B8] flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span>QurApp Security · Email + TOTP 2FA</span>
            <span>Resend · RFC 6238</span>
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-[11px] text-[#6B5E4F] dark:text-[#94A3B8] px-4">
        <span>Your Quran. Your Community. Your Journey.</span>
      </footer>
    </div>
  );
};

export default Auth;
