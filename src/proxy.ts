import { type NextRequest, NextResponse } from "next/server";

import { createServerClient } from "@supabase/ssr";

import { DEMO_COOKIE } from "@/lib/demo-account";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

/** Refreshes the session and sends signed-out visitors to the login page. */
export async function proxy(request: NextRequest) {
  const config = getSupabasePublicConfig();
  // Without a database the app runs as a demo with sample data only.
  if (!config) return NextResponse.next();
  // Demo visitors get sample data that lives in their own browser. No other page opens without a login.
  if (request.nextUrl.pathname.startsWith("/dashboard/hr") && request.cookies.has(DEMO_COOKIE)) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (data?.claims) return response;

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/auth/v2/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("next", request.nextUrl.pathname);
  const redirect = NextResponse.redirect(loginUrl);
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  matcher: ["/dashboard/:path*", "/onboarding", "/auth/update-password"],
};
