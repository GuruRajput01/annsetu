import { describe, it, expect } from "vitest";
import { can, homePathFor, isRole, safeNextPath, ROLES, type Permission } from "./roles";

describe("permission matrix", () => {
  const rows: [Permission, Record<string, boolean>][] = [
    ["admin.view", { owner: true, manager: true, kitchen: false, waiter: false }],
    ["kitchen.view", { owner: true, manager: true, kitchen: true, waiter: true }],
    ["settings.payment.write", { owner: true, manager: true, kitchen: false, waiter: false }],
    ["settings.tax.read", { owner: true, manager: true, kitchen: false, waiter: false }],
    ["settings.tax.write", { owner: true, manager: false, kitchen: false, waiter: false }],
    ["team.manage", { owner: true, manager: false, kitchen: false, waiter: false }],
  ];
  for (const [perm, expected] of rows) {
    it(`${perm}`, () => {
      for (const role of ROLES) expect(can(role, perm)).toBe(expected[role]!);
    });
  }
  it("denies when there is no role", () => {
    expect(can(null, "kitchen.view")).toBe(false);
    expect(can(undefined, "admin.view")).toBe(false);
  });
  it("isRole rejects anything that is not a known role", () => {
    expect(isRole("owner")).toBe(true);
    expect(isRole("admin")).toBe(false);
    expect(isRole("OWNER")).toBe(false);
    expect(isRole(undefined)).toBe(false);
  });
  it("sends each role to a page it may use", () => {
    expect(homePathFor("owner", "x-cafe")).toBe("/admin/x-cafe");
    expect(homePathFor("manager", "x-cafe")).toBe("/admin/x-cafe");
    expect(homePathFor("kitchen", "x-cafe")).toBe("/kitchen/x-cafe");
    expect(homePathFor("waiter", "x-cafe")).toBe("/kitchen/x-cafe");
  });
});

describe("safeNextPath (open redirect protection)", () => {
  it("allows our own staff pages", () => {
    expect(safeNextPath("/admin/demo-bistro/settings/tax")).toBe("/admin/demo-bistro/settings/tax");
    expect(safeNextPath("/kitchen/demo-bistro")).toBe("/kitchen/demo-bistro");
    expect(safeNextPath("/onboarding")).toBe("/onboarding");
    expect(safeNextPath("/admin/x?tab=1")).toBe("/admin/x?tab=1");
  });
  it.each([
    "//evil.com",
    "///evil.com",
    "https://evil.com/admin",
    "http://evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "javascript:alert(1)",
    "/admin\r\nSet-Cookie: x=1",
    "admin/relative",
    "/login",
    "/api/health",
    "/administrator",
    "/admin/../etc/passwd/../../login",
    "",
  ])("rejects %j", (bad) => {
    expect(safeNextPath(bad)).toBe("/admin");
  });
  it("rejects non-strings and absurd lengths", () => {
    expect(safeNextPath(undefined)).toBe("/admin");
    expect(safeNextPath(["/admin"])).toBe("/admin");
    expect(safeNextPath("/admin/" + "a".repeat(400))).toBe("/admin");
  });
  it("uses the given fallback", () => {
    expect(safeNextPath("//evil.com", "/onboarding")).toBe("/onboarding");
  });
});
