import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/server/auth/http";
import { verifySameOrigin } from "@/server/auth/security";
import {
  handleServiceRouteError,
  requireApiUser,
} from "@/server/http/route-helpers";
import {
  deleteUserSellingAnalysis,
  getUserSellingAnalysisById,
} from "@/server/services/selling-analysis.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const user = await requireApiUser(request);
  if (!user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  const { id } = await context.params;
  try {
    const analysis = await getUserSellingAnalysisById(user.id, id);
    return jsonNoStore({ analysis }, 200);
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to load selling analysis right now.",
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  if (!verifySameOrigin(request)) {
    return jsonNoStore({ error: "Cross-origin request blocked." }, 403);
  }

  const user = await requireApiUser(request);
  if (!user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  const { id } = await context.params;
  try {
    const result = await deleteUserSellingAnalysis(user.id, id);
    return jsonNoStore(result, 200);
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to delete selling analysis right now.",
    );
  }
}
