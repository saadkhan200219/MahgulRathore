import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

/**
 * Small in-memory fixed-window rate limiter for abuse-prone endpoints (login, register, contact,
 * newsletter, checkout pricing). State lives in this Node process, so with several PM2 instances
 * each one counts separately — still enough to stop brute-force and spam from a single source.
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

let lastSweep = Date.now();
function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
}

/** Counts one hit against `key`. Returns true while the caller is within `limit` per `windowMs`. */
export function hit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  sweep(now);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

/** Current count for `key` within its window, without adding a hit. */
export function count(key: string): number {
  const bucket = buckets.get(key);
  return bucket && bucket.resetAt > Date.now() ? bucket.count : 0;
}

/** Clears a key, e.g. a login's failure counter after a successful login. */
export function reset(key: string) {
  buckets.delete(key);
}

/**
 * The caller's IP as seen by nginx. Prefers X-Real-IP (set by nginx from the socket address, so a
 * client can't forge it), then the LAST X-Forwarded-For entry (the one nginx appended). Returns
 * null when neither is present, so we never lump every visitor into one shared bucket.
 */
export function clientIp(req: NextRequest): string | null {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return null;
}

/** Per-IP limit; skipped (allowed) when the IP is unknown. */
export function hitIp(req: NextRequest, scope: string, limit: number, windowMs: number): boolean {
  const ip = clientIp(req);
  return ip ? hit(`${scope}:ip:${ip}`, limit, windowMs) : true;
}

export function tooManyRequests() {
  return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
}
