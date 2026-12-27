import { type NextRequest, NextResponse } from "next/server";

import { isDemoRole } from "@/lib/demo/people";
import { DEMO_COOKIE } from "@/lib/demo-account";
import { findIndustry } from "@/lib/hr/industries";
import { safeRedirectPath } from "@/lib/safe-redirect";

/**
 * Opens the demo as one person, in one kind of company. The address can be shared, such as
 * /demo/open?as=legal&business=charity. It only chooses a view of made-up records in the visitor's own browser.
 */
export function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const role = searchParams.get("as");
  const next = safeRedirectPath(searchParams.get("next"));
  // Only the app itself can be opened from here.
  const target = new URL(next.startsWith("/dashboard/hr") ? next : "/dashboard/hr", request.url);
  const business = findIndustry(searchParams.get("business"))?.value;
  if (business) target.searchParams.set("business", business);

  const response = NextResponse.redirect(target);
  response.cookies.set(DEMO_COOKIE, isDemoRole(role) ? role : "owner", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
