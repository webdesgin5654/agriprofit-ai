import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/server/auth/http";
import {
  handleServiceRouteError,
  requireApiUser,
} from "@/server/http/route-helpers";
import { listCrops } from "@/server/services/crop.service";
import { listAllUserOffers } from "@/server/services/offer.service";
import { listUserSellingAnalyses } from "@/server/services/selling-analysis.service";

export async function GET(request: NextRequest) {
  const user = await requireApiUser(request);
  if (!user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  try {
    const [cropsPage, offers, analyses] = await Promise.all([
      listCrops(user.id, { page: "1", pageSize: "50" }),
      listAllUserOffers(user.id),
      listUserSellingAnalyses(user.id, 100),
    ]);

    return jsonNoStore(
      {
        userId: user.id,
        crops: cropsPage.items,
        offers,
        analyses,
        syncedAt: new Date().toISOString(),
      },
      200,
    );
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to load offline snapshot data right now.",
    );
  }
}
