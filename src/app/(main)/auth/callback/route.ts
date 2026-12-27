import { type NextRequest, NextResponse } from "next/server";

import { DEMO_COOKIE } from "@/lib/demo-account";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Finishes email confirmation and password reset links. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code && isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(
        new URL(safeRedirectPath(request.nextUrl.searchParams.get("next")), request.url),
      );
      response.cookies.delete(DEMO_COOKIE);
      return response;
    }
  }
  return NextResponse.redirect(new URL("/auth/v2/login?notice=link", request.url));
}
