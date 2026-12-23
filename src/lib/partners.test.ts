import { describe, expect, it } from "vitest";
import { mergePartnerNames } from "@/lib/partners";

describe("mergePartnerNames", () => {
  it("renames matching partners, ignoring case and spaces", () => {
    expect(mergePartnerNames(["Anna", " max "], ["MAX", "Maxi"], "Max Muster")).toEqual([
      "Anna",
      "Max Muster",
    ]);
  });

  it("keeps one entry when several merged names were on the same ascent", () => {
    expect(mergePartnerNames(["Maxi", "Anna", "max"], ["Maxi", "max"], "Max")).toEqual([
      "Max",
      "Anna",
    ]);
  });

  it("drops a merged name that duplicates the target already listed", () => {
    expect(mergePartnerNames(["Max", "Maxi"], ["Maxi"], "Max")).toEqual(["Max"]);
  });

  it("fixes the spelling of the target itself", () => {
    expect(mergePartnerNames(["max"], ["Maxi"], "Max")).toEqual(["Max"]);
  });

  it("returns null when the ascent has none of the names", () => {
    expect(mergePartnerNames(["Anna"], ["Maxi"], "Max")).toBeNull();
    expect(mergePartnerNames(["Max"], ["Maxi"], "Max")).toBeNull();
  });
});
