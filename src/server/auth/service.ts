import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import type { AuthenticatedUser } from "@/server/auth/types";
import {
  hashPassword,
  verifyDummyPassword,
  verifyPassword,
} from "@/server/auth/password";
import { createDatabaseSession } from "@/server/auth/session";
import { loginSchema, registerSchema } from "@/server/validation/auth";

export class AuthServiceError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(
    code: string,
    message: string,
    statusCode: number,
    fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "AuthServiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.fieldErrors = fieldErrors;
  }
}

function mapZodIssuesToFieldErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "form";
    const list = fieldErrors[key] ?? [];
    list.push(issue.message);
    fieldErrors[key] = list;
  }
  return fieldErrors;
}

export interface AuthResult {
  user: AuthenticatedUser;
  rawToken: string;
  expiresAt: Date;
}

export async function registerAccount(
  payload: unknown,
  metadata?: { userAgent?: string | null; previousRawToken?: string | null },
): Promise<AuthResult> {
  const parsed = registerSchema.safeParse(payload);
  if (!parsed.success) {
    throw new AuthServiceError(
      "VALIDATION_ERROR",
      "Please check the highlighted registration fields.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const { name, email, password } = parsed.data;

  const existing = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });

  if (existing) {
    throw new AuthServiceError(
      "EMAIL_EXISTS",
      "An account with this email address already exists.",
      409,
      { email: ["An account with this email address already exists."] },
    );
  }

  const passwordHash = await hashPassword(password);

  try {
    return await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: {
          id: true,
          name: true,
          email: true,
          district: true,
          state: true,
        },
      });

      const session = await createDatabaseSession(
        {
          userId: createdUser.id,
          rememberMe: false,
          userAgent: metadata?.userAgent,
          previousRawToken: metadata?.previousRawToken,
        },
        tx,
      );

      return {
        user: createdUser,
        rawToken: session.rawToken,
        expiresAt: session.expiresAt,
      };
    });
  } catch (error) {
    const isUniqueViolation =
      (error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002") ||
      (typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === "P2002");

    if (isUniqueViolation) {
      throw new AuthServiceError(
        "EMAIL_EXISTS",
        "An account with this email address already exists.",
        409,
        { email: ["An account with this email address already exists."] },
      );
    }
    throw error;
  }
}

export async function loginAccount(
  payload: unknown,
  metadata?: { userAgent?: string | null; previousRawToken?: string | null },
): Promise<AuthResult> {
  const parsed = loginSchema.safeParse(payload);
  if (!parsed.success) {
    throw new AuthServiceError(
      "VALIDATION_ERROR",
      "Please enter a valid email address and password.",
      400,
      mapZodIssuesToFieldErrors(parsed.error.issues),
    );
  }

  const { email, password, rememberMe } = parsed.data;

  const userRecord = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: {
      id: true,
      name: true,
      email: true,
      district: true,
      state: true,
      passwordHash: true,
    },
  });

  if (!userRecord) {
    await verifyDummyPassword(password);
    throw new AuthServiceError(
      "INVALID_CREDENTIALS",
      "Invalid email or password.",
      401,
    );
  }

  const passwordMatches = await verifyPassword(
    password,
    userRecord.passwordHash,
  );
  if (!passwordMatches) {
    throw new AuthServiceError(
      "INVALID_CREDENTIALS",
      "Invalid email or password.",
      401,
    );
  }

  const session = await createDatabaseSession({
    userId: userRecord.id,
    rememberMe,
    userAgent: metadata?.userAgent,
    previousRawToken: metadata?.previousRawToken,
  });

  const user: AuthenticatedUser = {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    district: userRecord.district,
    state: userRecord.state,
  };

  return {
    user,
    rawToken: session.rawToken,
    expiresAt: session.expiresAt,
  };
}
