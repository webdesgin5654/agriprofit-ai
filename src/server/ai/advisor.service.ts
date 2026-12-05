import { prisma } from "@/server/db/prisma";
import { checkRateLimit } from "@/server/auth/rate-limit";
import {
  mapZodIssuesToFieldErrors,
  ServiceError,
} from "@/server/services/errors";
import { parseSellingSnapshotJson } from "@/server/services/selling-analysis.service";
import type {
  ComparisonEngineOutput,
  SellingRecommendation,
} from "@/lib/finance/selling-calculator";
import {
  buildRuleBasedSellingGuidance,
  type AdvisorLanguage,
  type RuleBasedGuidanceOutput,
} from "@/server/ai/rule-based-advisor.service";
import {
  getGeminiConfigurationStatus,
  type GeminiConfigurationStatus,
} from "@/server/ai/config";
import {
  generateGeminiSellingAdvice,
  type GeminiAdvisorAdvice,
  type GeminiClientTransport,
} from "@/server/ai/gemini.service";
import { advisorRequestSchema } from "@/server/validation/advisor";

export interface AdvisorResponsePayload {
  geminiStatus: GeminiConfigurationStatus;
  geminiStatusMessage: string;
  model: string | null;
  language: AdvisorLanguage;
  analysis: {
    id: string;
    title: string;
    cropName: string;
    selectedQuantity: number;
    scenarioType: "COMPARISON" | "WHAT_IF";
    createdAt: string;
  };
  financialResults: ComparisonEngineOutput;
  recommendation: SellingRecommendation;
  ruleBasedGuidance: RuleBasedGuidanceOutput;
  geminiAdvice: GeminiAdvisorAdvice | null;
}

const ADVISOR_RATE_LIMIT = {
  maxAttempts: 15,
  windowMs: 10 * 60 * 1000,
};

export async function getAdvisorAdviceForUser(
  userId: string,
  payload: unknown,
  options: {
    rawEnv?: NodeJS.ProcessEnv;
    geminiTransport?: GeminiClientTransport;
  } = {},
): Promise<AdvisorResponsePayload> {
  const parsed = advisorRequestSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      "Please check the advisor request parameters.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const { analysisId, language, mode, question } = parsed.data;
  const env = options.rawEnv ?? process.env;

  // Strictly enforce authenticated ownership of the saved SellingAnalysis
  const analysisRow = await prisma.sellingAnalysis.findFirst({
    where: { id: analysisId, userId },
    select: {
      id: true,
      title: true,
      selectedQuantity: true,
      scenarioType: true,
      comparisonSnapshotJson: true,
      createdAt: true,
      cropProfile: {
        select: {
          cropName: true,
          quantityQuintals: true,
        },
      },
    },
  });

  if (!analysisRow) {
    throw new ServiceError(
      "ANALYSIS_NOT_FOUND",
      "Saved selling analysis not found in your account.",
      404,
    );
  }

  const snapshot = parseSellingSnapshotJson(analysisRow.comparisonSnapshotJson);
  if (!snapshot) {
    throw new ServiceError(
      "SNAPSHOT_INVALID",
      "Saved selling analysis snapshot cannot be read.",
      400,
    );
  }

  const ruleBasedGuidance = buildRuleBasedSellingGuidance(
    {
      cropSnapshot: snapshot.cropSnapshot,
      selectedQuantity: snapshot.selectedQuantity,
      comparison: snapshot.comparison,
      recommendation: snapshot.recommendation,
    },
    language,
  );

  const config = getGeminiConfigurationStatus(env);
  const analysisMeta = {
    id: analysisRow.id,
    title: analysisRow.title,
    cropName: snapshot.cropSnapshot.cropName,
    selectedQuantity: snapshot.selectedQuantity,
    scenarioType: (analysisRow.scenarioType === "WHAT_IF"
      ? "WHAT_IF"
      : "COMPARISON") as "COMPARISON" | "WHAT_IF",
    createdAt: analysisRow.createdAt.toISOString(),
  };

  if (mode === "rule_based" || config.status !== "CONFIGURED") {
    return {
      geminiStatus: config.status,
      geminiStatusMessage:
        mode === "rule_based" && config.status === "CONFIGURED"
          ? "Showing deterministic Rule-Based Selling Guidance. Click Ask Gemini AI to generate an AI explanation."
          : config.message,
      model: config.status === "CONFIGURED" ? config.model : null,
      language,
      analysis: analysisMeta,
      financialResults: snapshot.comparison,
      recommendation: snapshot.recommendation,
      ruleBasedGuidance,
      geminiAdvice: null,
    };
  }

  const rate = checkRateLimit(
    `advisor:gemini:${userId}`,
    ADVISOR_RATE_LIMIT.maxAttempts,
    ADVISOR_RATE_LIMIT.windowMs,
  );
  if (!rate.allowed) {
    throw new ServiceError(
      "RATE_LIMITED",
      `Too many Gemini Advisor requests. Try again in ${rate.retryAfterSeconds} seconds, or use Rule-Based Selling Guidance.`,
      429,
    );
  }

  const geminiResult = await generateGeminiSellingAdvice({
    snapshot,
    language,
    question,
    rawEnv: env,
    transport: options.geminiTransport,
  });

  if (!geminiResult.ok) {
    return {
      geminiStatus: geminiResult.status,
      geminiStatusMessage: geminiResult.message,
      model: null,
      language,
      analysis: analysisMeta,
      financialResults: snapshot.comparison,
      recommendation: snapshot.recommendation,
      ruleBasedGuidance,
      geminiAdvice: null,
    };
  }

  return {
    geminiStatus: "CONFIGURED",
    geminiStatusMessage: "Gemini AI explanation generated from verified calculations.",
    model: geminiResult.advice.modelUsed,
    language,
    analysis: analysisMeta,
    financialResults: snapshot.comparison,
    recommendation: snapshot.recommendation,
    ruleBasedGuidance,
    geminiAdvice: geminiResult.advice,
  };
}
