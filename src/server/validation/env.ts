import { z } from "zod";

const KNOWN_PLACEHOLDER_PREFIXES = [
  "replace_with",
  "replace-with",
  "your_secret",
  "your-secret",
  "changeme",
  "placeholder",
  "example_secret",
];

export function isValidPostgresUrl(url: string | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === "postgresql:" || parsed.protocol === "postgres:") &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export function isValidSessionSecretValue(
  secret: string | undefined,
): secret is string {
  if (!secret) return false;
  const trimmed = secret.trim();
  if (trimmed.length < 32) return false;
  if (/^(.)\1+$/.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (KNOWN_PLACEHOLDER_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return false;
  }
  return true;
}

const postgresUrlSchema = z
  .string()
  .trim()
  .refine(
    isValidPostgresUrl,
    "Must be a valid PostgreSQL connection string (postgresql://...)",
  );

const serverEnvSchema = z
  .object({
    DATABASE_URL: postgresUrlSchema,
    DIRECT_URL: postgresUrlSchema.optional(),
    SESSION_SECRET: z
      .string()
      .trim()
      .min(32, "SESSION_SECRET must be at least 32 characters")
      .refine(
        isValidSessionSecretValue,
        "SESSION_SECRET must be a strong non-placeholder secret",
      )
      .optional(),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().trim().min(1).max(80).optional(),
    APP_URL: z.string().url().default("http://localhost:3000"),
    TRUST_PROXY: z.enum(["true", "false"]).default("false"),
    TRUSTED_PROXY_HOPS: z.coerce.number().int().min(1).max(10).default(1),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === "production" && !data.SESSION_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["SESSION_SECRET"],
        message: "SESSION_SECRET is required in production",
      });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function resolveTrustProxy(rawEnv: NodeJS.ProcessEnv): "true" | "false" {
  const explicit = rawEnv.TRUST_PROXY?.trim().toLowerCase();
  if (explicit === "true") return "true";
  if (explicit === "false") return "false";
  return rawEnv.VERCEL === "1" ? "true" : "false";
}

/**
 * Validates server environment variables without exposing secret values
 * in thrown errors or logs.
 */
export function validateServerEnv(
  rawEnv: NodeJS.ProcessEnv = process.env,
): ServerEnv {
  const nodeEnv = rawEnv.NODE_ENV || "development";
  const rawSessionSecret = rawEnv.SESSION_SECRET?.trim() || undefined;
  const sessionSecret =
    nodeEnv === "development" &&
    rawSessionSecret &&
    !isValidSessionSecretValue(rawSessionSecret)
      ? undefined
      : rawSessionSecret;

  const fallbackAppUrl = rawEnv.VERCEL_URL?.trim()
    ? `https://${rawEnv.VERCEL_URL.trim()}`
    : "http://localhost:3000";

  const normalized: Record<string, string | undefined> = {
    DATABASE_URL: rawEnv.DATABASE_URL?.trim() || undefined,
    DIRECT_URL: rawEnv.DIRECT_URL?.trim() || undefined,
    SESSION_SECRET: sessionSecret,
    GEMINI_API_KEY: rawEnv.GEMINI_API_KEY || undefined,
    GEMINI_MODEL: rawEnv.GEMINI_MODEL || undefined,
    APP_URL: rawEnv.APP_URL?.trim() || fallbackAppUrl,
    TRUST_PROXY: resolveTrustProxy(rawEnv),
    TRUSTED_PROXY_HOPS: rawEnv.TRUSTED_PROXY_HOPS || "1",
    NODE_ENV: nodeEnv,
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
  const secret = rawEnv.SESSION_SECRET?.trim();
  if (!isValidSessionSecretValue(secret)) {
    throw new Error(
      "SESSION_SECRET must be configured with at least 32 non-placeholder characters for authentication.",
    );
  }
  return secret;
}
