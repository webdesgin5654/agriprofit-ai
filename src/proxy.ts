import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getPublicRequestOrigin } from "@/server/auth/security";
import { SESSION_COOKIE_NAME } from "@/server/auth/session";

export function proxy(request: NextRequest) {
  const hasCookie = Boolean(
    request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim(),
  );

  if (!hasCookie) {
    const publicOrigin = getPublicRequestOrigin(request);
    return NextResponse.redirect(new URL("/login", publicOrigin));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
