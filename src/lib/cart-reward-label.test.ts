import { describe, expect, it } from "vitest";
import { formatCartRewardBenefit, formatCartRewardOption } from "./cart-reward-label";

describe("cart reward labels", () => {
  it("explains the actual discount first for legacy and current rewards", () => {
    expect(formatCartRewardOption({ title: "Burn common x5", discountPercent: 10 })).toBe("10 % de réduction · 5 cartes communes recyclées");
    expect(formatCartRewardOption({ title: "Burn epic x10", discountPercent: 50 })).toBe("50 % de réduction · 10 cartes épiques recyclées");
  });
  it("uses the actual gift weight and preserves a specific gift label", () => {
    expect(formatCartRewardOption({ title: "Burn common x10", giftWeightGrams: 3 })).toBe("3 g offerts · 10 cartes communes recyclées");
    expect(formatCartRewardBenefit({ title: "Tirage mensuel", giftLabel: "Coffret découverte" })).toBe("Coffret découverte");
  });
  it("never promises an inferred quantity or shows a technical label", () => {
    expect(formatCartRewardOption({ title: "Burn common" })).toBe("Cadeau offert · Cartes recyclées");
  });
});
