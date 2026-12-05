import type { NextRequest } from "next/server";
import {
  handleAuthRouteError,
  jsonNoStore,
  readSessionCookie,
} from "@/server/auth/http";
import { verifySessionToken } from "@/server/auth/session";

export async function GET(request: NextRequest) {
  try {
    const rawToken = readSessionCookie(request);
    const session = await verifySessionToken(rawToken);

    if (!session) {
      return jsonNoStore({ error: "Authentication required." }, 401);
    }

    return jsonNoStore({ user: session.user }, 200);
  } catch (error) {
    return handleAuthRouteError(
      error,
      "Unable to verify your session right now.",
    );
  }
}
