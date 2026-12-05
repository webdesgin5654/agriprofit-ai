import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/server/auth/http";
import {
  handleServiceRouteError,
  requireApiUser,
} from "@/server/http/route-helpers";
import { listSellingRecords } from "@/server/services/analysis.service";

export async function GET(request: NextRequest) {
  const user = await requireApiUser(request);
  if (!user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  try {
    const sp = request.nextUrl.searchParams;
    const result = await listSellingRecords(user.id, {
      search: sp.get("search") ?? undefined,
      cropProfileId: sp.get("cropProfileId") ?? undefined,
      dateFrom: sp.get("dateFrom") ?? undefined,
      dateTo: sp.get("dateTo") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });
    return jsonNoStore(result, 200);
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to load selling records right now.",
    );
  }
}
