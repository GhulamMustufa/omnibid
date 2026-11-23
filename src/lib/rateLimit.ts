export interface RateLimitOptions {
  key: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds?: number;
}

interface BucketEntry {
  tokens: number;
  lastRefill: number;
}

class TokenBucketRateLimiter {
  private buckets = new Map<string, BucketEntry>();
  private lastCleanup = Date.now();
  private readonly cleanupIntervalMs = 60000;

  private cleanup(now: number, windowMs: number) {
    if (now - this.lastCleanup < this.cleanupIntervalMs) return;
    this.lastCleanup = now;

    for (const [key, bucket] of this.buckets.entries()) {
      if (now - bucket.lastRefill > windowMs * 2) {
        this.buckets.delete(key);
      }
    }
  }

  check(options: RateLimitOptions): RateLimitResult {
    const { key, limit, windowMs } = options;
    const now = Date.now();
    this.cleanup(now, windowMs);

    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = {
        tokens: limit,
        lastRefill: now,
      };
      this.buckets.set(key, bucket);
    }

    // Refill tokens based on elapsed time
    const elapsed = now - bucket.lastRefill;
    if (elapsed > 0) {
      const refillAmount = (elapsed / windowMs) * limit;
      bucket.tokens = Math.min(limit, bucket.tokens + refillAmount);
      bucket.lastRefill = now;
    }

    const resetAt = Math.ceil(now + windowMs);

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      return {
        success: true,
        limit,
        remaining: Math.floor(bucket.tokens),
        resetAt,
      };
    }

    const timeUntilNextToken = ((1 - bucket.tokens) / limit) * windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil(timeUntilNextToken / 1000));

    return {
      success: false,
      limit,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
    };
  }

  reset(key?: string) {
    if (key) {
      this.buckets.delete(key);
    } else {
      this.buckets.clear();
    }
  }
}

// Global singleton instance for in-memory tracking across requests
const globalLimiter = new TokenBucketRateLimiter();

export function checkRateLimit(options: RateLimitOptions): RateLimitResult {
  return globalLimiter.check(options);
}

export function resetRateLimit(key?: string) {
  globalLimiter.reset(key);
}
