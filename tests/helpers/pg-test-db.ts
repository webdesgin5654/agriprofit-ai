import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

export interface TestPostgresInstance {
  databaseUrl: string;
  stop: () => Promise<void>;
}

function loadPostgresMigrationSql(): string[] {
  const migrationsDir = path.resolve(process.cwd(), "prisma", "migrations");
  const entries = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  const statements: string[] = [];
  for (const dirName of entries) {
    const sqlPath = path.join(migrationsDir, dirName, "migration.sql");
    if (fs.existsSync(sqlPath)) {
      statements.push(fs.readFileSync(sqlPath, "utf8"));
    }
  }

  if (statements.length === 0) {
    throw new Error(
      `No PostgreSQL migration.sql files found under ${migrationsDir}`,
    );
  }

  return statements;
}

/**
 * Starts an isolated PostgreSQL instance using PGlite + TCP socket server,
 * applies the repository's actual PostgreSQL Prisma migrations, and returns
 * a `postgresql://` connection string compatible with `@prisma/adapter-pg`.
 */
export async function startTestPostgresDatabase(): Promise<TestPostgresInstance> {
  const pglite = new PGlite();
  await pglite.waitReady;

  for (const sql of loadPostgresMigrationSql()) {
    await pglite.exec(sql);
  }

  const server = new PGLiteSocketServer({
    db: pglite,
    host: "127.0.0.1",
    port: 0,
    maxConnections: 25,
  });
  await server.start();

  const addr = server.getServerConn();
  const databaseUrl = `postgresql://postgres:postgres@${addr}/postgres?sslmode=disable`;

  return {
    databaseUrl,
    stop: async () => {
      await server.stop().catch(() => undefined);
      await pglite.close().catch(() => undefined);
    },
  };
}
