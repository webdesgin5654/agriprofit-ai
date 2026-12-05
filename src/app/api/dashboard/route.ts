import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/server/auth/http";
import {
  handleServiceRouteError,
  requireApiUser,
} from "@/server/http/route-helpers";
import { getDashboardOverview } from "@/server/services/dashboard.service";

export async function GET(request: NextRequest) {
  const user = await requireApiUser(request);
  if (!user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  try {
    const overview = await getDashboardOverview(user.id);
    return jsonNoStore(overview, 200);
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to load dashboard overview right now.",
    );
  }
}
