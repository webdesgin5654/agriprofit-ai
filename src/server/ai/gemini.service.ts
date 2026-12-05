import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import type { AdvisorLanguage } from "@/lib/finance/rule-based-advisor";
import {
  getGeminiConfigurationStatus,
  type GeminiConfigurationStatus,
} from "@/server/ai/config";
import {
  buildAdvisorSystemInstruction,
  buildAdvisorUserPromptPayload,
} from "@/server/ai/prompts";
import type { SellingComparisonSnapshot } from "@/server/services/selling-analysis.service";

export const geminiStructuredResponseSchema = z.object({
  summary: z.string().trim().min(5).max(1500),
  explanation: z.array(z.string().trim().min(3).max(600)).min(1).max(8),
  potentialOpportunities: z
    .array(z.string().trim().min(3).max(600))
    .min(0)
    .max(6),
  risksAndUncertainties: z
    .array(z.string().trim().min(3).max(600))
    .min(1)
    .max(6),
  suggestedNextSteps: z
    .array(z.string().trim().min(3).max(600))
    .min(1)
    .max(6),
  distinctionNotes: z
    .object({
      verifiedDataNote: z.string().trim().min(3).max(500),
      missingInfoNote: z.string().trim().min(3).max(500),
    })
    .optional(),
});

export type GeminiAdvisorAdvice = z.infer<typeof geminiStructuredResponseSchema> & {
  sourceType: "GEMINI_AI";
  modelUsed: string;
  language: AdvisorLanguage;
  disclaimer: string;
};

export interface GeminiClientTransport {
  generateJson(params: {
    model: string;
    systemInstruction: string;
    contents: string;
    timeoutMs: number;
  }): Promise<string | undefined>;
}

export type GeminiAdviceCallResult =
  | {
      ok: true;
      status: "CONFIGURED";
      advice: GeminiAdvisorAdvice;
    }
  | {
      ok: false;
      status: Exclude<GeminiConfigurationStatus, "CONFIGURED">;
      message: string;
    };

const DEFAULT_TIMEOUT_MS = 15000;

function createDefaultGeminiTransport(apiKey: string): GeminiClientTransport {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  return {
    async generateJson({ model, systemInstruction, contents, timeoutMs }) {
      let timer: ReturnType<typeof setTimeout> | undefined;

      const sdkPromise = ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: "Concise summary grounded strictly in calculated results.",
              },
              explanation: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  "Key points explaining market ranking, gross revenue, expenses, and differences.",
              },
              potentialOpportunities: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  "Practical expense-review or comparison opportunities without fabricating market prices.",
              },
              risksAndUncertainties: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  "Risks, missing information, and external uncertainties.",
              },
              suggestedNextSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  "Actionable next steps before crop dispatch.",
              },
              distinctionNotes: {
                type: Type.OBJECT,
                properties: {
                  verifiedDataNote: { type: Type.STRING },
                  missingInfoNote: { type: Type.STRING },
                },
              },
            },
            required: [
              "summary",
              "explanation",
              "potentialOpportunities",
              "risksAndUncertainties",
              "suggestedNextSteps",
            ],
          },
        },
      });

      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("GEMINI_TIMEOUT"));
        }, timeoutMs);
      });

      try {
        const response = await Promise.race([sdkPromise, timeoutPromise]);
        return response.text;
      } finally {
        if (timer) clearTimeout(timer);
      }
    },
  };
}

function classifyGeminiError(error: unknown): {
  status: "UNAVAILABLE" | "ERROR";
  message: string;
} {
  const rawMsg = error instanceof Error ? error.message : String(error ?? "");
  const lower = rawMsg.toLowerCase();

  if (
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied") ||
    lower.includes("403") ||
    lower.includes("not_found") ||
    lower.includes("404")
  ) {
    return {
      status: "ERROR",
      message:
        "Gemini AI rejected the request due to API configuration or model availability. Deterministic calculations and Rule-Based Selling Guidance remain active.",
    };
  }

  return {
    status: "UNAVAILABLE",
    message:
      "Gemini AI service is temporarily unavailable. Deterministic calculations and Rule-Based Selling Guidance remain active.",
  };
}

export async function generateGeminiSellingAdvice(params: {
  snapshot: SellingComparisonSnapshot;
  language: AdvisorLanguage;
  question?: string | null;
  rawEnv?: NodeJS.ProcessEnv;
  timeoutMs?: number;
  transport?: GeminiClientTransport;
}): Promise<GeminiAdviceCallResult> {
  const env = params.rawEnv ?? process.env;
  const config = getGeminiConfigurationStatus(env);

  if (config.status !== "CONFIGURED") {
    return {
      ok: false,
      status: config.status,
      message: config.message,
    };
  }

  const apiKey = env.GEMINI_API_KEY?.trim() ?? "";
  const transport = params.transport ?? createDefaultGeminiTransport(apiKey);
  const systemInstruction = buildAdvisorSystemInstruction(params.language);
  const contents = buildAdvisorUserPromptPayload({
    snapshot: params.snapshot,
    language: params.language,
    question: params.question,
  });

  let rawText: string | undefined;
  try {
    rawText = await transport.generateJson({
      model: config.model,
      systemInstruction,
      contents,
      timeoutMs: params.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    });
  } catch (error) {
    const classified = classifyGeminiError(error);
    return {
      ok: false,
      status: classified.status,
      message: classified.message,
    };
  }

  if (!rawText || !rawText.trim()) {
    return {
      ok: false,
      status: "ERROR",
      message:
        "Gemini AI returned an empty response. Deterministic results and Rule-Based Selling Guidance have been preserved.",
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText.trim());
  } catch {
    return {
      ok: false,
      status: "ERROR",
      message:
        "Gemini AI returned an invalid format. Deterministic results and Rule-Based Selling Guidance have been preserved.",
    };
  }

  const validated = geminiStructuredResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      ok: false,
      status: "ERROR",
      message:
        "Gemini AI response did not meet safety and completeness checks. Deterministic results and Rule-Based Selling Guidance have been preserved.",
    };
  }

  const disclaimer =
    params.language === "hi"
      ? "यह विश्लेषण आपकी सहेजी गई गणनाओं के आधार पर Gemini AI द्वारा तैयार किया गया है। यह वित्तीय गणना या बाज़ार लाभ की गारंटी नहीं देता।"
      : "Generated by Gemini AI from your saved deterministic calculations. All financial math remains computed by the deterministic engine; this guidance does not guarantee market prices or profits.";

  return {
    ok: true,
    status: "CONFIGURED",
    advice: {
      sourceType: "GEMINI_AI",
      modelUsed: config.model,
      language: params.language,
      ...validated.data,
      disclaimer,
    },
  };
}
