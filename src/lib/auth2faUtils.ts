import QRCode from "qrcode";
import type { AuthTranslations } from "@/i18n/authTranslations";

export function sanitizeTotpDigits(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 6);
}

export function isValidTotpDigits(value: string): boolean {
  return /^\d{6}$/.test(value.trim());
}

export function normalizeBackupCodeInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 12);
}

export function isValidBackupCodeFormat(value: string): boolean {
  const compact = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return compact.length >= 8;
}

export async function generateQrDataUrl(otpauthUri: string): Promise<string> {
  return QRCode.toDataURL(otpauthUri, {
    width: 220,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark: "#1F1A14",
      light: "#FFFFFF",
    },
  });
}

export function downloadBackupCodesFile(
  codes: readonly string[],
  accountLabel?: string | null,
): void {
  const header = [
    "QurApp Admin — Two-Factor Recovery Backup Codes",
    accountLabel ? `Account: ${accountLabel}` : null,
    `Generated: ${new Date().toISOString()}`,
    "Each code works once. Store this file in a secure password manager.",
    "",
  ]
    .filter(Boolean)
    .join("\n");

  const body = codes.map((c, idx) => `${String(idx + 1).padStart(2, "0")}. ${c}`).join("\n");
  const blob = new Blob([`${header}\n${body}\n`], {
    type: "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "qurapp-admin-backup-codes.txt";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function resolveAuthErrorMessage(
  errorCode: string | undefined,
  serverMessage: string | undefined,
  copy: AuthTranslations,
): string {
  switch (errorCode) {
    case "admin_access_required":
    case "forbidden":
      return copy.adminAccessDeniedError;
    case "code_already_used":
      return copy.codeAlreadyUsedError;
    case "too_many_attempts":
    case "cooldown_active":
    case "rate_limited":
      return serverMessage || copy.tooManyAttemptsError;
    case "invalid_totp":
    case "invalid_backup_code":
      return serverMessage || copy.setupErrorInvalidCode;
    case "invalid_otp":
    case "otp_expired":
      return serverMessage || copy.otpInvalidError;
    default:
      return serverMessage || copy.genericAuthError;
  }
}
