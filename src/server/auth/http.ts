import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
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
  request?: Request,
): void {
  const config = buildSessionCookieConfig(expiresAt, process.env.NODE_ENV, {
    request,
  });
  response.cookies.set(config.name, rawToken, {
    httpOnly: config.httpOnly,
    sameSite: config.sameSite,
    secure: config.secure,
    ...(config.partitioned ? { partitioned: true } : {}),
    path: config.path,
    expires: config.expires,
    maxAge: config.maxAge,
  });
}

export function clearSessionCookie(
  response: NextResponse,
  request?: Request,
): void {
  const config = buildClearSessionCookieConfig(process.env.NODE_ENV, {
    request,
  });
  response.cookies.set(config.name, config.value, {
    httpOnly: config.httpOnly,
    sameSite: config.sameSite,
    secure: config.secure,
    ...(config.partitioned ? { partitioned: true } : {}),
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

export function isDatabaseUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;

  if (error instanceof Prisma.PrismaClientInitializationError) {
    return true;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return ["P1000", "P1001", "P1002", "P1003", "P1017", "P2024"].includes(
      error.code,
    );
  }

  const code =
    "code" in error && typeof (error as { code?: unknown }).code === "string"
      ? (error as { code: string }).code
      : "";
  if (
    [
      "ECONNREFUSED",
      "ENOTFOUND",
      "ETIMEDOUT",
      "EHOSTUNREACH",
      "ECONNRESET",
      "ENETUNREACH",
      "28P01",
      "3D000",
      "57P03",
      "P1000",
      "P1001",
      "P1002",
    ].includes(code)
  ) {
    return true;
  }

  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

  return (
    message.includes("database_url") ||
    message.includes("can't reach database server") ||
    message.includes("connection terminated") ||
    message.includes("connection refused") ||
    message.includes("econnrefused") ||
    message.includes("timeout expired") ||
    message.includes("does not exist")
  );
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

  if (isDatabaseUnavailableError(error)) {
    return jsonNoStore(
      {
        error:
          "Database connection is temporarily unavailable. Please verify your database settings and try again.",
        code: "DATABASE_UNAVAILABLE",
      },
      503,
    );
  }

  return jsonNoStore({ error: fallbackMessage }, 500);
}
