import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/server/auth/http";
import { verifySameOrigin } from "@/server/auth/security";
import {
  handleServiceRouteError,
  requireApiUser,
} from "@/server/http/route-helpers";
import {
  listUserSellingAnalyses,
  saveUserSellingAnalysis,
} from "@/server/services/selling-analysis.service";

export async function GET(request: NextRequest) {
  const user = await requireApiUser(request);
  if (!user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  try {
    const rawLimit = request.nextUrl.searchParams.get("limit");
    const limit = rawLimit ? Number.parseInt(rawLimit, 10) : 25;
    const items = await listUserSellingAnalyses(
      user.id,
      Number.isFinite(limit) ? limit : 25,
    );
    return jsonNoStore({ items }, 200);
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to load saved selling analyses right now.",
    );
  }
}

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
    const result = await saveUserSellingAnalysis(user.id, body);
    return jsonNoStore(
      result,
      result.deduplicated ? 200 : 201,
    );
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to save selling analysis right now.",
    );
  }
}
