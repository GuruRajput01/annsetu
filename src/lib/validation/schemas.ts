import { z } from "zod";
import { validateGstin } from "../gst/gstin";

/** Form fields arrive as strings. Blank strings mean "not provided". */
const blankToUndefined = (v: unknown) => (typeof v === "string" ? (v.trim() === "" ? undefined : v.trim()) : v);
const optionalText = (max: number) => z.preprocess(blankToUndefined, z.string().max(max).optional());
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export function formToObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") out[k] = v;
  return out;
}

export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const key = String(i.path[0] ?? "form");
    if (!(key in out)) out[key] = i.message;
  }
  return out;
}

// ---------------------------------------------------------------- auth
const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(200), // no policy check at login
});

export const signupSchema = z
  .object({
    email,
    // 72 bytes is the bcrypt limit used by Supabase Auth.
    password: z
      .string()
      .min(10, "Password must be at least 10 characters")
      .max(72, "Password must be at most 72 characters")
      .refine((p) => /[A-Za-z]/.test(p) && /[0-9]/.test(p), "Password needs at least one letter and one number"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });

// ---------------------------------------------------------------- onboarding
const RESERVED_SLUGS = new Set(["admin", "api", "app", "www", "login", "signup", "kitchen", "onboarding", "auth", "static", "support"]);

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/, "Web address must be 3 to 40 characters: letters, numbers and hyphens")
  .refine((s) => !RESERVED_SLUGS.has(s), "That web address is reserved");

export const onboardingSchema = z
  .object({
    name: z.string().trim().min(2, "Restaurant name must be at least 2 characters").max(120),
    slug: z.preprocess(blankToUndefined, z.string().optional()),
  })
  .transform((d, ctx) => {
    const parsed = slugSchema.safeParse(d.slug ?? slugify(d.name));
    if (!parsed.success) {
      ctx.addIssue({ code: "custom", path: ["slug"], message: parsed.error.issues[0]?.message ?? "Invalid web address" });
      return z.NEVER;
    }
    return { name: d.name, slug: parsed.data };
  });

// ---------------------------------------------------------------- payment settings
export const PAYMENT_MODES = ["pay_at_counter", "pay_online", "both"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const paymentSettingsSchema = z.object({
  paymentMode: z.enum(PAYMENT_MODES, { message: "Choose a payment mode" }),
  acceptingOrders: checkbox,
});

/** Online payment can only be offered when Razorpay keys are configured on the server. */
export function paymentModeAllowed(mode: PaymentMode, razorpayConfigured: boolean): boolean {
  return mode === "pay_at_counter" || razorpayConfigured;
}

// ---------------------------------------------------------------- GST settings
export const TAX_SCHEMES = ["regular", "composition", "unregistered"] as const;

export const taxRateSchema = z.object({
  name: z.string().trim().min(1, "Enter a rate name").max(60),
  ratePercent: z
    .string()
    .trim()
    .regex(/^\d{1,3}(\.\d{1,2})?$/, "Rate must be a number with up to 2 decimals")
    .transform(Number)
    .refine((n) => n >= 0 && n <= 100, "Rate must be between 0 and 100"),
  isActive: checkbox,
});

export const taxSettingsSchema = z
  .object({
    taxScheme: z.enum(TAX_SCHEMES, { message: "Choose a GST scheme" }),
    gstin: z.preprocess((v) => (typeof v === "string" ? blankToUndefined(v.toUpperCase()) : v), z.string().optional()),
    legalName: optionalText(200),
    tradeName: optionalText(200),
    addressLine: optionalText(400),
    city: optionalText(100),
    pincode: z.preprocess(blankToUndefined, z.string().regex(/^[1-9][0-9]{5}$/, "PIN code must be 6 digits").optional()),
    stateCode: z.preprocess(blankToUndefined, z.string().regex(/^[0-9]{2}$/, "Choose a state").optional()),
    fssaiLicense: z.preprocess(blankToUndefined, z.string().regex(/^[0-9]{14}$/, "FSSAI licence number is 14 digits").optional()),
    pricesIncludeTax: checkbox,
    defaultTaxRateId: z.preprocess(blankToUndefined, z.string().uuid("Choose a valid default rate").optional()),
    roundTotalToRupee: checkbox,
    invoicePrefix: z.preprocess(
      (v) => (typeof v === "string" ? v.trim().toUpperCase() : v),
      z.string().regex(/^[A-Z0-9]{1,4}$/, "Invoice prefix must be 1 to 4 letters or numbers"),
    ),
    invoiceFooter: optionalText(300),
  })
  .superRefine((d, ctx) => {
    const add = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });

    if (d.taxScheme === "unregistered") {
      if (d.gstin) add("gstin", "Unregistered businesses have no GSTIN. Choose Regular or Composition, or clear the GSTIN.");
    } else {
      if (!d.gstin) add("gstin", "GSTIN is required for GST-registered businesses");
      if (!d.legalName) add("legalName", "Legal name is required for GST invoices");
      if (!d.addressLine) add("addressLine", "Address is required for GST invoices");
      if (!d.stateCode) add("stateCode", "State is required for GST invoices");
    }
    if (d.gstin) {
      const g = validateGstin(d.gstin);
      if (!g.valid) add("gstin", g.reason);
      else if (d.stateCode && g.stateCode !== d.stateCode) add("stateCode", `GSTIN starts with ${g.stateCode}, which does not match the selected state`);
    }
    // Every item must resolve to a rate, so billing can never silently charge 0%.
    if (d.taxScheme === "regular" && !d.defaultTaxRateId) {
      add("defaultTaxRateId", "Create a tax rate below, then choose it as the default rate");
    }
  });

export type TaxSettingsInput = z.infer<typeof taxSettingsSchema>;

/** Maps validated form data to database columns. Anything not provided becomes NULL. */
export function toTaxSettingsRow(d: TaxSettingsInput) {
  return {
    tax_scheme: d.taxScheme,
    gstin: d.gstin ?? null,
    legal_name: d.legalName ?? null,
    trade_name: d.tradeName ?? null,
    address_line: d.addressLine ?? null,
    city: d.city ?? null,
    pincode: d.pincode ?? null,
    state_code: d.stateCode ?? null,
    fssai_license: d.fssaiLicense ?? null,
    prices_include_tax: d.pricesIncludeTax,
    default_tax_rate_id: d.defaultTaxRateId ?? null,
    round_total_to_rupee: d.roundTotalToRupee,
    invoice_prefix: d.invoicePrefix,
    invoice_footer: d.invoiceFooter ?? null,
  };
}

export const uuidSchema = z.string().uuid();
