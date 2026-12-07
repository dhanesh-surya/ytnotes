import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { rateLimit } from "@/lib/rate-limit";

describe("rateLimit", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("allows up to limit within the window and blocks beyond", () => {
    for (let i = 0; i < 5; i++) {
      expect(rateLimit("k1", { limit: 5, windowMs: 1_000 }).ok).toBe(true);
    }
    expect(rateLimit("k1", { limit: 5, windowMs: 1_000 }).ok).toBe(false);
  });

  it("resets after the window passes", () => {
    for (let i = 0; i < 5; i++) rateLimit("k2", { limit: 5, windowMs: 1_000 });
    expect(rateLimit("k2", { limit: 5, windowMs: 1_000 }).ok).toBe(false);
    vi.advanceTimersByTime(1_100);
    expect(rateLimit("k2", { limit: 5, windowMs: 1_000 }).ok).toBe(true);
  });

  it("tracks keys independently", () => {
    rateLimit("a", { limit: 1 });
    expect(rateLimit("b", { limit: 1 }).ok).toBe(true);
  });
});
