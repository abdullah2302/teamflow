import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseEnv } from "./env";

const AUTH_PAGES = ["/login", "/signup", "/forgot-password"];

/**
 * Runs on every matched request:
 * 1. refreshes the Supabase session (getClaims verifies the token and refreshes it when needed)
 * 2. sends signed-out visitors away from /app, and signed-in users away from /login and /signup
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const { url, key } = getSupabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  // Do not run other code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const { pathname, search } = request.nextUrl;

  const redirectTo = (path: string, query?: Record<string, string>) => {
    const target = request.nextUrl.clone();
    target.pathname = path;
    target.search = "";
    for (const [k, v] of Object.entries(query ?? {})) target.searchParams.set(k, v);
    const response = NextResponse.redirect(target);
    // Keep any refreshed session cookies on the redirect response too.
    supabaseResponse.cookies.getAll().forEach((c) => response.cookies.set(c));
    return response;
  };

  if (!signedIn && pathname.startsWith("/app")) {
    return redirectTo("/login", { next: pathname + search });
  }
  if (signedIn && AUTH_PAGES.includes(pathname)) {
    return redirectTo("/app");
  }

  return supabaseResponse;
}
