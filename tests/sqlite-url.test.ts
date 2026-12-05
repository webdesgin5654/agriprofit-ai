import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveSqliteDatabaseUrl } from "@/server/db/sqlite-url";

describe("resolveSqliteDatabaseUrl", () => {
  it("resolves relative SQLite paths from the Prisma schema directory", () => {
    const schemaDirectory = path.resolve("prisma");

    expect(
      resolveSqliteDatabaseUrl("file:./dev.db", schemaDirectory),
    ).toBe(`file:${path.resolve(schemaDirectory, "dev.db").replace(/\\/g, "/")}`);
  });

  it("preserves absolute paths, in-memory URLs, and query options", () => {
    const absoluteUrl = `file:${path.resolve("data", "existing.db").replace(/\\/g, "/")}`;

    expect(resolveSqliteDatabaseUrl(absoluteUrl)).toBe(absoluteUrl);
    expect(resolveSqliteDatabaseUrl("file::memory:")).toBe("file::memory:");
    expect(resolveSqliteDatabaseUrl("file:./dev.db?mode=memory")).toBe(
      `file:${path.resolve("prisma", "dev.db").replace(/\\/g, "/")}?mode=memory`,
    );
  });

  it("leaves non-SQLite database URLs unchanged", () => {
    const postgresUrl = "postgresql://user:password@localhost:5432/agri";

    expect(resolveSqliteDatabaseUrl(postgresUrl)).toBe(postgresUrl);
  });
});
