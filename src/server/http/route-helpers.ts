import type { NextRequest } from "next/server";
import { jsonNoStore, readSessionCookie } from "@/server/auth/http";
import { verifySessionToken } from "@/server/auth/session";
import type { AuthenticatedUser } from "@/server/auth/types";
import { ServiceError } from "@/server/services/errors";

export async function requireApiUser(
  request: NextRequest,
): Promise<AuthenticatedUser | null> {
  const rawToken = readSessionCookie(request);
  const session = await verifySessionToken(rawToken);
  return session?.user ?? null;
}

export function handleServiceRouteError(
  error: unknown,
  fallbackMessage: string,
) {
  if (error instanceof ServiceError) {
    return jsonNoStore(
      {
        error: error.message,
        code: error.code,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
        ...(error.details ?? {}),
      },
      error.statusCode,
    );
  }

  return jsonNoStore({ error: fallbackMessage }, 500);
}
