import { isIP } from "node:net";

function isProxyTrusted(rawEnv: NodeJS.ProcessEnv = process.env): boolean {
  const explicit = rawEnv.TRUST_PROXY?.trim().toLowerCase();
  if (explicit === "true") return true;
  if (explicit === "false") return false;
  return rawEnv.VERCEL === "1" || Boolean(rawEnv.K_SERVICE?.trim());
}

function getTrustedProxyHops(rawEnv: NodeJS.ProcessEnv = process.env): number {
  const parsed = Number.parseInt(rawEnv.TRUSTED_PROXY_HOPS ?? "1", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, 10);
}

/**
 * Extracts a client IP address for rate limiting without trusting client-spoofed
 * proxy headers unless TRUST_PROXY=true is explicitly enabled (or running on Vercel/Cloud Run).
 * When trusted, selects the rightmost proxy-appended validated IP.
 */
export function getClientIp(
  request: Request,
  rawEnv: NodeJS.ProcessEnv = process.env,
): string {
  if (!isProxyTrusted(rawEnv)) {
    return "local";
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const validatedIps = forwardedFor
      .split(",")
      .map((part) => part.trim())
      .filter((part) => isIP(part) !== 0);

    if (validatedIps.length > 0) {
      const hops = getTrustedProxyHops(rawEnv);
      const index = Math.max(0, validatedIps.length - hops);
      return validatedIps[index] ?? "local";
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && isIP(realIp) !== 0) {
    return realIp;
  }

  return "local";
}

function getAllowedConfiguredHosts(rawEnv: NodeJS.ProcessEnv): Set<string> {
  const hosts = new Set<string>();
  const candidates = [
    ...(rawEnv.APP_URL?.split(",") ?? []),
    rawEnv.VERCEL_URL,
    rawEnv.VERCEL_BRANCH_URL,
    rawEnv.VERCEL_PROJECT_PRODUCTION_URL,
  ];

  for (const rawCandidate of candidates) {
    const trimmed = rawCandidate?.trim();
    if (!trimmed) continue;
    try {
      const withScheme = trimmed.includes("://")
        ? trimmed
        : `https://${trimmed}`;
      hosts.add(new URL(withScheme).host);
    } catch {
      // Ignore malformed env URL candidates.
    }
  }

  return hosts;
}

/**
 * Determines whether the incoming HTTP request arrived over HTTPS (directly or
 * through a trusted TLS-terminating reverse proxy).
 */
export function isRequestHttps(
  request: Request,
  rawEnv: NodeJS.ProcessEnv = process.env,
): boolean {
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();

  if (isProxyTrusted(rawEnv) && forwardedProto) {
    return forwardedProto === "https";
  }

  try {
    const reqUrl = new URL(request.url);
    if (reqUrl.protocol === "https:") return true;
    if (reqUrl.protocol === "http:") {
      // Behind non-Vercel/unconfigured reverse proxies, Cloud Run / Fly / Nginx
      // often keep request.url as http://0.0.0.0:3000 while forwarding https Origin.
      const origin = request.headers.get("origin");
      if (forwardedProto === "https" && origin?.startsWith("https://")) {
        return true;
      }
      return false;
    }
  } catch {
    // Fallback below
  }

  return rawEnv.VERCEL === "1" || Boolean(rawEnv.APP_URL?.startsWith("https://"));
}

/**
 * Resolves the public request origin for safe redirects behind reverse proxies.
 */
export function getPublicRequestOrigin(
  request: Request,
  rawEnv: NodeJS.ProcessEnv = process.env,
): string {
  if (isProxyTrusted(rawEnv)) {
    const forwardedHost = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      ?.trim();
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    const host = forwardedHost || request.headers.get("host")?.trim();
    if (host) {
      const proto =
        forwardedProto === "https" || forwardedProto === "http"
          ? forwardedProto
          : isRequestHttps(request, rawEnv)
            ? "https"
            : "http";
      return `${proto}://${host}`;
    }
  }

  try {
    return new URL(request.url).origin;
  } catch {
    return rawEnv.APP_URL?.trim() || "http://localhost:3000";
  }
}

/**
 * Verifies same-origin request headers for state-changing endpoints to defend
 * against Cross-Site Request Forgery (CSRF).
 */
export function verifySameOrigin(
  request: Request,
  rawEnv: NodeJS.ProcessEnv = process.env,
): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return false;
  }

  const rawForwardedHost = isProxyTrusted(rawEnv)
    ? request.headers.get("x-forwarded-host")
    : null;
  const forwardedHost = rawForwardedHost?.split(",")[0]?.trim() || null;
  const host = forwardedHost ?? request.headers.get("host");
  const origin = request.headers.get("origin");
  const allowedHosts = getAllowedConfiguredHosts(rawEnv);

  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (host && originUrl.host === host) {
        return true;
      }
      if (allowedHosts.has(originUrl.host)) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refererUrl = new URL(referer);
      if (host && refererUrl.host === host) {
        return true;
      }
      if (allowedHosts.has(refererUrl.host)) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  // Non-browser API callers (e.g. server-side integration tests or CLI probes)
  // without Origin/Referer and without cross-site Sec-Fetch-Site are permitted.
  return true;
}
