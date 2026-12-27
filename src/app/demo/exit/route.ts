import { type NextRequest, NextResponse } from "next/server";

import { DEMO_COOKIE } from "@/lib/demo-account";
import { safeRedirectPath } from "@/lib/safe-redirect";

/** Leaves the demo. Someone who is logged in goes back to their own company, and everyone else to the login page. */
export function GET(request: NextRequest) {
  const response = NextResponse.redirect(
    new URL(safeRedirectPath(request.nextUrl.searchParams.get("next")), request.url),
  );
  response.cookies.delete(DEMO_COOKIE);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
