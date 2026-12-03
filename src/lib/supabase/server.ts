import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicEnv } from "../env";

/**
 * Server client for Server Components, Route Handlers and Server Actions.
 * Acts as the logged-in staff user (via cookies) and is subject to RLS.
 */
export async function createServerSupabase() {
  const env = getPublicEnv();
  const cookieStore = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
     setAll: (list: { name: string; value: string; options: Parameters<typeof cookieStore.set>[2] }[]) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only. Middleware refreshes the session.
        }
      },
    },
  });
}
