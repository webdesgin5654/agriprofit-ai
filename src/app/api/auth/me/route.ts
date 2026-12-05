import type { NextRequest } from "next/server";
import { jsonNoStore, readSessionCookie } from "@/server/auth/http";
import { verifySessionToken } from "@/server/auth/session";

export async function GET(request: NextRequest) {
  const rawToken = readSessionCookie(request);
  const session = await verifySessionToken(rawToken);

  if (!session) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  return jsonNoStore({ user: session.user }, 200);
}
