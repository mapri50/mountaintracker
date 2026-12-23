import { describe, expect, it } from "vitest";
import { formatNumber, getTimeRange } from "@/lib/utils";

describe("getTimeRange", () => {
  const minutes = (start: string, end: string) => {
    const range = getTimeRange("2026-07-28", start, end);
    return [
      (range.end.getTime() - range.start.getTime()) / 60000,
      range.endsNextDay,
    ];
  };

  it("keeps an end after the start on the same day", () => {
    expect(minutes("07:26", "14:26")).toEqual([420, false]);
  });

  it("moves an end before the start to the next day", () => {
    expect(minutes("20:00", "05:00")).toEqual([540, true]);
  });
});

it("groups thousands", () => {
  expect(formatNumber(32177.4)).toBe("32\u202f177");
  expect(formatNumber(999)).toBe("999");
});
