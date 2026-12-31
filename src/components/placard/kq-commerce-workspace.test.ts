import { describe, expect, it } from "vitest";
import { hasWorkPending, getKqCommerceDestination, getKqCommerceSpace, resolveKqMarketSection, tutorialKqMarketSection, type KqCommerceSpace } from "./kq-commerce-workspace";

const sections: KqCommerceSpace[] = ["home", "prospecting", "boutique", "studio", "collections", "communication"];
describe("six espaces du commerce", () => {
  it.each(sections)("conserve une destination directe et reconnaissable pour %s", space => {
    const target = getKqCommerceDestination(space);
    expect(getKqCommerceSpace(target.section, target.business ?? "site")).toBe(space);
  });
  it("conserve les destinations de chaque objet 3D et les favoris historiques", () => {
    expect(getKqCommerceSpace("overview", "site")).toBe("home");
    expect(getKqCommerceSpace("dashboard", "site")).toBe("boutique");
    expect(getKqCommerceSpace("sales", "merch")).toBe("boutique");
    expect(getKqCommerceSpace("demands", "marketing")).toBe("boutique");
    expect(getKqCommerceSpace("management", "site")).toBe("boutique");
    expect(getKqCommerceSpace("management", "brand")).toBe("studio");
    expect(getKqCommerceSpace("management", "merch")).toBe("collections");
    expect(getKqCommerceSpace("management", "marketing")).toBe("communication");
    expect(getKqCommerceSpace("partnerships", "site")).toBe("communication");
  });
  it("ne détourne pas les liens d'un lot, d'une annonce ou d'une ancienne page de gestion", () => {
    const base = { section: null, hasListing: false, hasLot: false, legacyManagement: false };
    expect(resolveKqMarketSection({ ...base, hasLot: true })).toBe("sales");
    expect(resolveKqMarketSection({ ...base, hasListing: true })).toBe("dashboard");
    expect(resolveKqMarketSection({ ...base, hasLot: true, section: "prospecting" })).toBe("prospecting");
    expect(resolveKqMarketSection({ ...base, legacyManagement: true })).toBe("management");
    expect(resolveKqMarketSection({ ...base, section: "networks" })).toBe("networks");
    expect(resolveKqMarketSection({ ...base, section: "partnerships" })).toBe("partnerships");
  });
  it("garde la navigation guidée du tutoriel et ses restrictions", () => {
    expect(tutorialKqMarketSection("prospecting", true)).toBe("overview");
    expect(tutorialKqMarketSection("networks", true)).toBe("overview");
    expect(tutorialKqMarketSection("partnerships", true)).toBe("overview");
    expect(tutorialKqMarketSection("management", true)).toBe("management");
    expect(tutorialKqMarketSection("sales", true)).toBe("sales");
    expect(tutorialKqMarketSection("networks", false)).toBe("networks");
  });
});

it("attend la fin du travail avant de proposer les paquets en ligne", () => {
  const stock = { processingReadyAt: "2026-12-31T12:15:00Z" };
  const end = Date.parse(stock.processingReadyAt);
  expect(hasWorkPending(stock)).toBe(true);
  expect(hasWorkPending(stock, end - 1)).toBe(true);
  expect(hasWorkPending(stock, end)).toBe(false);
  expect(hasWorkPending({}, end)).toBe(false);
});
