/**
 * End-to-end tests against the LOCAL stack. Prerequisites:
 *   npm run db:reset && npm run seed:users, and DEMO_USER_PASSWORD exported in your shell.
 * Run: npm run test:e2e
 */
import { test, expect, type Page } from "@playwright/test";

const PASSWORD = process.env.DEMO_USER_PASSWORD;
test.skip(!PASSWORD, "Set DEMO_USER_PASSWORD (same value used for seed:users)");

async function login(page: Page, email: string, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD!);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("logged-out visitors are sent to login and returned afterwards", async ({ page }) => {
  await page.goto("/admin/demo-bistro/settings/tax");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fdemo-bistro%2Fsettings%2Ftax/);
  await page.getByLabel("Email").fill("owner@demo-bistro.test");
  await page.getByLabel("Password").fill(PASSWORD!);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/admin\/demo-bistro\/settings\/tax/);
});

test("wrong password gives one generic message", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("owner@demo-bistro.test");
  await page.getByLabel("Password").fill("definitely-wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert")).toContainText("Email or password is incorrect");
  await page.getByLabel("Email").fill("nobody@nowhere.test");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert")).toContainText("Email or password is incorrect"); // same text: no account enumeration
});

test("open-redirect attempts stay on our site", async ({ page }) => {
  await login(page, "owner@demo-bistro.test", "//evil.example.com");
  await expect(page).toHaveURL(/localhost:3000\/admin/);
});

test("owner reaches the admin area and sees both settings pages", async ({ page }) => {
  await login(page, "owner@demo-bistro.test");
  await expect(page).toHaveURL(/\/admin\/demo-bistro$/);
  await expect(page.getByText("Demo Bistro").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "GST and invoices" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Payments" })).toBeVisible();
});

test("kitchen staff are kept out of the admin area", async ({ page }) => {
  await login(page, "kitchen@demo-bistro.test");
  await expect(page).toHaveURL(/\/kitchen\/demo-bistro/);
  await page.goto("/admin/demo-bistro/settings/tax");
  await expect(page).toHaveURL(/\/kitchen\/demo-bistro/);
});

test("a manager can view GST settings but not edit them, and can change payments", async ({ page }) => {
  await login(page, "manager@demo-bistro.test");
  await page.goto("/admin/demo-bistro/settings/tax");
  await expect(page.getByText("Only the owner can change them")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save GST settings" })).toHaveCount(0);
  await page.goto("/admin/demo-bistro/settings/payments");
  await page.getByRole("button", { name: "Save payment settings" }).click();
  await expect(page.getByRole("status")).toContainText("Payment settings saved");
});

test("an owner cannot open another restaurant", async ({ page }) => {
  await login(page, "owner@demo-bistro.test");
  const res = await page.goto("/admin/spice-lane");
  expect(res?.status()).toBe(404);
});

test("owner GST form rejects a bad GSTIN and saves a good one", async ({ page }) => {
  await login(page, "owner@demo-bistro.test");
  await page.goto("/admin/demo-bistro/settings/tax");
  await page.getByLabel("GSTIN").fill("09ABCDE1234F1ZX"); // wrong check character
  await page.getByRole("button", { name: "Save GST settings" }).click();
  await expect(page.getByRole("alert")).toContainText("check character");
  await page.getByLabel("GSTIN").fill("09ABCDE1234F1ZY");
  await page.getByRole("button", { name: "Save GST settings" }).click();
  await expect(page.getByRole("status")).toContainText("GST settings saved");
});

test("owner can add and then delete an unused tax rate", async ({ page }) => {
  await login(page, "owner@demo-bistro.test");
  await page.goto("/admin/demo-bistro/settings/tax");
  await page.getByLabel("New rate name").fill("E2E temp rate");
  await page.getByLabel("Rate (%)").last().fill("12.5");
  await page.getByRole("button", { name: "Add rate" }).click();
  const row = page.locator("li", { has: page.locator('input[value="E2E temp rate"]') });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Delete" }).click();
  await expect(page.locator('input[value="E2E temp rate"]')).toHaveCount(0);
});

test("a rate that is the default cannot be deleted", async ({ page }) => {
  await login(page, "owner@demo-bistro.test");
  await page.goto("/admin/demo-bistro/settings/tax");
  const row = page.locator("li", { has: page.locator('input[value="GST 5%"]') });
  await row.getByRole("button", { name: "Delete" }).click();
  await expect(row.getByRole("alert")).toContainText("in use");
});
