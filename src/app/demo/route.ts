import { type NextRequest, NextResponse } from "next/server";

import { DEMO_COOKIE } from "@/lib/demo-account";

/** Opens the demo in one click. The address can be shared or put behind a button on another site. */
export function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/dashboard/hr", request.url));
  response.cookies.set(DEMO_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
