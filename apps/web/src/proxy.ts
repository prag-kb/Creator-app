import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/** Route guard: onboarding and the dashboard need the session cookie; without it, back to the sign-in page. */
export function proxy(request: NextRequest) {
  if (!request.cookies.has("pm_session")) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/onboarding/:path*", "/bookings/:path*"],
};
