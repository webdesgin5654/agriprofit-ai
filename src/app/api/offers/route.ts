import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/server/auth/http";
import { verifySameOrigin } from "@/server/auth/security";
import {
  handleServiceRouteError,
  requireApiUser,
} from "@/server/http/route-helpers";
import {
  createOfferIdempotent,
  listOffers,
} from "@/server/services/offer.service";

export async function GET(request: NextRequest) {
  const user = await requireApiUser(request);
  if (!user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  try {
    const sp = request.nextUrl.searchParams;
    const result = await listOffers(user.id, {
      search: sp.get("search") ?? undefined,
      cropProfileId: sp.get("cropProfileId") ?? undefined,
      marketName: sp.get("marketName") ?? undefined,
      dateFrom: sp.get("dateFrom") ?? undefined,
      dateTo: sp.get("dateTo") ?? undefined,
      sortBy: sp.get("sortBy") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });
    return jsonNoStore(result, 200);
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to load market offers right now.",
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
    const { offer, deduplicated } = await createOfferIdempotent(user.id, body);
    return jsonNoStore(
      deduplicated ? { offer, deduplicated: true } : { offer },
      deduplicated ? 200 : 201,
    );
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to save market offer right now.",
    );
  }
}
