/**
 * Creates demo staff logins for LOCAL development and links them to the seeded restaurants.
 * Run after `npm run db:reset`:   npm run seed:users
 * Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DEMO_USER_PASSWORD in .env.local.
 * The password comes from your environment: nothing is hardcoded here.
 */
import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";

function loadEnvFile(path: string) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && m[1] && process.env[m[1]] === undefined) process.env[m[1]] = m[2]!.replace(/^["']|["']$/g, "");
  }
}
loadEnvFile(".env.local");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.DEMO_USER_PASSWORD;
if (!url || !key || !password) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DEMO_USER_PASSWORD in .env.local");
if (password.length < 12) throw new Error("DEMO_USER_PASSWORD must be at least 12 characters");
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("Refusing to seed demo users on a non-local Supabase URL");

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const BISTRO = "a0000000-0000-4000-8000-000000000001";
const SPICE = "a0000000-0000-4000-8000-000000000002";
const users = [
  { email: "owner@demo-bistro.test", restaurant: BISTRO, role: "owner" },
  { email: "manager@demo-bistro.test", restaurant: BISTRO, role: "manager" },
  { email: "kitchen@demo-bistro.test", restaurant: BISTRO, role: "kitchen" },
  { email: "waiter@demo-bistro.test", restaurant: BISTRO, role: "waiter" },
  { email: "owner@spice-lane.test", restaurant: SPICE, role: "owner" },
] as const;

async function findUserId(email: string): Promise<string | undefined> {
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (error) throw error;
  return data.users.find((u) => u.email === email)?.id;
}

async function main() {
  for (const u of users) {
    let id = (await admin.auth.admin.createUser({ email: u.email, password, email_confirm: true })).data.user?.id;
    id ??= await findUserId(u.email); // already exists
    if (!id) throw new Error(`Could not create or find ${u.email}`);
    const { error } = await admin.from("memberships").upsert({ user_id: id, restaurant_id: u.restaurant, role: u.role });
    if (error) throw error;
    console.log(`ok  ${u.email}  ->  ${u.role}`);
  }
  console.log("\nDone. Log in with these emails and the DEMO_USER_PASSWORD you set.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
