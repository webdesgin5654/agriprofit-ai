import crypto from "node:crypto";
import { prisma } from "@/server/db/prisma";
import type { AuthenticatedUser } from "@/server/auth/types";
import { requireSessionSecret } from "@/server/validation/env";

export const SESSION_COOKIE_NAME = "agriprofit_session";
const DEFAULT_SESSION_DAYS = 7;
const REMEMBER_SESSION_DAYS = 30;

export interface SessionCookieConfig {
  name: string;
  httpOnly: boolean;
  sameSite: "lax";
  secure: boolean;
  path: string;
  expires: Date;
  maxAge: number;
}

export interface VerifiedSession {
  sessionId: string;
  expiresAt: Date;
  user: AuthenticatedUser;
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashSessionToken(rawToken: string): string {
  const secret = requireSessionSecret();
  return crypto.createHmac("sha256", secret).update(rawToken).digest("hex");
}

export function buildSessionCookieConfig(
  expiresAt: Date,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): SessionCookieConfig {
  const maxAge = Math.max(
    0,
    Math.floor((expiresAt.getTime() - Date.now()) / 1000),
  );
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax",
    secure: nodeEnv === "production",
    path: "/",
    expires: expiresAt,
    maxAge,
  };
}

export function buildClearSessionCookieConfig(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): SessionCookieConfig & { value: string } {
  return {
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: nodeEnv === "production",
    path: "/",
    expires: new Date(0),
    maxAge: 0,
  };
}

export async function revokeSessionToken(
  rawToken: string | undefined | null,
): Promise<void> {
  if (!rawToken || rawToken.trim().length === 0) {
    return;
  }

  try {
    const tokenHash = hashSessionToken(rawToken);
    await prisma.session.deleteMany({
      where: { tokenHash },
    });
  } catch {
    // Ignore errors when clearing malformed or legacy tokens during logout.
  }
}

export async function createDatabaseSession(params: {
  userId: string;
  rememberMe?: boolean;
  userAgent?: string | null;
  previousRawToken?: string | null;
}): Promise<{ sessionId: string; rawToken: string; expiresAt: Date }> {
  // Always revoke any existing session cookie before issuing a new token
  // to prevent session fixation attacks.
  if (params.previousRawToken) {
    await revokeSessionToken(params.previousRawToken);
  }

  const days = params.rememberMe ? REMEMBER_SESSION_DAYS : DEFAULT_SESSION_DAYS;
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);

  const session = await prisma.session.create({
    data: {
      userId: params.userId,
      tokenHash,
      expiresAt,
      userAgent: params.userAgent ? params.userAgent.slice(0, 255) : null,
    },
    select: {
      id: true,
      expiresAt: true,
    },
  });

  return {
    sessionId: session.id,
    rawToken,
    expiresAt: session.expiresAt,
  };
}

export async function verifySessionToken(
  rawToken: string | undefined | null,
): Promise<VerifiedSession | null> {
  if (!rawToken || rawToken.trim().length === 0) {
    return null;
  }

  let tokenHash: string;
  try {
    tokenHash = hashSessionToken(rawToken);
  } catch {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      expiresAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          district: true,
          state: true,
        },
      },
    },
  });

  if (!session) {
    return null;
  }

  if (session.expiresAt <= new Date()) {
    await prisma.session.deleteMany({
      where: { id: session.id },
    });
    return null;
  }

  return {
    sessionId: session.id,
    expiresAt: session.expiresAt,
    user: session.user,
  };
}
