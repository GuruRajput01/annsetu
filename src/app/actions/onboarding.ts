"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { onboardingSchema, formToObject, fieldErrors } from "@/lib/validation/schemas";
import { mapDbError } from "@/lib/actions/errors";
import type { ActionState } from "@/lib/actions/state";

/**
 * Creates a restaurant for the logged-in user via the create_restaurant() database function, which
 * atomically creates the restaurant, its settings, GST settings (unregistered, no tax) and makes the
 * user its owner. The function also enforces the per-account limit.
 */
export async function createRestaurant(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const parsed = onboardingSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };

  const { error } = await supabase.rpc("create_restaurant", { p_name: parsed.data.name, p_slug: parsed.data.slug });
  if (error) return { error: mapDbError(error, "slug") };

  redirect(`/admin/${parsed.data.slug}/settings/tax`); // GST setup is the natural next step
}
