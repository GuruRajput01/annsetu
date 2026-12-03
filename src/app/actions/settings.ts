"use server";

import { revalidatePath } from "next/cache";
import { resolveAccess } from "@/lib/auth/session";
import { can, type Permission } from "@/lib/auth/roles";
import { isRazorpayConfigured } from "@/lib/server/config";
import { mapDbError, NO_PERMISSION } from "@/lib/actions/errors";
import type { ActionState } from "@/lib/actions/state";
import {
  formToObject, fieldErrors, paymentSettingsSchema, paymentModeAllowed, taxSettingsSchema, toTaxSettingsRow,
  taxRateSchema, uuidSchema,
} from "@/lib/validation/schemas";

/**
 * Every action here follows the same checklist, in this order:
 *   1. Resolve the restaurant from the LOGGED-IN user's membership (never from a form field alone).
 *   2. Check the role is allowed to do this (RBAC).
 *   3. Validate every input with Zod (types, ranges, GSTIN checksum, ...).
 *   4. Write with the user's own client, so Postgres RLS checks again.
 *   5. Confirm a row was actually changed (RLS blocks silently by matching 0 rows).
 */
async function authorise(fd: FormData, permission: Permission) {
  const access = await resolveAccess(fd.get("restaurant"));
  if (!access.ok) return { error: access.reason === "unauthenticated" ? "Your session has expired. Please log in again." : NO_PERMISSION } as const;
  if (!can(access.role, permission)) return { error: NO_PERMISSION } as const;
  return { access } as const;
}

export async function savePaymentSettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await authorise(fd, "settings.payment.write");
  if ("error" in auth) return { error: auth.error };
  const { supabase, restaurant } = auth.access;

  const parsed = paymentSettingsSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  if (!paymentModeAllowed(parsed.data.paymentMode, isRazorpayConfigured())) {
    return { error: "Online payments need Razorpay keys on the server. Add them first, or choose Pay at counter." };
  }

  const { data, error } = await supabase
    .from("restaurant_settings")
    .update({ payment_mode: parsed.data.paymentMode, accepting_orders: parsed.data.acceptingOrders })
    .eq("restaurant_id", restaurant.id)
    .select("restaurant_id");
  if (error) return { error: mapDbError(error) };
  if (!data || data.length !== 1) return { error: NO_PERMISSION };

  revalidatePath(`/admin/${restaurant.slug}`, "layout");
  return { ok: true, message: "Payment settings saved." };
}

export async function saveTaxSettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await authorise(fd, "settings.tax.write");
  if ("error" in auth) return { error: auth.error };
  const { supabase, restaurant } = auth.access;

  const parsed = taxSettingsSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };

  const { data, error } = await supabase
    .from("restaurant_tax_settings")
    .update(toTaxSettingsRow(parsed.data))
    .eq("restaurant_id", restaurant.id)
    .select("restaurant_id");
  if (error) return { error: mapDbError(error) }; // a rate from another restaurant fails the composite FK here
  if (!data || data.length !== 1) return { error: NO_PERMISSION };

  revalidatePath(`/admin/${restaurant.slug}`, "layout");
  return { ok: true, message: "GST settings saved. They apply to new orders; issued invoices never change." };
}

export async function createTaxRate(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await authorise(fd, "settings.tax.write");
  if ("error" in auth) return { error: auth.error };
  const { supabase, restaurant } = auth.access;

  const parsed = taxRateSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };

  const { error } = await supabase
    .from("tax_rates")
    .insert({ restaurant_id: restaurant.id, name: parsed.data.name, rate_percent: parsed.data.ratePercent, is_active: parsed.data.isActive });
  if (error) return { error: error.code === "23505" ? "A rate with that name already exists." : mapDbError(error) };

  revalidatePath(`/admin/${restaurant.slug}/settings/tax`);
  return { ok: true, message: "Tax rate added." };
}

export async function updateTaxRate(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await authorise(fd, "settings.tax.write");
  if ("error" in auth) return { error: auth.error };
  const { supabase, restaurant } = auth.access;

  const id = uuidSchema.safeParse(fd.get("id"));
  const parsed = taxRateSchema.safeParse(formToObject(fd));
  if (!id.success || !parsed.success) return { error: "Please check the rate name and percentage.", fieldErrors: parsed.success ? undefined : fieldErrors(parsed.error) };

  if (!parsed.data.isActive) {
    // The default rate must stay active, or billing would point at a disabled rate.
    const { data: ts } = await supabase.from("restaurant_tax_settings").select("default_tax_rate_id").eq("restaurant_id", restaurant.id).maybeSingle();
    if (ts?.default_tax_rate_id === id.data) {
      return { error: "This is the default rate. Choose another default in GST settings before deactivating it." };
    }
  }

  const { data, error } = await supabase
    .from("tax_rates")
    .update({ name: parsed.data.name, rate_percent: parsed.data.ratePercent, is_active: parsed.data.isActive })
    .eq("id", id.data)
    .eq("restaurant_id", restaurant.id) // scope to this restaurant, in addition to RLS
    .select("id");
  if (error) return { error: error.code === "23505" ? "A rate with that name already exists." : mapDbError(error) };
  if (!data || data.length !== 1) return { error: NO_PERMISSION };

  revalidatePath(`/admin/${restaurant.slug}/settings/tax`);
  return { ok: true, message: "Rate updated. It applies to new orders only." };
}

export async function deleteTaxRate(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const auth = await authorise(fd, "settings.tax.write");
  if ("error" in auth) return { error: auth.error };
  const { supabase, restaurant } = auth.access;

  const id = uuidSchema.safeParse(fd.get("id"));
  if (!id.success) return { error: "Invalid rate." };

  const { data, error } = await supabase.from("tax_rates").delete().eq("id", id.data).eq("restaurant_id", restaurant.id).select("id");
  if (error) return { error: mapDbError(error, "tax_rate_delete") };
  if (!data || data.length !== 1) return { error: NO_PERMISSION };

  revalidatePath(`/admin/${restaurant.slug}/settings/tax`);
  return { ok: true, message: "Rate deleted." };
}
