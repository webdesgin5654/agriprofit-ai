import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/server/auth/http";
import { verifySameOrigin } from "@/server/auth/security";
import {
  handleServiceRouteError,
  requireApiUser,
} from "@/server/http/route-helpers";
import {
  createCropIdempotent,
  listCrops,
} from "@/server/services/crop.service";

export async function GET(request: NextRequest) {
  const user = await requireApiUser(request);
  if (!user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  try {
    const sp = request.nextUrl.searchParams;
    const result = await listCrops(user.id, {
      search: sp.get("search") ?? undefined,
      season: sp.get("season") ?? undefined,
      dateFrom: sp.get("dateFrom") ?? undefined,
      dateTo: sp.get("dateTo") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });
    return jsonNoStore(result, 200);
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to load crop profiles right now.",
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
    const { crop, deduplicated } = await createCropIdempotent(user.id, body);
    return jsonNoStore(
      deduplicated ? { crop, deduplicated: true } : { crop },
      deduplicated ? 200 : 201,
    );
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to save crop profile right now.",
    );
  }
}
