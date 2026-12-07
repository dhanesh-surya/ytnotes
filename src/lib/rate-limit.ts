interface WindowRecord {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, WindowRecord>();

let sweepTimer: ReturnType<typeof setInterval> | undefined;
function ensureSweeper() {
  if (sweepTimer) return;
  sweepTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, w] of buckets) {
      if (w.resetAt <= now) buckets.delete(key);
    }
  }, 60_000);
  if (typeof sweepTimer.unref === "function") sweepTimer.unref();
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * In-memory sliding-window limiter for Phase 1 (dev + single instance).
 * Swap for Upstash Ratelimit when scaling beyond one server.
 */
export function rateLimit(
  key: string,
  opts: { limit: number; windowMs?: number } = { limit: 20, windowMs: 60_000 }
): RateLimitResult {
  ensureSweeper();
  const windowMs = opts.windowMs ?? 60_000;
  const now = Date.now();
  let w = buckets.get(key);
  if (!w || w.resetAt <= now) {
    w = { count: 1, resetAt: now + windowMs };
    buckets.set(key, w);
    return { ok: 1 <= opts.limit, remaining: Math.max(0, opts.limit - 1), resetAt: w.resetAt };
  }
  w.count += 1;
  return {
    ok: w.count <= opts.limit,
    remaining: Math.max(0, opts.limit - w.count),
    resetAt: w.resetAt,
  };
}
