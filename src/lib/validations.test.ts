import { describe, expect, it } from "vitest";
import { tourSchema } from "@/lib/validations";

const tour = { name: "Rax", conditions: ["SOMMER"], activity: "BERGTOUR" };

describe("tourSchema", () => {
  it("turns emptied fields into null, so they are cleared", () => {
    const result = tourSchema.parse({
      ...tour,
      description: " ",
      plannedDate: "",
      imageUrl: "",
      sourceUrl: "",
      elevation: NaN,
      distance: null,
    });
    expect(result).toMatchObject({
      description: null,
      plannedDate: null,
      imageUrl: null,
      sourceUrl: null,
      elevation: null,
      distance: null,
    });
  });

  it("leaves fields alone that a partial update does not mention", () => {
    expect(tourSchema.partial().parse({ irrelevant: true })).toEqual({
      irrelevant: true,
    });
  });

  it("only accepts web links and uploaded images", () => {
    const parse = (values: object) =>
      tourSchema.safeParse({ ...tour, ...values }).success;
    expect(parse({ sourceUrl: "javascript:alert(1)" })).toBe(false);
    expect(parse({ imageUrl: "javascript:alert(1)" })).toBe(false);
    expect(parse({ imageUrl: "/uploads/tours/a.jpg" })).toBe(true);
    expect(parse({ sourceUrl: "https://example.com" })).toBe(true);
  });
});
