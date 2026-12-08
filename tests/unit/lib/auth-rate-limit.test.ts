import { describe, it, expect, afterEach, vi } from "vitest";
import {
  checkRateLimit,
  recordFailedAttempt,
  clearFailedAttempts,
  _resetStore,
} from "@/lib/auth-rate-limit";

afterEach(() => {
  _resetStore();
  vi.restoreAllMocks();
});

describe("auth rate limiter", () => {
  it("allows attempts below the threshold", () => {
    for (let i = 0; i < 4; i++) {
      recordFailedAttempt("Admin@x.com", "1.2.3.4");
    }
    expect(checkRateLimit("admin@x.com", "1.2.3.4").allowed).toBe(true);
  });

  it("blocks after the 5-failure threshold and reports retry-after", () => {
    expect(checkRateLimit("admin@x.com", "1.2.3.4").allowed).toBe(true);
    for (let i = 0; i < 5; i++) {
      recordFailedAttempt("admin@x.com", "1.2.3.4");
    }
    const result = checkRateLimit("admin@x.com", "1.2.3.4");
    expect(result.allowed).toBe(false);
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("keys by email+IP so a different IP is not blocked", () => {
    for (let i = 0; i < 5; i++) {
      recordFailedAttempt("admin@x.com", "1.2.3.4");
    }
    expect(checkRateLimit("admin@x.com", "1.2.3.4").allowed).toBe(false);
    expect(checkRateLimit("admin@x.com", "9.9.9.9").allowed).toBe(true);
    expect(checkRateLimit("other@x.com", "1.2.3.4").allowed).toBe(true);
  });

  it("normalizes email case and whitespace", () => {
    recordFailedAttempt("  Admin@X.com  ", "1.2.3.4");
    recordFailedAttempt("admin@x.com", "1.2.3.4");
    recordFailedAttempt("ADMIN@x.com", "1.2.3.4");
    recordFailedAttempt("admin@x.com", "1.2.3.4");
    recordFailedAttempt("admin@x.com", "1.2.3.4");
    expect(checkRateLimit("admin@x.com", "1.2.3.4").allowed).toBe(false);
  });

  it("clears all attempts on a successful login", () => {
    for (let i = 0; i < 5; i++) {
      recordFailedAttempt("admin@x.com", "1.2.3.4");
    }
    expect(checkRateLimit("admin@x.com", "1.2.3.4").allowed).toBe(false);
    clearFailedAttempts("admin@x.com", "1.2.3.4");
    expect(checkRateLimit("admin@x.com", "1.2.3.4").allowed).toBe(true);
  });

  it("expires the block window after BLOCK_DURATION_MS", () => {
    vi.useFakeTimers();
    for (let i = 0; i < 5; i++) {
      recordFailedAttempt("admin@x.com", "1.2.3.4");
    }
    expect(checkRateLimit("admin@x.com", "1.2.3.4").allowed).toBe(false);
    // Advance past the 15-minute block + window.
    vi.advanceTimersByTime(16 * 60 * 1000);
    expect(checkRateLimit("admin@x.com", "1.2.3.4").allowed).toBe(true);
    vi.useRealTimers();
  });
});
