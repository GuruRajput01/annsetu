import { describe, it, expect } from "vitest";
import {
  loginSchema, signupSchema, onboardingSchema, slugify, paymentSettingsSchema, paymentModeAllowed,
  taxRateSchema, taxSettingsSchema, toTaxSettingsRow, formToObject, fieldErrors,
} from "./schemas";

const RATE_ID = "b0000000-0000-4000-8000-000000000001";
const validRegular = {
  taxScheme: "regular", gstin: "09abcde1234f1zy", legalName: "Demo Hospitality Pvt Ltd", tradeName: "Demo Bistro",
  addressLine: "12 Market Road", city: "Ghaziabad", pincode: "201001", stateCode: "09", fssaiLicense: "12345678901234",
  pricesIncludeTax: "on", defaultTaxRateId: RATE_ID, roundTotalToRupee: "on", invoicePrefix: "db", invoiceFooter: "Thanks",
};
const issuesOf = (r: any) => (r.success ? {} : fieldErrors(r.error));

describe("auth schemas", () => {
  it("normalises login email", () => {
    const r = loginSchema.parse({ email: "  Owner@Demo.TEST ", password: "x" });
    expect(r.email).toBe("owner@demo.test");
  });
  it("rejects bad email or empty password", () => {
    expect(loginSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
  it("enforces signup password policy", () => {
    const base = { email: "a@b.co", confirmPassword: "" };
    const t = (password: string) => signupSchema.safeParse({ ...base, password, confirmPassword: password }).success;
    expect(t("short1")).toBe(false);
    expect(t("onlyletterslong")).toBe(false);
    expect(t("1234567890123")).toBe(false);
    expect(t("a".repeat(70) + "12345")).toBe(false); // over 72 bytes
    expect(t("goodpassword123")).toBe(true);
  });
  it("requires matching confirmation", () => {
    const r = signupSchema.safeParse({ email: "a@b.co", password: "goodpassword123", confirmPassword: "different123456" });
    expect(issuesOf(r).confirmPassword).toMatch(/do not match/);
  });
});

describe("onboarding", () => {
  it("slugifies names", () => {
    expect(slugify("Spice Lane & Co.")).toBe("spice-lane-co");
    expect(slugify("  --Demo   Bistro--  ")).toBe("demo-bistro");
    expect(slugify("A".repeat(60)).length).toBe(40);
  });
  it("derives a slug when none is given", () => {
    expect(onboardingSchema.parse({ name: "Demo Bistro", slug: "" })).toEqual({ name: "Demo Bistro", slug: "demo-bistro" });
  });
  it("accepts a custom slug and lowercases it", () => {
    expect(onboardingSchema.parse({ name: "X Cafe", slug: "My-Cafe" }).slug).toBe("my-cafe");
  });
  it.each(["-bad", "bad-", "ab", "has space", "under_score", "admin", "a/b", "x".repeat(41)])("rejects slug %j", (slug) => {
    expect(onboardingSchema.safeParse({ name: "Valid Name", slug }).success).toBe(false);
  });
  it("rejects a name that gives no usable slug", () => {
    expect(onboardingSchema.safeParse({ name: "!!", slug: "" }).success).toBe(false);
  });
});

describe("payment settings", () => {
  it("parses mode and checkbox", () => {
    expect(paymentSettingsSchema.parse({ paymentMode: "both", acceptingOrders: "on" })).toEqual({ paymentMode: "both", acceptingOrders: true });
    expect(paymentSettingsSchema.parse({ paymentMode: "pay_at_counter" }).acceptingOrders).toBe(false);
  });
  it("rejects tampered modes", () => {
    expect(paymentSettingsSchema.safeParse({ paymentMode: "free_food" }).success).toBe(false);
    expect(paymentSettingsSchema.safeParse({}).success).toBe(false);
  });
  it("only allows online payment when Razorpay is configured", () => {
    expect(paymentModeAllowed("pay_at_counter", false)).toBe(true);
    expect(paymentModeAllowed("pay_online", false)).toBe(false);
    expect(paymentModeAllowed("both", false)).toBe(false);
    expect(paymentModeAllowed("both", true)).toBe(true);
  });
});

describe("tax rate", () => {
  it("parses valid rates, including non-standard ones", () => {
    expect(taxRateSchema.parse({ name: " GST 5% ", ratePercent: "5", isActive: "on" })).toEqual({ name: "GST 5%", ratePercent: 5, isActive: true });
    expect(taxRateSchema.parse({ name: "Odd", ratePercent: "12.5" }).ratePercent).toBe(12.5);
    expect(taxRateSchema.parse({ name: "Zero", ratePercent: "0" }).ratePercent).toBe(0);
  });
  it.each(["101", "-1", "5.123", "abc", "", "1e2", "5%"])("rejects rate %j", (ratePercent) => {
    expect(taxRateSchema.safeParse({ name: "X", ratePercent }).success).toBe(false);
  });
  it("rejects a blank name", () => {
    expect(taxRateSchema.safeParse({ name: "  ", ratePercent: "5" }).success).toBe(false);
  });
});

describe("tax settings", () => {
  it("accepts a complete regular setup and normalises it", () => {
    const d = taxSettingsSchema.parse(validRegular);
    expect(d.gstin).toBe("09ABCDE1234F1ZY");
    expect(d.invoicePrefix).toBe("DB");
    const row = toTaxSettingsRow(d);
    expect(row).toMatchObject({ tax_scheme: "regular", gstin: "09ABCDE1234F1ZY", state_code: "09", prices_include_tax: true, default_tax_rate_id: RATE_ID, invoice_prefix: "DB" });
  });
  it("accepts an unregistered setup with almost nothing filled in", () => {
    const d = taxSettingsSchema.parse({ taxScheme: "unregistered", invoicePrefix: "SL" });
    const row = toTaxSettingsRow(d);
    expect(row.gstin).toBe(null);
    expect(row.prices_include_tax).toBe(false);
    expect(row.default_tax_rate_id).toBe(null);
  });
  it("rejects a GSTIN with a wrong check character", () => {
    expect(issuesOf(taxSettingsSchema.safeParse({ ...validRegular, gstin: "09ABCDE1234F1ZX" })).gstin).toMatch(/check character/);
  });
  it("rejects a GSTIN whose state does not match the selected state", () => {
    expect(issuesOf(taxSettingsSchema.safeParse({ ...validRegular, stateCode: "27" })).stateCode).toMatch(/does not match/);
  });
  it("requires legal details for registered businesses", () => {
    const e = issuesOf(taxSettingsSchema.safeParse({ taxScheme: "composition", invoicePrefix: "X" }));
    expect(Object.keys(e).sort()).toEqual(["addressLine", "gstin", "legalName", "stateCode"]);
  });
  it("requires a default rate for regular so billing never charges 0% by accident", () => {
    const { defaultTaxRateId: _ignored, ...rest } = validRegular;
    expect(issuesOf(taxSettingsSchema.safeParse(rest)).defaultTaxRateId).toMatch(/Create a tax rate/);
  });
  it("does not require a default rate for composition", () => {
    const { defaultTaxRateId: _ignored, ...rest } = validRegular;
    expect(taxSettingsSchema.safeParse({ ...rest, taxScheme: "composition" }).success).toBe(true);
  });
  it("rejects a GSTIN on an unregistered business", () => {
    expect(issuesOf(taxSettingsSchema.safeParse({ taxScheme: "unregistered", gstin: "09ABCDE1234F1ZY", invoicePrefix: "X" })).gstin).toMatch(/no GSTIN/);
  });
  it.each([
    ["pincode", "012345"], ["pincode", "20100"], ["fssaiLicense", "123"], ["invoicePrefix", "TOOLONG"],
    ["invoicePrefix", "A-B"], ["defaultTaxRateId", "not-a-uuid"], ["taxScheme", "gold"],
  ])("rejects %s = %j", (field, value) => {
    expect(taxSettingsSchema.safeParse({ ...validRegular, [field]: value }).success).toBe(false);
  });
  it("ignores unknown fields such as a tampered restaurant_id", () => {
    const d: any = taxSettingsSchema.parse({ ...validRegular, restaurant_id: "other", restaurantId: "other" });
    expect("restaurant_id" in toTaxSettingsRow(d)).toBe(false);
  });
});

describe("formToObject", () => {
  it("keeps only string values", () => {
    const fd = new FormData();
    fd.set("a", "1");
    fd.set("f", new Blob(["x"]), "x.txt");
    expect(formToObject(fd)).toEqual({ a: "1" });
  });
});
