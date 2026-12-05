import { prisma } from "@/server/db/prisma";
import { isGeminiConfigured, validateServerEnv } from "@/server/validation/env";

export interface HealthCheckResult {
  status: "ok" | "degraded";
  service: string;
  phase: string;
  database: "connected" | "disconnected";
  aiConfigured: boolean;
  timestamp: string;
}

/**
 * Checks application and database health without exposing internal secrets,
 * connection strings, or stack traces.
 */
export async function getHealthStatus(): Promise<HealthCheckResult> {
  const timestamp = new Date().toISOString();
  let database: "connected" | "disconnected" = "disconnected";

  try {
    validateServerEnv();
    await prisma.$queryRaw`SELECT 1`;
    database = "connected";
  } catch {
    database = "disconnected";
  }

  return {
    status: database === "connected" ? "ok" : "degraded",
    service: "agriprofit-ai",
    phase: "phase-7-vercel-neon-postgres",
    database,
    aiConfigured: isGeminiConfigured(),
    timestamp,
  };
}
