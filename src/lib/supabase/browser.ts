import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "../env";

/** Browser client: uses the anon key and is always subject to RLS. */
export function createBrowserSupabase() {
  const env = getPublicEnv();
  return createBrowserClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
