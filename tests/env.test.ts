import { describe, expect, it } from "vitest";
import { isGeminiConfigured, validateServerEnv } from "@/server/validation/env";

const VALID_PG_URL =
  "postgresql://user:pass@ep-cool-rain-123456-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require";
const VALID_DIRECT_URL =
  "postgresql://user:pass@ep-cool-rain-123456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require";

describe("validateServerEnv", () => {
  it("accepts valid PostgreSQL server configuration", () => {
    const env = validateServerEnv({
      DATABASE_URL: VALID_PG_URL,
      DIRECT_URL: VALID_DIRECT_URL,
      SESSION_SECRET: "12345678901234567890123456789012",
      APP_URL: "http://localhost:3000",
      NODE_ENV: "test",
    });

    expect(env.DATABASE_URL).toBe(VALID_PG_URL);
    expect(env.DIRECT_URL).toBe(VALID_DIRECT_URL);
    expect(env.NODE_ENV).toBe("test");
    expect(env.APP_URL).toBe("http://localhost:3000");
  });

  it("rejects non-PostgreSQL DATABASE_URL and invalid secrets without leaking values", () => {
    const shortSecret = "too-short-secret-value";

    expect(() =>
      validateServerEnv({
        DATABASE_URL: "file:./dev.db",
        SESSION_SECRET: "12345678901234567890123456789012",
        NODE_ENV: "test",
      }),
    ).toThrow(/DATABASE_URL/);

    expect(() =>
      validateServerEnv({
        DATABASE_URL: VALID_PG_URL,
        SESSION_SECRET: shortSecret,
        NODE_ENV: "test",
      }),
    ).toThrow(/SESSION_SECRET/);

    try {
      validateServerEnv({
        DATABASE_URL: "",
        SESSION_SECRET: shortSecret,
        NODE_ENV: "test",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).not.toContain(shortSecret);
    }
  });

  it("requires a persistent non-placeholder SESSION_SECRET in production and handles Vercel defaults", () => {
    expect(() =>
      validateServerEnv({
        DATABASE_URL: VALID_PG_URL,
        NODE_ENV: "production",
      }),
    ).toThrow(/SESSION_SECRET/);

    expect(() =>
      validateServerEnv({
        DATABASE_URL: VALID_PG_URL,
        SESSION_SECRET: "replace_with_32_plus_char_secret_value_here",
        NODE_ENV: "production",
      }),
    ).toThrow(/SESSION_SECRET/);

    expect(() =>
      validateServerEnv({
        DATABASE_URL: VALID_PG_URL,
        SESSION_SECRET: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        NODE_ENV: "production",
      }),
    ).toThrow(/SESSION_SECRET/);

    const prodEnv = validateServerEnv({
      DATABASE_URL: VALID_PG_URL,
      SESSION_SECRET: "9f3c7e1a5b8d2f406a1c3e5b7d9f0123456789abcdef0123",
      VERCEL: "1",
      VERCEL_URL: "agriprofit-ai.vercel.app",
      TRUSTED_PROXY_HOPS: "2",
      NODE_ENV: "production",
    });
    expect(prodEnv.NODE_ENV).toBe("production");
    expect(prodEnv.TRUST_PROXY).toBe("true");
    expect(prodEnv.APP_URL).toBe("https://agriprofit-ai.vercel.app");
    expect(prodEnv.TRUSTED_PROXY_HOPS).toBe(2);

    const devPlaceholderEnv = validateServerEnv({
      DATABASE_URL: VALID_PG_URL,
      SESSION_SECRET: "replace-with-a-64-char-random-hex-secret-in-env",
      NODE_ENV: "development",
    });
    expect(devPlaceholderEnv.SESSION_SECRET).toBeUndefined();
  });

  it("detects whether GEMINI_API_KEY is configured", () => {
    expect(isGeminiConfigured({ NODE_ENV: "test" })).toBe(false);
    expect(
      isGeminiConfigured({ NODE_ENV: "test", GEMINI_API_KEY: "   " }),
    ).toBe(false);
    expect(
      isGeminiConfigured({ NODE_ENV: "test", GEMINI_API_KEY: "test-key" }),
    ).toBe(true);
  });
});
