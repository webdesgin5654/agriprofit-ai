import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { isValidPostgresUrl } from "@/server/validation/env";

interface CachedPrismaEntry {
  client: PrismaClient;
  pool: Pool;
  connectionString: string;
}

const globalForPrisma = globalThis as unknown as {
  __agriprofitPrisma?: CachedPrismaEntry;
};

function createPrismaEntry(connectionString: string): CachedPrismaEntry {
  const pool = new Pool({
    connectionString,
    max: process.env.VERCEL ? 3 : 10,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });

  pool.on("error", (err) => {
    console.error("[AgriProfit DB] Idle PostgreSQL pool client error:", err.message);
  });

  const adapter = new PrismaPg(pool);
  const client = new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["warn", "error"]
        : ["error"],
  });

  const originalDisconnect = client.$disconnect.bind(client);
  client.$disconnect = async () => {
    try {
      await originalDisconnect();
    } finally {
      if (globalForPrisma.__agriprofitPrisma?.client === client) {
        globalForPrisma.__agriprofitPrisma = undefined;
      }
      await pool.end().catch(() => undefined);
    }
  };

  return { client, pool, connectionString };
}

function getPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!isValidPostgresUrl(connectionString)) {
    throw new Error(
      "DATABASE_URL must be configured as a valid PostgreSQL connection string (postgresql://...).",
    );
  }

  const cached = globalForPrisma.__agriprofitPrisma;
  if (cached && cached.connectionString === connectionString) {
    return cached.client;
  }

  if (cached) {
    void cached.client.$disconnect().catch(() => undefined);
  }

  const entry = createPrismaEntry(connectionString);
  globalForPrisma.__agriprofitPrisma = entry;
  return entry.client;
}

/**
 * Lazily initialized Prisma 7 PostgreSQL client backed by `@prisma/adapter-pg`.
 * Importing this module during `next build` or static analysis never opens a
 * database connection; connections are created strictly on first query execution.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
