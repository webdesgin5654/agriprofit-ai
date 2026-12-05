import crypto from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import type { AuthenticatedUser } from "@/server/auth/types";
import { isRequestHttps } from "@/server/auth/security";
import {
  isValidSessionSecretValue,
  requireSessionSecret,
} from "@/server/validation/env";

export const SESSION_COOKIE_NAME = "agriprofit_session";
const DEFAULT_SESSION_DAYS = 7;
const REMEMBER_SESSION_DAYS = 30;

export type SessionDbClient = PrismaClient | Prisma.TransactionClient;

export interface SessionCookieConfig {
  name: string;
  httpOnly: boolean;
  sameSite: "lax" | "none";
  secure: boolean;
  partitioned?: boolean;
  path: string;
  expires: Date;
  maxAge: number;
}

export interface SessionCookieContext {
  request?: Request;
  isHttps?: boolean;
  isEmbeddedIframe?: boolean;
}

export interface VerifiedSession {
  sessionId: string;
  expiresAt: Date;
  user: AuthenticatedUser;
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

function getSigningSecret(): string {
  const configuredSecret = process.env.SESSION_SECRET?.trim();
  if (isValidSessionSecretValue(configuredSecret)) {
    return configuredSecret;
  }

  if (
    process.env.NODE_ENV === "production" ||
    (process.env.NODE_ENV !== "development" && Boolean(configuredSecret))
  ) {
    // Fail fast in production: never generate an ephemeral random secret on process start,
    // because restarts or multiple workers would invalidate existing user sessions.
    return requireSessionSecret();
  }

  const globalForSecret = globalThis as unknown as {
    __devFallbackSessionSecret?: string;
  };
  if (!globalForSecret.__devFallbackSessionSecret) {
    console.warn(
      "[AgriProfit Auth] SESSION_SECRET not set or using placeholder; using an ephemeral development-only signing secret. Set a strong SESSION_SECRET in .env to persist sessions across restarts.",
    );
    globalForSecret.__devFallbackSessionSecret = crypto
      .randomBytes(32)
      .toString("hex");
  }
  return globalForSecret.__devFallbackSessionSecret;
}

export function hashSessionToken(rawToken: string): string {
  const secret = getSigningSecret();
  return crypto.createHmac("sha256", secret).update(rawToken).digest("hex");
}

function resolveCookieSecurityContext(
  nodeEnv: string | undefined,
  context?: SessionCookieContext,
): { secure: boolean; sameSite: "lax" | "none"; partitioned?: boolean } {
  const explicitSecure = process.env.COOKIE_SECURE?.trim().toLowerCase();
  let secure: boolean;

  if (explicitSecure === "true") {
    secure = true;
  } else if (explicitSecure === "false") {
    secure = false;
  } else if (typeof context?.isHttps === "boolean") {
    secure = context.isHttps;
  } else if (context?.request) {
    secure = isRequestHttps(context.request);
  } else {
    secure = nodeEnv === "production";
  }

  const embedded =
    context?.isEmbeddedIframe ??
    (context?.request?.headers.get("x-agriprofit-embedded") === "1" ||
      context?.request?.headers.get("sec-fetch-dest") === "iframe");

  if (secure && embedded) {
    return {
      secure: true,
      sameSite: "none",
      partitioned: true,
    };
  }

  return {
    secure,
    sameSite: "lax",
  };
}

/**
 * Builds host-only, HttpOnly session cookie attributes.
 * - Direct top-level HTTPS production: `HttpOnly; Secure; SameSite=Lax`
 * - Embedded HTTPS iframe preview: `HttpOnly; Secure; SameSite=None; Partitioned`
 * - Plain HTTP local dev / local HTTP production: `HttpOnly; SameSite=Lax` (no `Secure`, which HTTP browsers reject)
 */
export function buildSessionCookieConfig(
  expiresAt: Date,
  nodeEnv: string | undefined = process.env.NODE_ENV,
  context?: SessionCookieContext,
): SessionCookieConfig {
  const maxAge = Math.max(
    0,
    Math.floor((expiresAt.getTime() - Date.now()) / 1000),
  );
  const sec = resolveCookieSecurityContext(nodeEnv, context);

  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: sec.sameSite,
    secure: sec.secure,
    ...(sec.partitioned ? { partitioned: true } : {}),
    path: "/",
    expires: expiresAt,
    maxAge,
  };
}

export function buildClearSessionCookieConfig(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  context?: SessionCookieContext,
): SessionCookieConfig & { value: string } {
  const sec = resolveCookieSecurityContext(nodeEnv, context);

  return {
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: sec.sameSite,
    secure: sec.secure,
    ...(sec.partitioned ? { partitioned: true } : {}),
    path: "/",
    expires: new Date(0),
    maxAge: 0,
  };
}

export async function revokeSessionToken(
  rawToken: string | undefined | null,
  dbClient: SessionDbClient = prisma,
): Promise<void> {
  if (!rawToken || rawToken.trim().length === 0) {
    return;
  }

  try {
    const tokenHash = hashSessionToken(rawToken);
    await dbClient.session.deleteMany({
      where: { tokenHash },
    });
  } catch {
    // Ignore errors when clearing malformed or legacy tokens during logout.
  }
}

export async function createDatabaseSession(
  params: {
    userId: string;
    rememberMe?: boolean;
    userAgent?: string | null;
    previousRawToken?: string | null;
  },
  dbClient: SessionDbClient = prisma,
): Promise<{ sessionId: string; rawToken: string; expiresAt: Date }> {
  // Always revoke any existing session cookie before issuing a new token
  // to prevent session fixation attacks.
  if (params.previousRawToken) {
    await revokeSessionToken(params.previousRawToken, dbClient);
  }

  const days = params.rememberMe ? REMEMBER_SESSION_DAYS : DEFAULT_SESSION_DAYS;
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);

  const session = await dbClient.session.create({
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
