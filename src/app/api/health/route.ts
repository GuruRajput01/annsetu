import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { parsePublicEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

/** Reports whether env vars are valid and the database is reachable. Exposes no secrets or data. */
export async function GET() {
  let env;
  try {
    env = parsePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    });
  } catch {
    return NextResponse.json({ ok: false, env: "invalid", database: "unknown" }, { status: 500 });
  }

  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  // Public table (RLS allows anon to read the state code list), so this works without logging in.
  const { error } = await supabase.from("gst_state_codes").select("code", { head: true, count: "exact" }).limit(1);
  const database = error ? "unreachable_or_not_migrated" : "ok";
  return NextResponse.json({ ok: !error, env: "ok", database }, { status: error ? 503 : 200 });
}
