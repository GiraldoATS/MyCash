import { describe, expect, it } from "vitest";
import { addDays, monthRange, todayInBogota } from "@/features/telegram/dates";
import { escapeHtml, formatCOP, formatDay } from "@/features/telegram/format";

describe("formatCOP (RF-010)", () => {
  it.each([
    [25_000, "$25.000"],
    [2_500_000, "$2.500.000"],
    [999, "$999"],
    [0, "$0"],
    [-12_000, "-$12.000"],
  ])("%d → %s", (amount, expected) => {
    expect(formatCOP(amount)).toBe(expected);
  });
});

describe("dates", () => {
  it("uses Colombia's time zone", () => {
    // 2026-12-01 03:00 UTC is still 2026-11-30 22:00 in Bogotá.
    expect(todayInBogota(new Date("2026-12-01T03:00:00Z"))).toBe("2026-11-30");
  });

  it("adds days across months and years", () => {
    expect(addDays("2026-12-01", -1)).toBe("2026-11-30");
    expect(addDays("2027-01-01", -2)).toBe("2026-12-30");
  });

  it("computes month ranges", () => {
    expect(monthRange("2026-11-15")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(monthRange("2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });

  it("formats days in Spanish", () => {
    expect(formatDay("2026-11-30", "2026-11-30")).toBe("hoy");
    expect(formatDay("2026-11-29", "2026-11-30")).toBe("ayer");
    expect(formatDay("2026-11-28", "2026-11-30")).toBe("antier");
    expect(formatDay("2026-11-02", "2026-11-30")).toBe("2 de noviembre");
    expect(formatDay("2025-12-24", "2026-11-30")).toBe("24 de diciembre de 2025");
  });
});

describe("escapeHtml", () => {
  it("escapes Telegram HTML", () => {
    expect(escapeHtml("<b>a & b</b>")).toBe("&lt;b&gt;a &amp; b&lt;/b&gt;");
  });
});
