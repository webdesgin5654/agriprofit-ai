import type { NextRequest } from "next/server";
import {
  attachSessionCookie,
  handleAuthRouteError,
  jsonNoStore,
  readSessionCookie,
} from "@/server/auth/http";
import { checkRegisterRateLimit } from "@/server/auth/rate-limit";
import { getClientIp, verifySameOrigin } from "@/server/auth/security";
import { registerAccount } from "@/server/auth/service";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return jsonNoStore({ error: "Cross-origin request blocked." }, 403);
  }

  const clientIp = getClientIp(request);
  const rateStatus = checkRegisterRateLimit(clientIp);
  if (!rateStatus.allowed) {
    return jsonNoStore(
      {
        error:
          "Too many registration attempts. Please wait a few minutes and try again.",
        code: "RATE_LIMITED",
      },
      429,
      { "Retry-After": String(rateStatus.retryAfterSeconds) },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "Invalid request payload." }, 400);
  }

  try {
    const result = await registerAccount(body, {
      userAgent: request.headers.get("user-agent"),
      previousRawToken: readSessionCookie(request),
    });

    const response = jsonNoStore({ user: result.user }, 201);
    attachSessionCookie(response, result.rawToken, result.expiresAt, request);
    return response;
  } catch (error) {
    return handleAuthRouteError(
      error,
      "Unable to create your account right now. Please try again.",
    );
  }
}
