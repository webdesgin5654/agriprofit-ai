import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/server/auth/session";

export function proxy(request: NextRequest) {
  const hasCookie = Boolean(
    request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim(),
  );

  if (!hasCookie) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
