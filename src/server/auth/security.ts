/**
 * Extracts a client IP address from standard proxy headers for rate limiting.
 */
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "local";
}

/**
 * Verifies same-origin request headers for state-changing endpoints to defend
 * against Cross-Site Request Forgery (CSRF).
 */
export function verifySameOrigin(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return false;
  }

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const origin = request.headers.get("origin");

  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (host && originUrl.host === host) {
        return true;
      }
      const configuredAppUrl = process.env.APP_URL;
      if (configuredAppUrl) {
        const appUrl = new URL(configuredAppUrl);
        if (originUrl.origin === appUrl.origin) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer && host) {
    try {
      const refererUrl = new URL(referer);
      return refererUrl.host === host;
    } catch {
      return false;
    }
  }

  // Non-browser API callers (e.g. server-side integration tests or CLI probes)
  // without Origin/Referer and without cross-site Sec-Fetch-Site are permitted.
  return true;
}
