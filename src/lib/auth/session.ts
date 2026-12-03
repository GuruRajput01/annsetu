import "server-only";
import { notFound, redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createServerSupabase } from "../supabase/server";
import { isRole, type Role } from "./roles";
import { slugSchema } from "../validation/schemas";

/**
 * The single place that answers "who is this, and what may they touch?".
 *
 * Rules that make this safe:
 *  - We call auth.getUser(), which asks Supabase to VALIDATE the token. We never trust
 *    getSession(), which only reads a cookie the browser could have forged.
 *  - The restaurant is found through THIS USER'S OWN membership row. A slug in a URL or form
 *    never grants access by itself.
 *  - Non-members get "not found", so the existence of other restaurants is not revealed.
 */

export interface RestaurantAccess {
  supabase: SupabaseClient;
  user: User;
  role: Role;
  restaurant: { id: string; slug: string; name: string; isActive: boolean };
}

export type AccessResult =
  | ({ ok: true } & RestaurantAccess)
  | { ok: false; reason: "unauthenticated" | "not_found" };

export async function getAuthedUser() {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.getUser();
  return { supabase, user: error ? null : data.user };
}

export async function requireUser(): Promise<{ supabase: SupabaseClient; user: User }> {
  const { supabase, user } = await getAuthedUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

/** Non-throwing variant, used by server actions so they can return an error message. */
export async function resolveAccess(slugInput: unknown): Promise<AccessResult> {
  const slug = slugSchema.safeParse(slugInput);
  if (!slug.success) return { ok: false, reason: "not_found" };

  const { supabase, user } = await getAuthedUser();
  if (!user) return { ok: false, reason: "unauthenticated" };

  // .eq("user_id", ...) matters: owners can read their whole team's rows, but we want OUR row only.
  const { data, error } = await supabase
    .from("memberships")
    .select("role, restaurants!inner(id, slug, name, is_active)")
    .eq("user_id", user.id)
    .eq("restaurants.slug", slug.data)
    .maybeSingle();

  if (error || !data || !isRole(data.role)) return { ok: false, reason: "not_found" };
  const r = (Array.isArray(data.restaurants) ? data.restaurants[0] : data.restaurants) as
    | { id: string; slug: string; name: string; is_active: boolean }
    | undefined;
  if (!r) return { ok: false, reason: "not_found" };

  return { ok: true, supabase, user, role: data.role, restaurant: { id: r.id, slug: r.slug, name: r.name, isActive: r.is_active } };
}

/** For pages and layouts: redirects to login or renders 404 instead of returning a failure. */
export async function getAccess(slug: string): Promise<RestaurantAccess> {
  const res = await resolveAccess(slug);
  if (!res.ok) {
    if (res.reason === "unauthenticated") redirect("/login");
    notFound();
  }
  const { ok: _ok, ...access } = res;
  return access;
}
