export type GeminiConfigurationStatus =
  | "NOT_CONFIGURED"
  | "CONFIGURED"
  | "UNAVAILABLE"
  | "ERROR";

export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";

export const PROHIBITED_DEPRECATED_MODELS = new Set([
  "gemini-1.5-flash",
  "gemini-1.5-pro",
  "gemini-pro",
  "gemini-2.0-flash",
  "gemini-2.0-pro",
  "gemini-2.0-flash-thinking",
]);

const PLACEHOLDER_KEYS = new Set([
  "your_api_key",
  "your-api-key",
  "replace_me",
  "changeme",
  "placeholder",
  "none",
  "null",
  "undefined",
]);

export interface GeminiConfigSummary {
  status: GeminiConfigurationStatus;
  configured: boolean;
  model: string;
  message: string;
}

const NON_TEXT_MODEL_PATTERNS = [
  "-image",
  "-tts",
  "-live",
  "lyria",
  "genie",
  "embedding",
  "transcribe",
  "imagen",
  "veo",
];

export function resolveConfiguredGeminiModel(
  rawEnv: NodeJS.ProcessEnv = process.env,
): { ok: true; model: string } | { ok: false; model: string; reason: string } {
  const rawModel = rawEnv.GEMINI_MODEL?.trim();
  if (!rawModel) {
    return { ok: true, model: DEFAULT_GEMINI_MODEL };
  }

  const lowerModel = rawModel.toLowerCase();

  if (PROHIBITED_DEPRECATED_MODELS.has(lowerModel)) {
    return {
      ok: false,
      model: rawModel,
      reason: `Configured Gemini model (${rawModel}) is deprecated or unsupported. Use an active text model such as ${DEFAULT_GEMINI_MODEL}.`,
    };
  }

  if (!/^[a-zA-Z0-9._-]{3,80}$/.test(rawModel)) {
    return {
      ok: false,
      model: rawModel,
      reason: "Configured GEMINI_MODEL contains invalid characters.",
    };
  }

  if (
    !lowerModel.startsWith("gemini-") ||
    NON_TEXT_MODEL_PATTERNS.some((pattern) => lowerModel.includes(pattern))
  ) {
    return {
      ok: false,
      model: rawModel,
      reason: `Configured GEMINI_MODEL (${rawModel}) is not a supported Gemini text-generation model. Use ${DEFAULT_GEMINI_MODEL}.`,
    };
  }

  return { ok: true, model: rawModel };
}

/**
 * Evaluates server-side Gemini availability safely without ever returning
 * or logging the secret API key.
 */
export function getGeminiConfigurationStatus(
  rawEnv: NodeJS.ProcessEnv = process.env,
): GeminiConfigSummary {
  const modelCheck = resolveConfiguredGeminiModel(rawEnv);
  if (!modelCheck.ok) {
    return {
      status: "ERROR",
      configured: false,
      model: modelCheck.model,
      message: modelCheck.reason,
    };
  }

  const rawKey = rawEnv.GEMINI_API_KEY;
  if (!rawKey || rawKey.trim().length === 0) {
    return {
      status: "NOT_CONFIGURED",
      configured: false,
      model: modelCheck.model,
      message:
        "Gemini AI is not configured on the server. Deterministic calculations and Rule-Based Selling Guidance remain fully active.",
    };
  }

  const trimmedKey = rawKey.trim();
  if (
    trimmedKey.length < 15 ||
    /\s/.test(trimmedKey) ||
    PLACEHOLDER_KEYS.has(trimmedKey.toLowerCase())
  ) {
    return {
      status: "ERROR",
      configured: false,
      model: modelCheck.model,
      message:
        "Server Gemini configuration is invalid. Rule-Based Selling Guidance remains available.",
    };
  }

  return {
    status: "CONFIGURED",
    configured: true,
    model: modelCheck.model,
    message: "Gemini AI Advisor is configured on the server.",
  };
}
