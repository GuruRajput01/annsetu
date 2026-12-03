import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Access-control layer 1 of 3 (the quick "is anyone logged in?" gate) + session refresh.
 *   Layer 2: server layouts/actions check the user's ROLE for the specific restaurant.
 *   Layer 3: Postgres Row Level Security checks again on every query.
 * Middleware alone is never relied on for authorisation: a bug or bypass here must not expose data.
 */
const PROTECTED = /^\/(admin|kitchen|onboarding)(\/|$)/;

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const { pathname, search } = request.nextUrl;

  if (!url || !anon) {
    // Misconfigured server: fail closed for protected pages.
    return PROTECTED.test(pathname) ? new NextResponse("Server is not configured", { status: 500 }) : response;
  }

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll: () => request.cookies.getAll(),
     setAll: (list: { name: string; value: string; options?: Parameters<typeof response.cookies.set>[2] }[]) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getUser(); // validates the token with Supabase; refreshes if needed
  const user = data.user;

  const redirectTo = (path: string, params?: Record<string, string>) => {
    const target = request.nextUrl.clone();
    target.pathname = path;
    target.search = "";
    for (const [k, v] of Object.entries(params ?? {})) target.searchParams.set(k, v);
    const res = NextResponse.redirect(target);
    response.cookies.getAll().forEach((c) => res.cookies.set(c)); // keep refreshed session cookies
    return res;
  };

  if (!user && PROTECTED.test(pathname)) return redirectTo("/login", { next: pathname + search });
  if (user && (pathname === "/login" || pathname === "/signup")) return redirectTo("/admin");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/health).*)"],
};
