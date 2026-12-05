interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_ACCOUNT = 5;
const MAX_ATTEMPTS_PER_IP = 20;
const MAX_REGISTRATIONS_PER_IP = 20;

// Note: Buckets are stored in-process memory. In single-instance Node deployments
// this enforces rate limits directly; multi-instance horizontal scaling should
// swap these stores for a shared backing store (e.g. Redis).
const accountAttempts = new Map<string, RateLimitBucket>();
const ipAttempts = new Map<string, RateLimitBucket>();
const registerAttempts = new Map<string, RateLimitBucket>();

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
  const normalizedEmail = email.trim().toLowerCase();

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

  if (normalizedEmail) {
    const accountBucket = getActiveBucket(accountAttempts, normalizedEmail, now);
    if (accountBucket && accountBucket.count >= MAX_ATTEMPTS_PER_ACCOUNT) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((accountBucket.resetAt - now) / 1000),
        ),
      };
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLoginAttempt(
  ip: string,
  email: string,
  now: number = Date.now(),
): void {
  const normalizedIp = ip.trim() || "unknown";
  const normalizedEmail = email.trim().toLowerCase();
  incrementBucket(ipAttempts, normalizedIp, now);
  if (normalizedEmail) {
    incrementBucket(accountAttempts, normalizedEmail, now);
  }
}

export function clearFailedLoginAttempts(ip: string, email: string): void {
  void ip;
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail) {
    accountAttempts.delete(normalizedEmail);
  }
}

export function checkRegisterRateLimit(
  ip: string,
  now: number = Date.now(),
): RateLimitStatus {
  const normalizedIp = ip.trim() || "unknown";
  const existing = getActiveBucket(registerAttempts, normalizedIp, now);
  if (existing && existing.count >= MAX_REGISTRATIONS_PER_IP) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      ),
    };
  }
  incrementBucket(registerAttempts, normalizedIp, now);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetLoginRateLimiter(): void {
  accountAttempts.clear();
  ipAttempts.clear();
  registerAttempts.clear();
}

const genericRateLimitBuckets = new Map<string, RateLimitBucket>();

export function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number,
  now: number = Date.now(),
): RateLimitStatus {
  pruneExpired(genericRateLimitBuckets, now);
  const existing = getActiveBucket(genericRateLimitBuckets, key, now);
  if (existing) {
    if (existing.count >= maxAttempts) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((existing.resetAt - now) / 1000),
        ),
      };
    }
    existing.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  genericRateLimitBuckets.set(key, {
    count: 1,
    resetAt: now + windowMs,
  });
  return { allowed: true, retryAfterSeconds: 0 };
}
