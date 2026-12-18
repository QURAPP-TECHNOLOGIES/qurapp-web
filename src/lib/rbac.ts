export const DASHBOARD_ROLES = [
  "SUPER_ADMIN",
  "MODERATOR",
  "CONTENT_EDITOR",
  "SCHOLAR_VERIFIER",
  "FINANCE_ADMIN",
  "ANALYST",
] as const;

export type DashboardRole = (typeof DASHBOARD_ROLES)[number];

export interface RoleMetadata {
  id: DashboardRole;
  label: string;
  shortLabel: string;
  badgeClass: string;
}

export const ROLE_METADATA: Record<DashboardRole, RoleMetadata> = {
  SUPER_ADMIN: {
    id: "SUPER_ADMIN",
    label: "Super Admin",
    shortLabel: "Super Admin",
    badgeClass: "bg-primary/15 text-primary border-primary/30",
  },
  MODERATOR: {
    id: "MODERATOR",
    label: "Moderator",
    shortLabel: "Moderator",
    badgeClass: "bg-amber-500/15 text-amber-500 border-amber-500/30",
  },
  CONTENT_EDITOR: {
    id: "CONTENT_EDITOR",
    label: "Content Editor",
    shortLabel: "Content",
    badgeClass: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  },
  SCHOLAR_VERIFIER: {
    id: "SCHOLAR_VERIFIER",
    label: "Scholar Verifier",
    shortLabel: "Scholars",
    badgeClass: "bg-sky-500/15 text-sky-500 border-sky-500/30",
  },
  FINANCE_ADMIN: {
    id: "FINANCE_ADMIN",
    label: "Finance Admin",
    shortLabel: "Finance",
    badgeClass: "bg-purple-500/15 text-purple-500 border-purple-500/30",
  },
  ANALYST: {
    id: "ANALYST",
    label: "Analyst",
    shortLabel: "Analyst",
    badgeClass: "bg-cyan-500/15 text-cyan-500 border-cyan-500/30",
  },
};

export const TAB_ALLOWED_ROLES: Record<string, readonly DashboardRole[]> = {
  dashboard: DASHBOARD_ROLES,
  "home-banners": ["SUPER_ADMIN", "CONTENT_EDITOR"],
  "global-rooms": ["SUPER_ADMIN", "MODERATOR"],
  qmentor: ["SUPER_ADMIN", "ANALYST"],
  "qurai-router": ["SUPER_ADMIN", "ANALYST"],
  "quran-assets": ["SUPER_ADMIN", "CONTENT_EDITOR"],
  "hisnul-muslim": ["SUPER_ADMIN", "CONTENT_EDITOR", "MODERATOR"],
  gallery: ["SUPER_ADMIN", "CONTENT_EDITOR"],
  shamela: ["SUPER_ADMIN", "CONTENT_EDITOR"],
  "hadith-ingest": ["SUPER_ADMIN", "CONTENT_EDITOR"],
  "quran-canonical": ["SUPER_ADMIN", "CONTENT_EDITOR"],
  moderation: ["SUPER_ADMIN", "MODERATOR"],
  users: ["SUPER_ADMIN", "SCHOLAR_VERIFIER"],
  scholars: ["SUPER_ADMIN", "SCHOLAR_VERIFIER"],
  emails: ["SUPER_ADMIN", "MODERATOR"],
  notifications: ["SUPER_ADMIN", "MODERATOR", "CONTENT_EDITOR"],
  donations: ["SUPER_ADMIN", "FINANCE_ADMIN"],
  billing: ["SUPER_ADMIN", "FINANCE_ADMIN"],
  content: ["SUPER_ADMIN", "CONTENT_EDITOR"],
  analytics: ["SUPER_ADMIN", "ANALYST", "FINANCE_ADMIN", "MODERATOR"],
  "analytics-growth": ["SUPER_ADMIN", "ANALYST", "FINANCE_ADMIN"],
  "analytics-engagement": ["SUPER_ADMIN", "ANALYST", "MODERATOR"],
  "analytics-live-audio": ["SUPER_ADMIN", "ANALYST", "MODERATOR"],
  "analytics-recommendations": ["SUPER_ADMIN", "ANALYST", "CONTENT_EDITOR"],
  "analytics-content-ai": ["SUPER_ADMIN", "ANALYST", "CONTENT_EDITOR"],
  "analytics-revenue-campaigns": ["SUPER_ADMIN", "FINANCE_ADMIN", "ANALYST"],
  "analytics-operations": ["SUPER_ADMIN", "ANALYST", "MODERATOR"],
  "audit-logs": ["SUPER_ADMIN", "MODERATOR", "FINANCE_ADMIN", "ANALYST"],
  settings: ["SUPER_ADMIN"],
  "settings-flags": ["SUPER_ADMIN"],
  security: DASHBOARD_ROLES,
};

const LEGACY_SUPER_ADMIN_ALIASES = new Set([
  "ADMIN",
  "ADMINISTRATOR",
  "SUPERADMIN",
  "SUPER_ADMIN",
]);

const ROLE_ORDER = new Map<DashboardRole, number>(
  DASHBOARD_ROLES.map((role, index) => [role, index]),
);

function flattenTokens(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.flatMap((entry) => flattenTokens(entry));
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return flattenTokens(parsed);
        }
      } catch {
        // Fall through to comma splitting
      }
    }
    return trimmed
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Normalizes JWT / API / localStorage role strings or arrays into canonical DashboardRole values.
 * Legacy `Admin` / `Administrator` / `SuperAdmin` claims resolve to `SUPER_ADMIN`.
 */
export function normalizeDashboardRoles(raw: unknown): DashboardRole[] {
  const matched = new Set<DashboardRole>();
  for (const token of flattenTokens(raw)) {
    const upper = token.toUpperCase().replace(/[\s-]+/g, "_");
    if (LEGACY_SUPER_ADMIN_ALIASES.has(upper)) {
      matched.add("SUPER_ADMIN");
      continue;
    }
    if ((DASHBOARD_ROLES as readonly string[]).includes(upper)) {
      matched.add(upper as DashboardRole);
    }
  }
  return Array.from(matched).sort(
    (a, b) => (ROLE_ORDER.get(a) ?? 99) - (ROLE_ORDER.get(b) ?? 99),
  );
}

export function hasAnyDashboardRole(roles: readonly DashboardRole[]): boolean {
  return roles.length > 0;
}

export function canAccessTab(
  roles: readonly DashboardRole[],
  tabId: string,
): boolean {
  if (roles.length === 0) return false;
  if (roles.includes("SUPER_ADMIN")) return true;
  const allowed = TAB_ALLOWED_ROLES[tabId];
  if (!allowed) return false;
  return roles.some((role) => allowed.includes(role));
}

export function getDefaultTabForRoles(roles: readonly DashboardRole[]): string {
  if (canAccessTab(roles, "dashboard")) {
    return "dashboard";
  }
  for (const [tabId] of Object.entries(TAB_ALLOWED_ROLES)) {
    if (canAccessTab(roles, tabId)) {
      return tabId;
    }
  }
  return "dashboard";
}

export function hasPermission(
  permissions: readonly string[],
  requiredPermission: string,
): boolean {
  if (permissions.includes("*")) return true;
  return permissions.includes(requiredPermission);
}

export function getRoleMeta(role: DashboardRole): RoleMetadata {
  return ROLE_METADATA[role];
}
