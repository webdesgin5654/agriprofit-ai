import type { NextRequest } from "next/server";
import {
  authSuccessResponse,
  attachSessionCookie,
  handleAuthRouteError,
  jsonNoStore,
  readAuthRequestBody,
  readSessionCookie,
} from "@/server/auth/http";
import {
  checkLoginRateLimit,
  clearFailedLoginAttempts,
  recordFailedLoginAttempt,
} from "@/server/auth/rate-limit";
import { getClientIp, verifySameOrigin } from "@/server/auth/security";
import { AuthServiceError, loginAccount } from "@/server/auth/service";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return jsonNoStore({ error: "Cross-origin request blocked." }, 403);
  }

  let requestBody;
  try {
    requestBody = await readAuthRequestBody(request);
  } catch {
    return jsonNoStore({ error: "Invalid request payload." }, 400);
  }

  const body = requestBody.payload;
  const candidateEmail =
    typeof body === "object" &&
    body !== null &&
    "email" in body &&
    typeof body.email === "string"
      ? body.email
      : "";

  const clientIp = getClientIp(request);
  const rateStatus = checkLoginRateLimit(clientIp, candidateEmail);

  if (!rateStatus.allowed) {
    return jsonNoStore(
      {
        error:
          "Too many sign-in attempts. Please wait a few minutes and try again.",
        code: "RATE_LIMITED",
      },
      429,
      { "Retry-After": String(rateStatus.retryAfterSeconds) },
    );
  }

  try {
    const result = await loginAccount(body, {
      userAgent: request.headers.get("user-agent"),
      previousRawToken: readSessionCookie(request),
    });

    clearFailedLoginAttempts(clientIp, result.user.email);

    const response = authSuccessResponse(
      request,
      { user: result.user },
      200,
      requestBody.isFormSubmission,
    );
    attachSessionCookie(response, result.rawToken, result.expiresAt);
    return response;
  } catch (error) {
    if (error instanceof AuthServiceError && error.statusCode === 401) {
      recordFailedLoginAttempt(clientIp, candidateEmail);
    }
    return handleAuthRouteError(
      error,
      "Unable to sign in right now. Please try again.",
    );
  }
}
