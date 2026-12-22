import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { LoyaltyBadgeId } from "@/types/loyalty";
import { MarketShipping } from "./MarketShipping";

const currentBadge = { id: "decouverte" as LoyaltyBadgeId, unlocked: false };
vi.mock("@/context/CartContext", () => ({
  useCart: () => ({ loyalty: { currentBadge } }),
}));

function render(id: LoyaltyBadgeId, unlocked: boolean) {
  Object.assign(currentBadge, { id, unlocked });
  const config = { relayFeeEur: 4.9, homeFeeEur: 6.9, freeShippingThresholdEur: 89 };
  return renderToStaticMarkup(createElement(MarketShipping, { config })).replace(/<[^>]*>/g, "").replace(/\s+/g, " ");
}

describe("MarketShipping", () => {
  it("shows both full rates and the relay-only threshold before a badge unlocks", () => {
    const text = render("decouverte", false);
    expect(text).toContain("Relais 4,90 € (offert dès 89 €) Domicile 6,90 €");
    expect(text).toContain("après remises");
  });

  it.each([["decouverte", 69], ["explorateur", 45], ["connaisseur", 30]] as const)(
    "specifies both sides of the %s threshold",
    (id, minimum) => {
      const text = render(id, true);
      expect(text).toContain(`Dès ${minimum} € · Relais offert Domicile 2,50 €`);
      expect(text).toContain(`En dessous de ${minimum} €, relais 4,90 € et domicile 6,90 €`);
    },
  );

  it.each(["ambassadeur", "legende"] as const)("does not announce a minimum for %s", (id) => {
    expect(render(id, true)).toBe("Relais offert · Domicile offert");
  });
});
