import { describe, expect, it } from "vitest";
import { countRecentFailures, isRateLimited, type Attempt } from "@/lib/rate-limit";

const now = new Date("2026-11-30T12:00:00Z");
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);
const fail = (m: number): Attempt => ({ success: false, createdAt: minutesAgo(m) });
const pass = (m: number): Attempt => ({ success: true, createdAt: minutesAgo(m) });

describe("countRecentFailures", () => {
  it("counts failures inside the window", () => {
    expect(countRecentFailures([fail(1), fail(5), fail(20)], now, 15)).toBe(2);
  });

  it("resets after a success", () => {
    expect(countRecentFailures([fail(1), pass(2), fail(3), fail(4)], now, 15)).toBe(1);
  });

  it("does not depend on input order", () => {
    expect(countRecentFailures([fail(4), pass(2), fail(1)], now, 15)).toBe(1);
  });
});

describe("isRateLimited", () => {
  it("blocks login after 5 failures in 15 minutes", () => {
    expect(isRateLimited("login", [1, 2, 3, 4].map(fail), now)).toBe(false);
    expect(isRateLimited("login", [1, 2, 3, 4, 5].map(fail), now)).toBe(true);
  });

  it("unblocks once the failures leave the window", () => {
    expect(isRateLimited("login", [16, 17, 18, 19, 20].map(fail), now)).toBe(false);
  });

  it("blocks invitation codes after 10 failures", () => {
    expect(isRateLimited("invite", Array.from({ length: 9 }, (_, i) => fail(i)), now)).toBe(false);
    expect(isRateLimited("invite", Array.from({ length: 10 }, (_, i) => fail(i)), now)).toBe(true);
  });
});
