import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Laptop,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/shell/ConfirmDialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { useLanguage } from "@/i18n/LanguageContext";
import { AdminApiError, adminDelete, adminGet, adminPost } from "@/lib/adminApi";
import { TRUSTED_DEVICE_STORAGE_KEY } from "@/lib/api";
import {
  downloadBackupCodesFile,
  generateQrDataUrl,
  isValidTotpDigits,
  resolveAuthErrorMessage,
  sanitizeTotpDigits,
} from "@/lib/auth2faUtils";
import {
  formatLocaleDateTime,
  formatLocaleNumber,
  isolateBidi,
} from "@/lib/localeFormat";

interface TrustedDeviceItem {
  id: string;
  deviceLabel: string;
  ipAddress: string | null;
  lastUsedAt: string;
  expiresAt: string;
  createdAt: string;
}

interface TwoFactorStatusResponse {
  ok: boolean;
  isEnabled: boolean;
  enabledAt: string | null;
  lastVerifiedAt: string | null;
  backupCodesGeneratedAt: string | null;
  backupCodesRemaining: number;
  trustedDevices: TrustedDeviceItem[];
}

interface BeginSetupResponse {
  ok: boolean;
  secret: string;
  otpauthUri: string;
  issuer: string;
  accountName: string;
  isRotation: boolean;
}

interface ConfirmSetupResponse {
  ok: boolean;
  backupCodes: string[];
  remainingBackupCodes: number;
  token?: {
    accessToken?: string;
    refreshToken?: string;
  };
}

interface RegenerateCodesResponse {
  ok: boolean;
  backupCodes: string[];
  remainingBackupCodes: number;
}

const SECURITY_STATUS_QUERY_KEY = ["admin", "auth", "2fa-status"] as const;

export function AdminSecuritySettings() {
  const queryClient = useQueryClient();
  const { language, dir, t } = useLanguage();
  const { session, roles, refreshSession } = useAdminAuth();
  const copy = t.dashboard.auth;
  const isSuperAdmin = roles.includes("SUPER_ADMIN");

  const statusQuery = useQuery({
    queryKey: SECURITY_STATUS_QUERY_KEY,
    queryFn: ({ signal }) =>
      adminGet<TwoFactorStatusResponse>("/api/v1/auth/2fa/status", undefined, signal),
    staleTime: 30_000,
  });

  // Regenerate backup codes state
  const [regenCode, setRegenCode] = useState("");
  const [regenError, setRegenError] = useState<string | null>(null);
  const [freshBackupCodes, setFreshBackupCodes] = useState<string[] | null>(null);
  const regenInputRef = useRef<HTMLInputElement>(null);

  // Rotate authenticator state
  const [rotationState, setRotationState] = useState<{
    secret: string;
    qrDataUrl: string;
    accountName: string;
  } | null>(null);
  const [rotateCode, setRotateCode] = useState("");
  const [rotateError, setRotateError] = useState<string | null>(null);
  const rotateInputRef = useRef<HTMLInputElement>(null);

  // Trusted device revoke confirm state
  const [confirmRevokeAllOpen, setConfirmRevokeAllOpen] = useState(false);

  // Super Admin reset teammate state
  const [resetTarget, setResetTarget] = useState("");
  const [resetActorCode, setResetActorCode] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const resetTargetRef = useRef<HTMLInputElement>(null);
  const resetActorCodeRef = useRef<HTMLInputElement>(null);

  const regenMutation = useMutation({
    mutationFn: (code: string) =>
      adminPost<RegenerateCodesResponse>("/api/v1/auth/2fa/backup-codes/regenerate", {
        code,
        preferredLanguage: language,
      }),
    onSuccess: (data) => {
      setRegenCode("");
      setRegenError(null);
      setFreshBackupCodes(data.backupCodes || []);
      toast.success(copy.regenerateTitle);
      void queryClient.invalidateQueries({ queryKey: SECURITY_STATUS_QUERY_KEY });
    },
    onError: (err) => {
      const apiErr = err instanceof AdminApiError ? err : null;
      const msg = resolveAuthErrorMessage(apiErr?.code, apiErr?.message, copy);
      setRegenError(msg);
      regenInputRef.current?.focus();
    },
  });

  const beginRotationMutation = useMutation({
    mutationFn: () => adminPost<BeginSetupResponse>("/api/v1/auth/2fa/setup/begin", {}),
    onSuccess: async (data) => {
      try {
        const qrDataUrl = await generateQrDataUrl(data.otpauthUri);
        setRotationState({
          secret: data.secret,
          qrDataUrl,
          accountName: data.accountName,
        });
        setRotateCode("");
        setRotateError(null);
      } catch {
        toast.error(copy.genericAuthError);
      }
    },
    onError: (err) => {
      const apiErr = err instanceof AdminApiError ? err : null;
      toast.error(resolveAuthErrorMessage(apiErr?.code, apiErr?.message, copy));
    },
  });

  const confirmRotationMutation = useMutation({
    mutationFn: (code: string) =>
      adminPost<ConfirmSetupResponse>("/api/v1/auth/2fa/setup/confirm", {
        code,
        preferredLanguage: language,
      }),
    onSuccess: (data) => {
      if (data.token?.accessToken) {
        localStorage.setItem("token", data.token.accessToken);
      }
      if (data.token?.refreshToken) {
        localStorage.setItem("refreshToken", data.token.refreshToken);
      }
      localStorage.removeItem(TRUSTED_DEVICE_STORAGE_KEY);
      setRotationState(null);
      setRotateCode("");
      setRotateError(null);
      if (Array.isArray(data.backupCodes) && data.backupCodes.length > 0) {
        setFreshBackupCodes(data.backupCodes);
      }
      toast.success(copy.statusEnabledBadge);
      void queryClient.invalidateQueries({ queryKey: SECURITY_STATUS_QUERY_KEY });
      void refreshSession();
    },
    onError: (err) => {
      const apiErr = err instanceof AdminApiError ? err : null;
      setRotateError(resolveAuthErrorMessage(apiErr?.code, apiErr?.message, copy));
      rotateInputRef.current?.focus();
    },
  });

  const revokeOneMutation = useMutation({
    mutationFn: (deviceId: string) =>
      adminDelete(`/api/v1/auth/2fa/trusted-devices/${encodeURIComponent(deviceId)}`),
    onSuccess: () => {
      toast.success(copy.deviceRevokedToast);
      void queryClient.invalidateQueries({ queryKey: SECURITY_STATUS_QUERY_KEY });
    },
    onError: (err) => {
      const apiErr = err instanceof AdminApiError ? err : null;
      toast.error(apiErr?.message || copy.genericAuthError);
    },
  });

  const revokeAllMutation = useMutation({
    mutationFn: () => adminDelete("/api/v1/auth/2fa/trusted-devices"),
    onSuccess: () => {
      localStorage.removeItem(TRUSTED_DEVICE_STORAGE_KEY);
      setConfirmRevokeAllOpen(false);
      toast.success(copy.allDevicesRevokedToast);
      void queryClient.invalidateQueries({ queryKey: SECURITY_STATUS_QUERY_KEY });
    },
    onError: (err) => {
      setConfirmRevokeAllOpen(false);
      const apiErr = err instanceof AdminApiError ? err : null;
      toast.error(apiErr?.message || copy.genericAuthError);
    },
  });

  const adminResetMutation = useMutation({
    mutationFn: ({ target, code }: { target: string; code: string }) =>
      adminPost("/api/v1/auth/2fa/admin-reset", {
        targetUserId: target,
        targetEmail: target.includes("@") ? target : undefined,
        code,
        preferredLanguage: language,
      }),
    onSuccess: () => {
      setConfirmResetOpen(false);
      setResetTarget("");
      setResetActorCode("");
      setResetError(null);
      toast.success(copy.adminResetSuccessToast);
    },
    onError: (err) => {
      setConfirmResetOpen(false);
      const apiErr = err instanceof AdminApiError ? err : null;
      const msg = resolveAuthErrorMessage(apiErr?.code, apiErr?.message, copy);
      setResetError(msg);
      resetActorCodeRef.current?.focus();
    },
  });

  const handleCopyCodes = async (codes: readonly string[]) => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      toast.success(copy.backupCopiedToast);
    } catch {
      toast.error(copy.genericAuthError);
    }
  };

  const statusData = statusQuery.data;
  const trustedDevices = statusData?.trustedDevices ?? [];

  return (
    <div dir={dir} className="space-y-6 max-w-5xl min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground leading-relaxed">
              {copy.securitySettingsTitle}
            </h1>
            {statusData && (
              <Badge
                variant="outline"
                className={
                  statusData.isEnabled
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                }
              >
                {statusData.isEnabled ? copy.statusEnabledBadge : copy.statusDisabledBadge}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {copy.securitySettingsSubtitle}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-2 shrink-0"
          onClick={() => void statusQuery.refetch()}
          disabled={statusQuery.isFetching}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${statusQuery.isFetching ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {t.dashboard.shell.refreshAria}
        </Button>
      </div>

      {/* Status summary tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="leading-relaxed">
              {copy.enabledSinceLabel}
            </CardDescription>
            <CardTitle className="text-base font-semibold">
              {statusData?.enabledAt
                ? formatLocaleDateTime(statusData.enabledAt, language)
                : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="leading-relaxed">
              {copy.lastVerifiedLabel}
            </CardDescription>
            <CardTitle className="text-base font-semibold">
              {statusData?.lastVerifiedAt
                ? formatLocaleDateTime(statusData.lastVerifiedAt, language)
                : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="leading-relaxed">
              {copy.backupRemainingLabel}
            </CardDescription>
            <CardTitle className="text-base font-semibold">
              {statusData
                ? formatLocaleNumber(statusData.backupCodesRemaining, language)
                : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {freshBackupCodes && freshBackupCodes.length > 0 && (
        <Card className="border-[#E1B16E]/60 bg-[#FDF3E3]/60 dark:bg-[#2A2215]/60">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2
                  className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <CardTitle className="text-base leading-relaxed">
                  {copy.backupStepHeading}
                </CardTitle>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => void handleCopyCodes(freshBackupCodes)}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {copy.backupCopyAll}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() =>
                    downloadBackupCodesFile(freshBackupCodes, session?.email)
                  }
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  {copy.backupDownloadTxt}
                </Button>
              </div>
            </div>
            <CardDescription className="leading-relaxed">
              {copy.backupStepDesc}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              dir="ltr"
              className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-lg border border-border bg-background/80 p-3 font-mono text-sm"
            >
              {freshBackupCodes.map((code) => (
                <div
                  key={code}
                  className="rounded border border-border/60 bg-muted/40 px-2.5 py-1.5 text-center font-semibold tracking-wider text-foreground"
                >
                  {code}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Regenerate Backup Codes */}
        <Card className="min-w-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
              <CardTitle className="text-base leading-relaxed">
                {copy.regenerateTitle}
              </CardTitle>
            </div>
            <CardDescription className="leading-relaxed">
              {copy.regenerateDesc}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              noValidate
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!isValidTotpDigits(regenCode)) {
                  setRegenError(copy.setupErrorInvalidCode);
                  regenInputRef.current?.focus();
                  return;
                }
                setRegenError(null);
                regenMutation.mutate(regenCode.trim());
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="regen-totp-code" className="leading-relaxed">
                  {copy.regenerateCodeLabel}
                </Label>
                <p id="regen-totp-hint" className="text-xs text-muted-foreground leading-relaxed">
                  {copy.setupCodeHint}
                </p>
                <Input
                  ref={regenInputRef}
                  id="regen-totp-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  maxLength={6}
                  dir="ltr"
                  placeholder="123456"
                  value={regenCode}
                  aria-invalid={Boolean(regenError)}
                  aria-describedby={regenError ? "regen-totp-hint regen-totp-err" : "regen-totp-hint"}
                  onChange={(e) => {
                    setRegenCode(sanitizeTotpDigits(e.target.value));
                    if (regenError) setRegenError(null);
                  }}
                  className="font-mono tracking-[0.25em]"
                />
              </div>

              {regenError && (
                <Alert id="regen-totp-err" variant="destructive" role="alert">
                  <AlertDescription>{regenError}</AlertDescription>
                </Alert>
              )}

              <Button
                type="submit"
                disabled={regenMutation.isPending}
                className="w-full sm:w-auto"
              >
                {regenMutation.isPending
                  ? copy.regeneratingButton
                  : copy.regenerateButton}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Rotate Authenticator App */}
        <Card className="min-w-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
              <CardTitle className="text-base leading-relaxed">
                {copy.rotateTitle}
              </CardTitle>
            </div>
            <CardDescription className="leading-relaxed">
              {copy.rotateDesc}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!rotationState ? (
              <Button
                type="button"
                variant="outline"
                disabled={beginRotationMutation.isPending}
                onClick={() => beginRotationMutation.mutate()}
              >
                {copy.rotateStartButton}
              </Button>
            ) : (
              <form
                noValidate
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!isValidTotpDigits(rotateCode)) {
                    setRotateError(copy.setupErrorInvalidCode);
                    rotateInputRef.current?.focus();
                    return;
                  }
                  setRotateError(null);
                  confirmRotationMutation.mutate(rotateCode.trim());
                }}
              >
                <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-border bg-muted/40 p-4">
                  <img
                    src={rotationState.qrDataUrl}
                    alt={copy.setupQrAlt}
                    width={160}
                    height={160}
                    className="rounded-lg border border-border bg-white p-1.5 shrink-0"
                  />
                  <div className="space-y-2 min-w-0 w-full">
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {copy.setupManualSecretToggle}
                    </p>
                    <div
                      dir="ltr"
                      className="rounded border border-border bg-background px-2.5 py-2 font-mono text-xs break-all select-all"
                    >
                      {rotationState.secret}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="gap-1.5 h-8 px-2"
                      onClick={() => {
                        void navigator.clipboard
                          .writeText(rotationState.secret)
                          .then(() => toast.success(copy.setupSecretCopied))
                          .catch(() => {});
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {copy.setupCopySecret}
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rotate-totp-code" className="leading-relaxed">
                    {copy.setupCodeLabel}
                  </Label>
                  <p id="rotate-totp-hint" className="text-xs text-muted-foreground leading-relaxed">
                    {copy.setupCodeHint}
                  </p>
                  <Input
                    ref={rotateInputRef}
                    id="rotate-totp-code"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="one-time-code"
                    maxLength={6}
                    dir="ltr"
                    placeholder="123456"
                    value={rotateCode}
                    aria-invalid={Boolean(rotateError)}
                    aria-describedby={rotateError ? "rotate-totp-hint rotate-totp-err" : "rotate-totp-hint"}
                    onChange={(e) => {
                      setRotateCode(sanitizeTotpDigits(e.target.value));
                      if (rotateError) setRotateError(null);
                    }}
                    className="font-mono tracking-[0.25em]"
                  />
                </div>

                {rotateError && (
                  <Alert id="rotate-totp-err" variant="destructive" role="alert">
                    <AlertDescription>{rotateError}</AlertDescription>
                  </Alert>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="submit"
                    disabled={confirmRotationMutation.isPending}
                  >
                    {confirmRotationMutation.isPending
                      ? copy.setupVerifyingButton
                      : copy.rotateConfirmButton}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setRotationState(null);
                      setRotateCode("");
                      setRotateError(null);
                    }}
                  >
                    {copy.rotateCancelButton}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Trusted Browsers */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <Laptop className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <CardTitle className="text-base leading-relaxed">
                  {copy.trustedDevicesTitle}
                </CardTitle>
              </div>
              <CardDescription className="leading-relaxed">
                {copy.trustedDevicesDesc}
              </CardDescription>
            </div>
            {trustedDevices.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-destructive border-destructive/40 hover:bg-destructive/10 shrink-0 gap-1.5"
                onClick={() => setConfirmRevokeAllOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {copy.revokeAllButton}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {trustedDevices.length === 0 ? (
            <p className="text-sm text-muted-foreground leading-relaxed">
              {copy.trustedDevicesEmpty}
            </p>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {trustedDevices.map((dev) => (
                <div
                  key={dev.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {dev.deviceLabel}
                      </span>
                      {dev.ipAddress && (
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {isolateBidi(dev.ipAddress, "ltr")}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {copy.deviceLastUsedLabel}:{" "}
                      {formatLocaleDateTime(dev.lastUsedAt, language)} ·{" "}
                      {copy.deviceExpiresLabel}:{" "}
                      {formatLocaleDateTime(dev.expiresAt, language)}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={revokeOneMutation.isPending}
                    onClick={() => revokeOneMutation.mutate(dev.id)}
                  >
                    {copy.revokeDeviceButton}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* SUPER_ADMIN Teammate 2FA Reset */}
      {isSuperAdmin && (
        <Card className="border-amber-500/30">
          <CardHeader>
            <div className="flex items-center gap-2">
              <UserX className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
              <CardTitle className="text-base leading-relaxed">
                {copy.adminResetTitle}
              </CardTitle>
            </div>
            <CardDescription className="leading-relaxed">
              {copy.adminResetDesc}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              noValidate
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!resetTarget.trim()) {
                  setResetError(copy.emailInvalidError);
                  resetTargetRef.current?.focus();
                  return;
                }
                if (!isValidTotpDigits(resetActorCode)) {
                  setResetError(copy.setupErrorInvalidCode);
                  resetActorCodeRef.current?.focus();
                  return;
                }
                setResetError(null);
                setConfirmResetOpen(true);
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="admin-reset-target" className="leading-relaxed">
                    {copy.adminResetTargetLabel}
                  </Label>
                  <Input
                    ref={resetTargetRef}
                    id="admin-reset-target"
                    type="text"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    dir="ltr"
                    placeholder={copy.adminResetTargetPlaceholder}
                    value={resetTarget}
                    onChange={(e) => {
                      setResetTarget(e.target.value);
                      if (resetError) setResetError(null);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="admin-reset-actor-code" className="leading-relaxed">
                    {copy.adminResetActorCodeLabel}
                  </Label>
                  <Input
                    ref={resetActorCodeRef}
                    id="admin-reset-actor-code"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="one-time-code"
                    maxLength={6}
                    dir="ltr"
                    placeholder="123456"
                    value={resetActorCode}
                    onChange={(e) => {
                      setResetActorCode(sanitizeTotpDigits(e.target.value));
                      if (resetError) setResetError(null);
                    }}
                    className="font-mono tracking-[0.25em]"
                  />
                </div>
              </div>

              {resetError && (
                <Alert variant="destructive" role="alert">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  <AlertDescription>{resetError}</AlertDescription>
                </Alert>
              )}

              <Button type="submit" variant="destructive" disabled={adminResetMutation.isPending}>
                {copy.adminResetButton}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={confirmRevokeAllOpen}
        onOpenChange={setConfirmRevokeAllOpen}
        title={copy.revokeAllConfirmTitle}
        description={copy.revokeAllConfirmDesc}
        confirmLabel={copy.revokeConfirmAction}
        cancelLabel={copy.cancelAction}
        loading={revokeAllMutation.isPending}
        onConfirm={() => revokeAllMutation.mutate()}
      />

      <ConfirmDialog
        open={confirmResetOpen}
        onOpenChange={setConfirmResetOpen}
        title={copy.adminResetConfirmTitle}
        description={copy.adminResetConfirmDesc}
        confirmLabel={copy.adminResetButton}
        cancelLabel={copy.cancelAction}
        loading={adminResetMutation.isPending}
        onConfirm={() =>
          adminResetMutation.mutate({
            target: resetTarget.trim(),
            code: resetActorCode.trim(),
          })
        }
      />
    </div>
  );
}
