import type { NextRequest } from "next/server";
import {
  clearSessionCookie,
  jsonNoStore,
  readSessionCookie,
} from "@/server/auth/http";
import { verifySameOrigin } from "@/server/auth/security";
import { revokeSessionToken } from "@/server/auth/session";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return jsonNoStore({ error: "Cross-origin request blocked." }, 403);
  }

  const rawToken = readSessionCookie(request);
  await revokeSessionToken(rawToken);

  const response = jsonNoStore({ success: true }, 200);
  clearSessionCookie(response, request);
  return response;
}
