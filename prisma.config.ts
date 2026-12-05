import "dotenv/config";
import { defineConfig, env } from "prisma/config";
import { resolveSqliteDatabaseUrl } from "./src/server/db/sqlite-url";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: resolveSqliteDatabaseUrl(env("DATABASE_URL")),
  },
});
