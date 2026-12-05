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

export interface AuthRequestBody {
  payload: unknown;
  isFormSubmission: boolean;
}

export async function readAuthRequestBody(
  request: NextRequest,
): Promise<AuthRequestBody> {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();

  if (contentType !== "application/x-www-form-urlencoded") {
    return { payload: await request.json(), isFormSubmission: false };
  }

  const formData = await request.formData();
  const payload: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    payload[key] = value;
  }
  payload.acceptTerms = formData.get("acceptTerms") === "on";
  payload.rememberMe = formData.get("rememberMe") === "on";

  return { payload, isFormSubmission: true };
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

export function authSuccessResponse(
  request: NextRequest,
  body: unknown,
  status: number,
  isFormSubmission: boolean,
): NextResponse {
  if (!isFormSubmission) {
    return jsonNoStore(body, status);
  }

  const response = NextResponse.redirect(
    new URL("/dashboard", request.url),
    303,
  );
  response.headers.set("Cache-Control", "no-store");
  return response;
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
