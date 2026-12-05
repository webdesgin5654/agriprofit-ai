import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/server/auth/http";
import { verifySameOrigin } from "@/server/auth/security";
import {
  handleServiceRouteError,
  requireApiUser,
} from "@/server/http/route-helpers";
import {
  getUserProfile,
  updateUserProfile,
} from "@/server/services/profile.service";

export async function GET(request: NextRequest) {
  const user = await requireApiUser(request);
  if (!user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  try {
    const profile = await getUserProfile(user.id);
    return jsonNoStore({ profile }, 200);
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to load account profile right now.",
    );
  }
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return jsonNoStore({ error: "Cross-origin request blocked." }, 403);
  }

  const user = await requireApiUser(request);
  if (!user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonNoStore({ error: "Invalid request payload." }, 400);
  }

  try {
    const profile = await updateUserProfile(user.id, body);
    return jsonNoStore({ profile }, 200);
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to update account profile right now.",
    );
  }
}
