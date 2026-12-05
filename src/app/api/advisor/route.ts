import type { NextRequest } from "next/server";
import { jsonNoStore } from "@/server/auth/http";
import { verifySameOrigin } from "@/server/auth/security";
import {
  handleServiceRouteError,
  requireApiUser,
} from "@/server/http/route-helpers";
import { getGeminiConfigurationStatus } from "@/server/ai/config";
import { getAdvisorAdviceForUser } from "@/server/ai/advisor.service";
import { advisorQuerySchema } from "@/server/validation/advisor";
import { listUserSellingAnalyses } from "@/server/services/selling-analysis.service";

export async function GET(request: NextRequest) {
  const user = await requireApiUser(request);
  if (!user) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  const config = getGeminiConfigurationStatus();
  const sp = request.nextUrl.searchParams;
  const queryParsed = advisorQuerySchema.safeParse({
    analysisId: sp.get("analysisId") ?? undefined,
    language: sp.get("language") ?? undefined,
  });

  if (!queryParsed.success) {
    return jsonNoStore({ error: "Invalid advisor query parameters." }, 400);
  }

  try {
    const { analysisId, language } = queryParsed.data;
    if (analysisId) {
      const advice = await getAdvisorAdviceForUser(user.id, {
        analysisId,
        language,
        mode: "rule_based",
      });
      return jsonNoStore(advice, 200);
    }

    const analyses = await listUserSellingAnalyses(user.id, 25);
    return jsonNoStore(
      {
        geminiStatus: config.status,
        geminiStatusMessage: config.message,
        model: config.configured ? config.model : null,
        analyses,
      },
      200,
    );
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to load AI Selling Advisor status right now.",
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
    const result = await getAdvisorAdviceForUser(user.id, body);
    return jsonNoStore(result, 200);
  } catch (error) {
    return handleServiceRouteError(
      error,
      "Unable to generate selling advice right now.",
    );
  }
}
