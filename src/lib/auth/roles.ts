/**
 * Role-based access control (RBAC). This table MIRRORS the database policies in
 * supabase/migrations/0008_rls.sql. The app uses it to decide what to show and which actions to
 * accept; the database enforces the same rules independently, so a bug here can never expose data.
 */
export const ROLES = ["owner", "manager", "kitchen", "waiter"] as const;
export type Role = (typeof ROLES)[number];

export type Permission =
  | "admin.view"
  | "kitchen.view"
  | "settings.payment.write"
  | "settings.tax.read"
  | "settings.tax.write"
  | "menu.write"
  | "reports.view"
  | "team.manage";

const MATRIX: Record<Permission, readonly Role[]> = {
  "admin.view": ["owner", "manager"],
  "kitchen.view": ["owner", "manager", "kitchen", "waiter"],
  "settings.payment.write": ["owner", "manager"],
  "settings.tax.read": ["owner", "manager"],
  "settings.tax.write": ["owner"], // legal identity and tax decisions: owner only
  "menu.write": ["owner", "manager"],
  "reports.view": ["owner", "manager"],
  "team.manage": ["owner"],
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return role != null && MATRIX[permission].includes(role);
}

/** Where a person lands after login, based on what they are allowed to use. */
export function homePathFor(role: Role, slug: string): string {
  return can(role, "admin.view") ? `/admin/${slug}` : `/kitchen/${slug}`;
}

const ALLOWED_NEXT_PREFIX = /^\/(admin|kitchen|onboarding)(\/|$)/;
const FAKE_ORIGIN = "http://redirect-check.invalid";

/**
 * Open-redirect protection. After login we send people to ?next=..., but only to OUR OWN
 * staff pages. Anything else ("//evil.com", "https://evil.com", "/\evil.com", "javascript:...")
 * falls back to a safe default.
 */
export function safeNextPath(next: unknown, fallback = "/admin"): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 300) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(next)) return fallback;
  let url: URL;
  try {
    url = new URL(next, FAKE_ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== FAKE_ORIGIN) return fallback;
  if (!ALLOWED_NEXT_PREFIX.test(url.pathname)) return fallback;
  return url.pathname + url.search;
}
