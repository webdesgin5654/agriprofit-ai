import { NextRequest, NextResponse } from "next/server";
import {
  buildClearSessionCookieConfig,
  buildSessionCookieConfig,
  SESSION_COOKIE_NAME,
} from "@/server/auth/session";
import { AuthServiceError } from "@/server/auth/service";

export function readSessionCookie(request: NextRequest): string | undefined {
  return request.cookies.get(SESSION_COOKIE_NAME)?.value;
}

export function attachSessionCookie(
  response: NextResponse,
  rawToken: string,
  expiresAt: Date,
): void {
  const config = buildSessionCookieConfig(expiresAt);
  response.cookies.set(config.name, rawToken, {
    httpOnly: config.httpOnly,
    sameSite: config.sameSite,
    secure: config.secure,
    path: config.path,
    expires: config.expires,
    maxAge: config.maxAge,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  const config = buildClearSessionCookieConfig();
  response.cookies.set(config.name, config.value, {
    httpOnly: config.httpOnly,
    sameSite: config.sameSite,
    secure: config.secure,
    path: config.path,
    expires: config.expires,
    maxAge: config.maxAge,
  });
}

export function jsonNoStore(
  body: unknown,
  status: number = 200,
  extraHeaders?: HeadersInit,
): NextResponse {
  const headers = new Headers(extraHeaders);
  headers.set("Cache-Control", "no-store");
  return NextResponse.json(body, { status, headers });
}

export function handleAuthRouteError(
  error: unknown,
  fallbackMessage: string,
): NextResponse {
  if (error instanceof AuthServiceError) {
    return jsonNoStore(
      {
        error: error.message,
        code: error.code,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
      },
      error.statusCode,
    );
  }

  return jsonNoStore({ error: fallbackMessage }, 500);
}
