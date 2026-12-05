import { NextResponse } from "next/server";
import { getHealthStatus } from "@/server/services/health.service";

export async function GET(): Promise<NextResponse> {
  const health = await getHealthStatus();
  const httpStatus = health.status === "ok" ? 200 : 503;

  return NextResponse.json(health, {
    status: httpStatus,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
