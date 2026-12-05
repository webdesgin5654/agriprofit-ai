import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "agriprofit-auth-test-"));
const tempDbPath = path.join(tempDir, "test.db");
const sourceDbPath = path.resolve(process.cwd(), "prisma", "dev.db");

let prismaClient: typeof import("@/server/db/prisma").prisma;
let registerPOST: typeof import("@/app/api/auth/register/route").POST;
let loginPOST: typeof import("@/app/api/auth/login/route").POST;
let logoutPOST: typeof import("@/app/api/auth/logout/route").POST;
let meGET: typeof import("@/app/api/auth/me/route").GET;
let buildSessionCookieConfig: typeof import("@/server/auth/session").buildSessionCookieConfig;
let hashSessionToken: typeof import("@/server/auth/session").hashSessionToken;
let verifySessionToken: typeof import("@/server/auth/session").verifySessionToken;
let SESSION_COOKIE_NAME: string;
let resetLoginRateLimiter: typeof import("@/server/auth/rate-limit").resetLoginRateLimiter;
let proxyFn: typeof import("@/proxy").proxy;

function makeJsonRequest(
  url: string,
  body: unknown,
  headers?: Record<string, string>,
): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      host: "localhost:3000",
      origin: "http://localhost:3000",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function makeFormRequest(
  url: string,
  body: Record<string, string>,
  headers?: Record<string, string>,
): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      host: "localhost:3000",
      origin: "http://localhost:3000",
      ...headers,
    },
    body: new URLSearchParams(body).toString(),
  });
}

function extractSessionCookie(setCookieHeader: string | null): string | null {
  if (!setCookieHeader) return null;
  const prefix = `${SESSION_COOKIE_NAME}=`;
  const start = setCookieHeader.indexOf(prefix);
  if (start === -1) return null;
  const rest = setCookieHeader.slice(start + prefix.length);
  const end = rest.indexOf(";");
  return end === -1 ? rest : rest.slice(0, end);
}

describe("Phase 2 Authentication & Session Security", () => {
  beforeAll(async () => {
    fs.copyFileSync(sourceDbPath, tempDbPath);
    process.env.DATABASE_URL = `file:${tempDbPath.replace(/\\/g, "/")}`;
    process.env.SESSION_SECRET =
      "test-session-secret-minimum-32-characters-long-2026";
    process.env.APP_URL = "http://localhost:3000";

    vi.resetModules();

    const dbMod = await import("@/server/db/prisma");
    prismaClient = dbMod.prisma;

    registerPOST = (await import("@/app/api/auth/register/route")).POST;
    loginPOST = (await import("@/app/api/auth/login/route")).POST;
    logoutPOST = (await import("@/app/api/auth/logout/route")).POST;
    meGET = (await import("@/app/api/auth/me/route")).GET;

    const sessionMod = await import("@/server/auth/session");
    buildSessionCookieConfig = sessionMod.buildSessionCookieConfig;
    hashSessionToken = sessionMod.hashSessionToken;
    verifySessionToken = sessionMod.verifySessionToken;
    SESSION_COOKIE_NAME = sessionMod.SESSION_COOKIE_NAME;

    resetLoginRateLimiter = (await import("@/server/auth/rate-limit"))
      .resetLoginRateLimiter;
    proxyFn = (await import("@/proxy")).proxy;
  });

  beforeEach(() => {
    resetLoginRateLimiter();
  });

  afterAll(async () => {
    await prismaClient?.$disconnect();
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup race on Windows file handles.
    }
  });

  it("rejects invalid email, weak password, mismatched password, and missing terms on registration", async () => {
    const invalidEmailRes = await registerPOST(
      makeJsonRequest("http://localhost:3000/api/auth/register", {
        name: "Farmer One",
        email: "not-an-email",
        password: "StrongPassword!1",
        confirmPassword: "StrongPassword!1",
        acceptTerms: true,
      }),
    );
    expect(invalidEmailRes.status).toBe(400);

    const weakPasswordRes = await registerPOST(
      makeJsonRequest("http://localhost:3000/api/auth/register", {
        name: "Farmer One",
        email: "farmer1@example.com",
        password: "weak",
        confirmPassword: "weak",
        acceptTerms: true,
      }),
    );
    expect(weakPasswordRes.status).toBe(400);

    const mismatchRes = await registerPOST(
      makeJsonRequest("http://localhost:3000/api/auth/register", {
        name: "Farmer One",
        email: "farmer1@example.com",
        password: "StrongPassword!1",
        confirmPassword: "DifferentPassword!2",
        acceptTerms: true,
      }),
    );
    expect(mismatchRes.status).toBe(400);

    const noTermsRes = await registerPOST(
      makeJsonRequest("http://localhost:3000/api/auth/register", {
        name: "Farmer One",
        email: "farmer1@example.com",
        password: "StrongPassword!1",
        confirmPassword: "StrongPassword!1",
        acceptTerms: false,
      }),
    );
    expect(noTermsRes.status).toBe(400);
  });

  it("registers a valid user, hashes password in DB, issues secure HTTP-only cookie, and rejects duplicates", async () => {
    const email = "rajesh.bihar@example.com";
    const plainPassword = "StrongPassword!1";

    const response = await registerPOST(
      makeJsonRequest("http://localhost:3000/api/auth/register", {
        name: "Rajesh Kumar",
        email,
        password: plainPassword,
        confirmPassword: plainPassword,
        acceptTerms: true,
      }),
    );

    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      user: { id: string; name: string; email: string };
    };
    expect(body.user.email).toBe(email);
    expect(body.user.name).toBe("Rajesh Kumar");
    expect(JSON.stringify(body)).not.toContain(plainPassword);
    expect(JSON.stringify(body)).not.toContain("passwordHash");

    const setCookie = response.headers.get("set-cookie");
    expect(setCookie).toBeTruthy();
    expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookie?.toLowerCase()).toContain("httponly");
    expect(setCookie?.toLowerCase()).toContain("samesite=lax");

    const rawToken = extractSessionCookie(setCookie);
    expect(rawToken).toBeTruthy();

    const dbUser = await prismaClient.user.findUnique({
      where: { email },
    });
    expect(dbUser).toBeTruthy();
    expect(dbUser?.passwordHash).not.toBe(plainPassword);
    expect(dbUser?.passwordHash.startsWith("$2")).toBe(true);

    // Ensure raw session token is NOT stored directly in DB
    const dbSessions = await prismaClient.session.findMany({
      where: { userId: dbUser!.id },
    });
    expect(dbSessions.length).toBe(1);
    expect(dbSessions[0]?.tokenHash).not.toBe(rawToken);
    expect(dbSessions[0]?.tokenHash).toBe(hashSessionToken(rawToken!));

    // Duplicate email must be rejected with 409
    const duplicateRes = await registerPOST(
      makeJsonRequest("http://localhost:3000/api/auth/register", {
        name: "Rajesh Duplicate",
        email: "RAJESH.BIHAR@example.com",
        password: plainPassword,
        confirmPassword: plainPassword,
        acceptTerms: true,
      }),
    );
    expect(duplicateRes.status).toBe(409);
  });

  it("accepts native registration and login form submissions with secure sessions", async () => {
    const email = `native-form-${Date.now()}@example.com`;
    const password = "NativeForm#2026";

    const registerResponse = await registerPOST(
      makeFormRequest("http://localhost:3000/api/auth/register", {
        name: "Native Form Farmer",
        email,
        password,
        confirmPassword: password,
        acceptTerms: "on",
      }),
    );
    expect(registerResponse.status).toBe(303);
    expect(registerResponse.headers.get("location")).toBe(
      "http://localhost:3000/dashboard",
    );
    const registrationToken = extractSessionCookie(
      registerResponse.headers.get("set-cookie"),
    );
    expect(registrationToken).toBeTruthy();
    expect(
      await verifySessionToken(registrationToken!),
    ).not.toBeNull();

    const loginResponse = await loginPOST(
      makeFormRequest(
        "http://localhost:3000/api/auth/login",
        { email, password, rememberMe: "on" },
        { cookie: `${SESSION_COOKIE_NAME}=${registrationToken}` },
      ),
    );
    expect(loginResponse.status).toBe(303);
    const loginToken = extractSessionCookie(
      loginResponse.headers.get("set-cookie"),
    );
    expect(loginToken).toBeTruthy();
    expect(loginToken).not.toBe(registrationToken);
    expect(await verifySessionToken(registrationToken)).toBeNull();
    expect(await verifySessionToken(loginToken!)).not.toBeNull();
  });

  it(
    "authenticates valid login, rotates session token, and rejects wrong password without enumeration",
    async () => {
      const email = "sita.patna@example.com";
      const password = "HarvestSafe#2026";

      const regRes = await registerPOST(
        makeJsonRequest("http://localhost:3000/api/auth/register", {
          name: "Sita Devi",
          email,
          password,
          confirmPassword: password,
          acceptTerms: true,
        }),
      );
      expect(regRes.status).toBe(201);
      const oldToken = extractSessionCookie(regRes.headers.get("set-cookie"))!;

      // Wrong password rejected with generic 401
      const badLoginRes = await loginPOST(
        makeJsonRequest("http://localhost:3000/api/auth/login", {
          email,
          password: "WrongPassword!9",
        }),
      );
      expect(badLoginRes.status).toBe(401);
      const badBody = (await badLoginRes.json()) as { error: string };
      expect(badBody.error).toBe("Invalid email or password.");

      // Unknown email returns identical generic 401 (no account enumeration)
      const unknownRes = await loginPOST(
        makeJsonRequest("http://localhost:3000/api/auth/login", {
          email: "unknown.farmer@example.com",
          password: "WrongPassword!9",
        }),
      );
      expect(unknownRes.status).toBe(401);
      const unknownBody = (await unknownRes.json()) as { error: string };
      expect(unknownBody.error).toBe("Invalid email or password.");

      // Valid login with previous cookie rotates session and revokes old token
      const goodLoginRes = await loginPOST(
        makeJsonRequest(
          "http://localhost:3000/api/auth/login",
          { email, password, rememberMe: true },
          { cookie: `${SESSION_COOKIE_NAME}=${oldToken}` },
        ),
      );
      expect(goodLoginRes.status).toBe(200);
      const newToken = extractSessionCookie(goodLoginRes.headers.get("set-cookie"));
      expect(newToken).toBeTruthy();
      expect(newToken).not.toBe(oldToken);
      expect(await verifySessionToken(oldToken)).toBeNull();
      expect(await verifySessionToken(newToken!)).not.toBeNull();
    },
    15000,
  );

  it(
    "enforces login rate limiting after repeated failed attempts",
    async () => {
      const email = "sita.patna@example.com";
      const password = "HarvestSafe#2026";

      for (let i = 0; i < 5; i++) {
        const failRes = await loginPOST(
          makeJsonRequest(
            "http://localhost:3000/api/auth/login",
            { email, password: "BadPassword!1" },
            { "x-forwarded-for": "203.0.113.10" },
          ),
        );
        expect(failRes.status).toBe(401);
      }

      const limitedRes = await loginPOST(
        makeJsonRequest(
          "http://localhost:3000/api/auth/login",
          { email, password },
          { "x-forwarded-for": "203.0.113.10" },
        ),
      );
      expect(limitedRes.status).toBe(429);
      expect(limitedRes.headers.get("retry-after")).toBeTruthy();
    },
    15000,
  );

  it("denies unauthenticated access, allows authenticated access, revokes session on logout, and rejects expired sessions", async () => {
    // Unauthenticated /api/auth/me returns 401
    const unauthMe = await meGET(
      new NextRequest("http://localhost:3000/api/auth/me"),
    );
    expect(unauthMe.status).toBe(401);

    // Unauthenticated /dashboard redirected by proxy
    const proxyRedirect = proxyFn(
      new NextRequest("http://localhost:3000/dashboard"),
    );
    expect(proxyRedirect.status).toBe(307);
    expect(proxyRedirect.headers.get("location")).toBe(
      "http://localhost:3000/login",
    );

    // Register user
    const email = "amit.gaya@example.com";
    const password = "GrainPrice@2026";
    const regRes = await registerPOST(
      makeJsonRequest("http://localhost:3000/api/auth/register", {
        name: "Amit Prasad",
        email,
        password,
        confirmPassword: password,
        acceptTerms: true,
      }),
    );
    const token = extractSessionCookie(regRes.headers.get("set-cookie"))!;

    // Authenticated /api/auth/me succeeds
    const authedMe = await meGET(
      new NextRequest("http://localhost:3000/api/auth/me", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      }),
    );
    expect(authedMe.status).toBe(200);
    const meBody = (await authedMe.json()) as {
      user: { email: string; name: string };
    };
    expect(meBody.user.email).toBe(email);
    expect(meBody.user.name).toBe("Amit Prasad");

    // Authenticated /dashboard passes proxy
    const proxyNext = proxyFn(
      new NextRequest("http://localhost:3000/dashboard", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      }),
    );
    expect(proxyNext.status).toBe(200);

    // Logout revokes session and clears cookie
    const logoutRes = await logoutPOST(
      new NextRequest("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "http://localhost:3000",
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
        },
      }),
    );
    expect(logoutRes.status).toBe(200);
    const clearedCookie = logoutRes.headers.get("set-cookie");
    expect(clearedCookie?.toLowerCase()).toContain("max-age=0");

    // Revoked session is rejected on /api/auth/me
    const postLogoutMe = await meGET(
      new NextRequest("http://localhost:3000/api/auth/me", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      }),
    );
    expect(postLogoutMe.status).toBe(401);

    // Expired session is rejected and purged
    const loginRes = await loginPOST(
      makeJsonRequest("http://localhost:3000/api/auth/login", {
        email,
        password,
      }),
    );
    const freshToken = extractSessionCookie(loginRes.headers.get("set-cookie"))!;
    const freshHash = hashSessionToken(freshToken);
    await prismaClient.session.update({
      where: { tokenHash: freshHash },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const expiredMe = await meGET(
      new NextRequest("http://localhost:3000/api/auth/me", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${freshToken}` },
      }),
    );
    expect(expiredMe.status).toBe(401);
    expect(
      await prismaClient.session.findUnique({ where: { tokenHash: freshHash } }),
    ).toBeNull();
  });

  it("enforces Secure cookie flag in production and blocks cross-site origin requests", async () => {
    const futureDate = new Date(Date.now() + 3600_000);
    const prodCookie = buildSessionCookieConfig(futureDate, "production");
    expect(prodCookie.httpOnly).toBe(true);
    expect(prodCookie.sameSite).toBe("lax");
    expect(prodCookie.secure).toBe(true);
    expect(prodCookie.path).toBe("/");

    const devCookie = buildSessionCookieConfig(futureDate, "development");
    expect(devCookie.secure).toBe(false);

    const crossOriginRes = await loginPOST(
      makeJsonRequest(
        "http://localhost:3000/api/auth/login",
        { email: "a@example.com", password: "Password!1" },
        { origin: "https://evil.example.net", "sec-fetch-site": "cross-site" },
      ),
    );
    expect(crossOriginRes.status).toBe(403);
  });
});
