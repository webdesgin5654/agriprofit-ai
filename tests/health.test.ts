import { beforeEach, describe, expect, it, vi } from "vitest";

const queryRawMock = vi.fn();

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    $queryRaw: queryRawMock,
  },
}));

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DATABASE_URL = "file:./dev.db";
    delete process.env.GEMINI_API_KEY;
  });

  it("returns 200 ok when database connectivity succeeds", async () => {
    queryRawMock.mockResolvedValueOnce([{ 1: 1 }]);

    const { GET } = await import("@/app/api/health/route");
    const response = await GET();
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.status).toBe("ok");
    expect(body.service).toBe("agriprofit-ai");
    expect(body.database).toBe("connected");
    expect(body.aiConfigured).toBe(false);
    expect(JSON.stringify(body)).not.toContain("file:./dev.db");
  });

  it("returns 503 degraded without exposing internal errors when database fails", async () => {
    queryRawMock.mockRejectedValueOnce(new Error("SQLITE_CANTOPEN: /secret/path"));

    const { GET } = await import("@/app/api/health/route");
    const response = await GET();
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(503);
    expect(body.status).toBe("degraded");
    expect(body.database).toBe("disconnected");
    expect(JSON.stringify(body)).not.toContain("SQLITE_CANTOPEN");
    expect(JSON.stringify(body)).not.toContain("/secret/path");
  });
});
