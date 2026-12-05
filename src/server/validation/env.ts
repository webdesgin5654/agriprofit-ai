import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET must be at least 32 characters")
    .optional(),
  GEMINI_API_KEY: z.string().optional(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Validates server environment variables without exposing secret values
 * in thrown errors or logs.
 */
export function validateServerEnv(
  rawEnv: NodeJS.ProcessEnv = process.env,
): ServerEnv {
  const normalized: Record<string, string | undefined> = {
    DATABASE_URL: rawEnv.DATABASE_URL,
    SESSION_SECRET: rawEnv.SESSION_SECRET || undefined,
    GEMINI_API_KEY: rawEnv.GEMINI_API_KEY || undefined,
    APP_URL: rawEnv.APP_URL || "http://localhost:3000",
    NODE_ENV: rawEnv.NODE_ENV || "development",
  };

  const parsed = serverEnvSchema.safeParse(normalized);
  if (!parsed.success) {
    const invalidKeys = parsed.error.issues
      .map((issue) => issue.path.join(".") || "environment")
      .join(", ");
    throw new Error(
      `Invalid server environment configuration for: ${invalidKeys}`,
    );
  }

  return parsed.data;
}

export function isGeminiConfigured(
  rawEnv: NodeJS.ProcessEnv = process.env,
): boolean {
  return Boolean(rawEnv.GEMINI_API_KEY && rawEnv.GEMINI_API_KEY.trim().length > 0);
}

/**
 * Requires a strong SESSION_SECRET for signing and verifying authentication
 * session tokens. Never includes the secret value in error messages.
 */
export function requireSessionSecret(
  rawEnv: NodeJS.ProcessEnv = process.env,
): string {
  const secret = rawEnv.SESSION_SECRET;
  if (!secret || secret.trim().length < 32) {
    throw new Error(
      "SESSION_SECRET must be configured with at least 32 characters for authentication.",
    );
  }
  return secret;
}

