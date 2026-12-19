import { describe, expect, it } from "vitest";
import { normalizeKqShopLabel } from "./kq-shop-label";

describe("shop label artwork data", () => {
  it("preserves absent labels and distinguishes automatic lines from explicit blank lines", () => {
    expect(normalizeKqShopLabel(null)).toBeNull();
    expect(normalizeKqShopLabel({ seals: [] })).toBeNull();
    expect(normalizeKqShopLabel({ name: "", noBrand: true, variety: "", weight: null, seals: [] }))
      .toMatchObject({ name: "", noBrand: true, variety: "", weight: null, seals: [] });
  });

  it("keeps texts plain, bounded by code points, and in NFC", () => {
    const label = normalizeKqShopLabel({ name: "\u202E <E\u0301>\u0000 test", variety: "🌊".repeat(25), weight: "W".repeat(40) });
    expect(label).toMatchObject({ name: "É test", variety: "🌊".repeat(24), weight: "W".repeat(18) });
  });

  it("keeps the legacy emblem without manufacturing one on explicit blank designs", () => {
    expect(normalizeKqShopLabel({ name: "Ancien", mark: 11 })?.seals).toEqual([{ mark: 11, x: 63, y: 103, r: 0, size: 32 }]);
    expect(normalizeKqShopLabel({ name: "Ancien", mark: 11, seals: [] })?.seals).toEqual([]);
  });

  it("removes uncontrolled fields and bounds geometry, palette and font choices", () => {
    const seal = { mark: 9, x: 300, y: 0, r: 900, size: 18 };
    const label = normalizeKqShopLabel({ name: "Le port", tone: 55, scene: 5, cut: -1, font: 1, lineFonts: [0, "1"],
      seals: [seal, seal, seal, seal], price: 99, css: "ignored" });
    expect(label).toEqual({ name: "Le port", noBrand: false, variety: null, weight: null, lineFonts: [0, 2],
      tone: 0, mark: 9, scene: 5, cut: 0, font: 1, seals: Array(3).fill({ mark: 9, x: 259, y: 42, r: 0, size: 22 }) });
  });
});
