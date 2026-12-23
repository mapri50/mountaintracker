import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { computeHistory, computeStats } from "@/lib/stats";

const ascent = (date: string, values = {}) => ({
  date: new Date(date),
  distance: 10,
  elevationGain: 1000,
  duration: 120,
  partners: [] as string[],
  ...values,
});

describe("computeStats", () => {
  it("adds up totals and ignores missing or negative values", () => {
    const stats = computeStats([
      ascent("2026-05-01"),
      ascent("2026-05-02", { distance: null, duration: -300 }),
    ]);
    expect(stats.totalDistance).toBe(10);
    expect(stats.totalElevationGain).toBe(2000);
    expect(stats.totalDuration).toBe(120);
  });

  it("counts streaks in Monday to Sunday weeks, also across a year change", () => {
    // Sunday, then the Monday right after it
    const ascents = [
      ascent("2025-12-28"),
      ascent("2025-12-29"),
      ascent("2026-01-05"),
      ascent("2026-02-02"),
    ];
    const stats = computeStats(ascents, new Date("2026-02-10T12:00:00Z"));
    expect(stats.longestStreak).toBe(3);
    expect(stats.currentStreak).toBe(1);
  });

  it("ends the streak after a full week without an ascent", () => {
    const now = new Date("2026-12-23T12:00:00Z");
    expect(computeStats([ascent("2026-12-08")], now).currentStreak).toBe(0);
    expect(computeStats([ascent("2026-12-14")], now).currentStreak).toBe(1);
  });

  it("handles a user without ascents", () => {
    expect(computeStats([])).toMatchObject({
      totalAscents: 0,
      longestStreak: 0,
      lastAscentDate: null,
    });
  });
});

describe("computeHistory", () => {
  it("groups by year and month and fills years without ascents", () => {
    const { years } = computeHistory([
      ascent("2024-01-31"),
      ascent("2026-12-01"),
    ]);
    expect(years.map((entry) => entry.year)).toEqual([2026, 2025, 2024]);
    expect(years[0].monthlyElevation[11]).toBe(1000);
    expect(years[1].ascents).toBe(0);
    expect(years[2].monthlyElevation[0]).toBe(1000);
  });

  it("counts partners once per ascent, whatever the spelling", () => {
    const { partners } = computeHistory([
      ascent("2026-01-01", { partners: ["Anna", "anna "] }),
      ascent("2026-01-02", { partners: ["Anna", "Ben"] }),
    ]);
    expect(partners.map((partner) => partner.ascents)).toEqual([2, 1]);
  });

  it("handles a user without ascents", () => {
    expect(computeHistory([])).toEqual({ years: [], partners: [] });
  });
});
