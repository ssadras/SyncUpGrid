import { NextRequest, NextResponse } from "next/server";

/**
 * In-memory fixed-window rate limiter, keyed by caller-supplied string
 * (typically IP, optionally + route). Deliberately simple: this app is meant
 * to run as a single self-hosted instance, so there's no shared store to
 * coordinate across processes — if you scale to multiple instances behind a
 * load balancer, swap this for a shared store (e.g. Redis).
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

// Periodic cleanup so `buckets` doesn't grow unbounded over a long-running process.
const CLEANUP_INTERVAL_MS = 10 * 60 * 1000;
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, CLEANUP_INTERVAL_MS).unref?.();

export function getClientIp(req: NextRequest): string {
  // Behind a reverse proxy, x-forwarded-for carries the real client IP.
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp;
  return "unknown";
}

interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.count >= limit) {
    return { allowed: false, retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Convenience wrapper for route handlers: returns a 429 response, or null if the request may proceed. */
export function rateLimitOrResponse(
  req: NextRequest,
  routeKey: string,
  limit: number,
  windowMs: number
): NextResponse | null {
  const key = `${routeKey}:${getClientIp(req)}`;
  const { allowed, retryAfterSeconds } = checkRateLimit(key, limit, windowMs);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests — please slow down and try again shortly." },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
    );
  }
  return null;
}
