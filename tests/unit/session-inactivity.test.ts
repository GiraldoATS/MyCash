import { describe, expect, it } from "vitest";
import { evaluateInactivity } from "@/lib/session-inactivity";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 10, 30);

describe("evaluateInactivity (RF-012)", () => {
  it("is ok right after activity", () => {
    expect(evaluateInactivity(String(now - 1000), now)).toBe("ok");
  });

  it("asks to refresh the cookie after a day", () => {
    expect(evaluateInactivity(String(now - 2 * DAY), now)).toBe("refresh");
  });

  it("keeps the session at exactly 30 days", () => {
    expect(evaluateInactivity(String(now - 30 * DAY), now)).toBe("refresh");
  });

  it("expires after more than 30 days", () => {
    expect(evaluateInactivity(String(now - 30 * DAY - 1), now)).toBe("expired");
  });

  it.each([undefined, "", "abc", String(now + DAY)])("treats %j as refresh", (value) => {
    expect(evaluateInactivity(value, now)).toBe("refresh");
  });
});
