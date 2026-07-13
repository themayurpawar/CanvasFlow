import { describe, expect, it } from "vitest";
import { clamp, normalizeRect, unitToPixels } from "../utils/canvasMath";
import { hexToRgba, rgbaToHex } from "../utils/colors";

describe("canvas math utilities", () => {
  it("clamps values inside a range", () => {
    expect(clamp(12, 0, 10)).toBe(10);
    expect(clamp(-2, 0, 10)).toBe(0);
    expect(clamp(6, 0, 10)).toBe(6);
  });

  it("normalizes dragged rectangles", () => {
    expect(normalizeRect(20, 10, 5, 40)).toEqual({ x: 5, y: 10, width: 15, height: 30 });
  });

  it("converts physical units to pixels", () => {
    expect(unitToPixels(1, "in", 300)).toBe(300);
    expect(unitToPixels(2.54, "cm", 300)).toBe(300);
  });

  it("round trips colors", () => {
    expect(rgbaToHex(hexToRgba("#74bdf8"))).toBe("#74bdf8");
  });
});
