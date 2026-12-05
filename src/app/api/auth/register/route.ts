import type { NextRequest } from "next/server";
import {
  authSuccessResponse,
  attachSessionCookie,
  handleAuthRouteError,
  jsonNoStore,
  readAuthRequestBody,
  readSessionCookie,
} from "@/server/auth/http";
import { verifySameOrigin } from "@/server/auth/security";
import { registerAccount } from "@/server/auth/service";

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

  try {
    const result = await registerAccount(requestBody.payload, {
      userAgent: request.headers.get("user-agent"),
      previousRawToken: readSessionCookie(request),
    });

    const response = authSuccessResponse(
      request,
      { user: result.user },
      201,
      requestBody.isFormSubmission,
    );
    attachSessionCookie(response, result.rawToken, result.expiresAt);
    return response;
  } catch (error) {
    return handleAuthRouteError(
      error,
      "Unable to create your account right now. Please try again.",
    );
  }
}
