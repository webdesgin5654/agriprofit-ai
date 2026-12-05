import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/server/auth/http";
import { verifySameOrigin } from "@/server/auth/security";
import {
  handleServiceRouteError,
  requireApiUser,
} from "@/server/http/route-helpers";
import { compareUserOffers } from "@/server/services/selling-analysis.service";

export async function POST(request: NextRequest) {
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
    const result = await compareUserOffers(user.id, body);
    return jsonNoStore(result, 200);
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to compare market offers right now.",
    );
  }
}
