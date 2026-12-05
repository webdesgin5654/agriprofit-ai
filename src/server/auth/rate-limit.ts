interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_ACCOUNT = 5;
const MAX_ATTEMPTS_PER_IP = 20;

const accountAttempts = new Map<string, RateLimitBucket>();
const ipAttempts = new Map<string, RateLimitBucket>();

function pruneExpired(
  store: Map<string, RateLimitBucket>,
  now: number,
): void {
  if (store.size < 500) return;
  for (const [key, bucket] of store.entries()) {
    if (bucket.resetAt <= now) {
      store.delete(key);
    }
  }
}

function getActiveBucket(
  store: Map<string, RateLimitBucket>,
  key: string,
  now: number,
): RateLimitBucket | null {
  const bucket = store.get(key);
  if (!bucket) return null;
  if (bucket.resetAt <= now) {
    store.delete(key);
    return null;
  }
  return bucket;
}

function incrementBucket(
  store: Map<string, RateLimitBucket>,
  key: string,
  now: number,
): void {
  pruneExpired(store, now);
  const existing = getActiveBucket(store, key, now);
  if (existing) {
    existing.count += 1;
    return;
  }
  store.set(key, { count: 1, resetAt: now + WINDOW_MS });
}

export interface RateLimitStatus {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkLoginRateLimit(
  ip: string,
  email: string,
  now: number = Date.now(),
): RateLimitStatus {
  const normalizedIp = ip.trim() || "unknown";
  const accountKey = `${normalizedIp}:${email.trim().toLowerCase()}`;

  const ipBucket = getActiveBucket(ipAttempts, normalizedIp, now);
  if (ipBucket && ipBucket.count >= MAX_ATTEMPTS_PER_IP) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((ipBucket.resetAt - now) / 1000),
      ),
    };
  }

  const accountBucket = getActiveBucket(accountAttempts, accountKey, now);
  if (accountBucket && accountBucket.count >= MAX_ATTEMPTS_PER_ACCOUNT) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((accountBucket.resetAt - now) / 1000),
      ),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLoginAttempt(
  ip: string,
  email: string,
  now: number = Date.now(),
): void {
  const normalizedIp = ip.trim() || "unknown";
  const accountKey = `${normalizedIp}:${email.trim().toLowerCase()}`;
  incrementBucket(ipAttempts, normalizedIp, now);
  incrementBucket(accountAttempts, accountKey, now);
}

export function clearFailedLoginAttempts(ip: string, email: string): void {
  const normalizedIp = ip.trim() || "unknown";
  const accountKey = `${normalizedIp}:${email.trim().toLowerCase()}`;
  accountAttempts.delete(accountKey);
}

export function resetLoginRateLimiter(): void {
  accountAttempts.clear();
  ipAttempts.clear();
}
