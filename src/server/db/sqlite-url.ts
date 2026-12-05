import path from "node:path";

export function resolveSqliteDatabaseUrl(
  databaseUrl: string,
  schemaDirectory = path.resolve(process.cwd(), "prisma"),
): string {
  if (!databaseUrl.startsWith("file:")) {
    return databaseUrl;
  }

  const rawPath = databaseUrl.slice("file:".length);
  const queryIndex = rawPath.indexOf("?");
  const filePath = queryIndex === -1 ? rawPath : rawPath.slice(0, queryIndex);
  const query = queryIndex === -1 ? "" : rawPath.slice(queryIndex);

  if (filePath === ":memory:" || path.isAbsolute(filePath)) {
    return databaseUrl;
  }

  const absolutePath = path.resolve(schemaDirectory, filePath);
  return `file:${absolutePath.replace(/\\/g, "/")}${query}`;
}
