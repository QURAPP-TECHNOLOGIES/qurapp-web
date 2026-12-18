import { describe, expect, it } from "vitest";
import {
  DASHBOARD_ROLES,
  TAB_ALLOWED_ROLES,
  canAccessTab,
  getDefaultTabForRoles,
  getRoleMeta,
  hasAnyDashboardRole,
  hasPermission,
  normalizeDashboardRoles,
} from "@/lib/rbac";

describe("rbac role normalization and access control", () => {
  it("defines the 6 specialized dashboard roles", () => {
    expect(DASHBOARD_ROLES).toEqual([
      "SUPER_ADMIN",
      "MODERATOR",
      "CONTENT_EDITOR",
      "SCHOLAR_VERIFIER",
      "FINANCE_ADMIN",
      "ANALYST",
    ]);
  });

  it("normalizes legacy aliases, comma-delimited strings, and JSON arrays into canonical order", () => {
    expect(normalizeDashboardRoles("Admin")).toEqual(["SUPER_ADMIN"]);
    expect(normalizeDashboardRoles(["Administrator", "SuperAdmin"])).toEqual(["SUPER_ADMIN"]);
    expect(normalizeDashboardRoles('["FINANCE_ADMIN","MODERATOR"]')).toEqual([
      "MODERATOR",
      "FINANCE_ADMIN",
    ]);
    expect(normalizeDashboardRoles("analyst, content-editor, unknown_role")).toEqual([
      "CONTENT_EDITOR",
      "ANALYST",
    ]);
    expect(normalizeDashboardRoles(null)).toEqual([]);
    expect(normalizeDashboardRoles("")).toEqual([]);
  });

  it("enforces tab permissions across all 6 role boundaries", () => {
    expect(canAccessTab([], "dashboard")).toBe(false);
    expect(canAccessTab(["SUPER_ADMIN"], "settings")).toBe(true);
    expect(canAccessTab(["SUPER_ADMIN"], "nonexistent-tab")).toBe(true);

    expect(canAccessTab(["MODERATOR"], "moderation")).toBe(true);
    expect(canAccessTab(["MODERATOR"], "global-rooms")).toBe(true);
    expect(canAccessTab(["MODERATOR"], "donations")).toBe(false);
    expect(canAccessTab(["MODERATOR"], "settings")).toBe(false);

    expect(canAccessTab(["CONTENT_EDITOR"], "home-banners")).toBe(true);
    expect(canAccessTab(["CONTENT_EDITOR"], "quran-assets")).toBe(true);
    expect(canAccessTab(["CONTENT_EDITOR"], "shamela")).toBe(true);
    expect(canAccessTab(["CONTENT_EDITOR"], "audit-logs")).toBe(false);
    expect(canAccessTab(["CONTENT_EDITOR"], "donations")).toBe(false);

    expect(canAccessTab(["SCHOLAR_VERIFIER"], "users")).toBe(true);
    expect(canAccessTab(["SCHOLAR_VERIFIER"], "dashboard")).toBe(true);
    expect(canAccessTab(["SCHOLAR_VERIFIER"], "analytics")).toBe(false);

    expect(canAccessTab(["FINANCE_ADMIN"], "donations")).toBe(true);
    expect(canAccessTab(["FINANCE_ADMIN"], "analytics")).toBe(true);
    expect(canAccessTab(["FINANCE_ADMIN"], "audit-logs")).toBe(true);
    expect(canAccessTab(["FINANCE_ADMIN"], "moderation")).toBe(false);

    expect(canAccessTab(["ANALYST"], "analytics")).toBe(true);
    expect(canAccessTab(["ANALYST"], "qurai-router")).toBe(true);
    expect(canAccessTab(["ANALYST"], "qmentor")).toBe(true);
    expect(canAccessTab(["ANALYST"], "audit-logs")).toBe(true);
    expect(canAccessTab(["ANALYST"], "settings")).toBe(false);

    expect(Object.keys(TAB_ALLOWED_ROLES).length).toBeGreaterThan(10);
  });

  it("computes default tab, role presence, permissions, and metadata", () => {
    expect(hasAnyDashboardRole([])).toBe(false);
    expect(hasAnyDashboardRole(["ANALYST"])).toBe(true);
    expect(getDefaultTabForRoles(["FINANCE_ADMIN"])).toBe("dashboard");
    expect(hasPermission(["*"], "settings:write")).toBe(true);
    expect(hasPermission(["audit:read"], "audit:read")).toBe(true);
    expect(hasPermission(["audit:read"], "donations:write")).toBe(false);
    expect(getRoleMeta("SCHOLAR_VERIFIER").label).toBe("Scholar Verifier");
  });
});
