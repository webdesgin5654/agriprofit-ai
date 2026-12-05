import { describe, expect, it } from "vitest";
import { isGeminiConfigured, validateServerEnv } from "@/server/validation/env";

describe("validateServerEnv", () => {
  it("accepts valid server configuration", () => {
    const env = validateServerEnv({
      DATABASE_URL: "file:./dev.db",
      SESSION_SECRET: "12345678901234567890123456789012",
      APP_URL: "http://localhost:3000",
      NODE_ENV: "test",
    });

    expect(env.DATABASE_URL).toBe("file:./dev.db");
    expect(env.NODE_ENV).toBe("test");
    expect(env.APP_URL).toBe("http://localhost:3000");
  });

  it("throws without leaking secret values when configuration is invalid", () => {
    const shortSecret = "too-short-secret-value";

    expect(() =>
      validateServerEnv({
        DATABASE_URL: "file:./dev.db",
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
