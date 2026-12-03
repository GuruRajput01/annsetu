"use server";

import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { loginSchema, signupSchema, formToObject, fieldErrors } from "@/lib/validation/schemas";
import { safeNextPath } from "@/lib/auth/roles";
import type { ActionState } from "@/lib/actions/state";

// One message for every login failure, so attackers cannot tell which emails have accounts.
const LOGIN_FAILED = "Email or password is incorrect.";

export async function login(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const raw = formToObject(fd);
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { error: LOGIN_FAILED };

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: LOGIN_FAILED };

  redirect(safeNextPath(raw.next)); // never redirect to an arbitrary URL
}

export async function signup(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = signupSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signUp({ email: parsed.data.email, password: parsed.data.password });
  if (error) return { error: "We could not create the account. Check the details and try again." };

  if (data.session) redirect("/onboarding"); // email confirmation disabled (local development)
  // With email confirmation on, the same message appears whether or not the email already exists.
  return { ok: true, message: "Check your email to confirm your account, then log in." };
}

export async function logout(): Promise<void> {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect("/login");
}
