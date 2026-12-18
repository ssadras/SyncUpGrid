import { NextRequest, NextResponse } from "next/server";

/**
 * In-memory fixed-window rate limiter, keyed by caller-supplied string
 * (typically IP, optionally + route). Deliberately simple: this app is meant
 * to run as a single self-hosted instance, so there's no shared store to
 * coordinate across processes — if you scale to multiple instances behind a
 * load balancer, swap this for a shared store (e.g. Redis).
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

// Hard cap on tracked keys, so a flood of distinct keys (e.g. random usernames)
// can't exhaust memory between cleanup passes.
const MAX_BUCKETS = 10_000;

function sweepExpired(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

// Periodic cleanup so `buckets` doesn't grow unbounded over a long-running process.
const CLEANUP_INTERVAL_MS = 10 * 60 * 1000;
setInterval(() => sweepExpired(Date.now()), CLEANUP_INTERVAL_MS).unref?.();

/** How many reverse proxies we run in front of the app (TRUSTED_PROXY_COUNT, default 0). */
function trustedProxyCount(): number {
  const raw = process.env.TRUSTED_PROXY_COUNT;
  if (!raw || !/^\d+$/.test(raw.trim())) return 0;
  return Number.parseInt(raw.trim(), 10);
}

/**
 * Best-effort client IP. Every proxy hop *appends* the address of the peer it
 * received the request from, so with N trusted proxies the real client is the
 * Nth entry from the right; anything left of it is client-forged.
 *
 * With no proxy (TRUSTED_PROXY_COUNT=0), Next.js fills x-forwarded-for with
 * the socket address only when the client didn't send one, so the right-most
 * entry is the real address for honest clients but forgeable by a malicious
 * one. That's why IP is only ever a coarse anti-spam key here: anything that
 * guards a secret (login, poll passwords) is *also* limited per account/poll,
 * which no header can dodge.
 */
export function getClientIp(req: NextRequest): string {
  const proxies = trustedProxyCount();
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const entries = forwarded.split(",").map((entry) => entry.trim());
    const ip = entries[entries.length - Math.max(proxies, 1)];
    if (ip) return ip;
  }
  if (proxies > 0) {
    const realIp = req.headers.get("x-real-ip");
    if (realIp) return realIp;
  }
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
    if (!bucket && buckets.size >= MAX_BUCKETS) {
      sweepExpired(now);
      // Still full of live buckets: fail closed rather than grow without bound.
      if (buckets.size >= MAX_BUCKETS) return { allowed: false, retryAfterSeconds: Math.ceil(windowMs / 1000) };
    }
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
  return tooManyRequestsResponse(checkRateLimit(`${routeKey}:${getClientIp(req)}`, limit, windowMs));
}

/** Turns a failed rate-limit check into a 429 response (null if the request may proceed). */
export function tooManyRequestsResponse({ allowed, retryAfterSeconds }: RateLimitResult): NextResponse | null {
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests — please slow down and try again shortly." },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
    );
  }
  return null;
}
