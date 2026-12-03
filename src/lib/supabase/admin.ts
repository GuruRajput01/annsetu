import "server-only"; // build fails if this file is imported by client code
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv, getServerEnv } from "../env";

/**
 * Service-role client. BYPASSES RLS. Use only in trusted server code, for things
 * guests cannot do themselves: creating orders, confirming payments, issuing invoices.
 * Always validate input and scope queries by restaurant_id yourself when using it.
 */
export function createAdminSupabase() {
  const pub = getPublicEnv();
  const srv = getServerEnv();
  return createClient(pub.NEXT_PUBLIC_SUPABASE_URL, srv.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
