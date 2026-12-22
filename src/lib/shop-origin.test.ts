import { describe, expect, it } from "vitest";
import { getShopPriceSort, parseShopOrigin, shopCardId, shopProductHref, shopResultsHref, shopSearchParams, type ShopOrigin } from "./shop-origin";

const product = "/boutique/fleurs-cbd/fleur-a";
const filters: ShopOrigin = { surface: "market", selection: "neighbors", culture: "greenhouse", entry: "fleur-a" };

describe("shop list origin", () => {
  it.each<ShopOrigin>([
    filters,
    { ...filters, farm: "ferme-b", priceSort: "prix-croissant" },
    { surface: "producer", selection: "all", farm: "ferme-b", producer: "ferme-b", entry: "fleur-a" },
    { surface: "market", selection: "all", entry: "fleur-a" },
    { surface: "market", selection: "products", filtersOpen: true, entry: "fleur-a" },
    { ...filters, priceSort: "prix-croissant", filtersOpen: true },
    { surface: "home", selection: "featured", entry: "fleur-a", resume: "a68abf60-73ea-4fed-ae93-be2b621bde39" },
    { surface: "comparison", selection: "by-price", entry: "fleur-a", resume: "a68abf60-73ea-4fed-ae93-be2b621bde39" },
    { surface: "category", selection: "products", categorySlug: "fleurs-cbd", entry: "fleur-a" },
    { surface: "producer", selection: "neighbors", producer: "ferme", filtersOpen: true, entry: "fleur-a" },
    { surface: "producer", selection: "all", producer: "ferme", priceSort: "prix-decroissant", entry: "fleur-a" },
    { surface: "region", selection: "regions", region: "Pays de la Loire", producer: "ferme", priceSort: "prix-croissant", entry: "fleur-a" },
  ])("round-trips the $surface context through two product links", origin => {
    const first = new URL(shopProductHref(product + "#avis-degustation", origin), "https://test.invalid");
    expect(first.hash).toBe("#avis-degustation");
    const afterFirst = parseShopOrigin(first.searchParams);
    expect(afterFirst).toEqual(origin);
    const second = new URL(shopProductHref("/boutique/fleurs-cbd/fleur-b", afterFirst), first);
    expect(parseShopOrigin(second.searchParams)).toEqual(origin);
    expect(shopResultsHref(origin)).toContain("#" + shopCardId(origin));
  });

  it("keeps the sort and per-entry marker in the return URL and preserves the stable card ID", () => {
    const marked: ShopOrigin = { ...filters, priceSort: "prix-decroissant", resume: "a68abf60-73ea-4fed-ae93-be2b621bde39" };
    expect(shopResultsHref(marked)).toContain("resume=" + marked.resume);
    expect(shopResultsHref(marked)).toContain("selection=neighbors&culture=greenhouse&tri=prix-decroissant");
    expect(shopCardId(marked)).toEqual(shopCardId(filters));
    expect(shopProductHref(product, null)).toBe(product);
  });

  it("uses the default Market order without a recognized price sort", () => {
    expect(getShopPriceSort(null)).toBeUndefined();
    expect(getShopPriceSort("inconnu")).toBeUndefined();
  });

  it("returns to the home selection from a new tab without an entry snapshot", () => {
    const origin = parseShopOrigin(new URLSearchParams("depuis=accueil&entree=fleur-a"));
    expect(origin).toEqual({ surface: "home", selection: "featured", entry: "fleur-a" });
    expect(shopResultsHref(origin!)).toBe("/#shop-card-home-fleur-a");
  });

  it("returns to the price comparison row from a shared product page without a snapshot", () => {
    const origin = parseShopOrigin(new URLSearchParams("depuis=comparatif&entree=fleur-a"));
    expect(origin).toEqual({ surface: "comparison", selection: "by-price", entry: "fleur-a" });
    expect(shopResultsHref(origin!)).toBe("/cbd-pas-cher#shop-card-comparison-fleur-a");
  });

  it("keeps old Market product links on the house selection", () => {
    const legacy = parseShopOrigin(new URLSearchParams("depuis=marche&entree=fleur-a"));
    const global = parseShopOrigin(new URLSearchParams("depuis=marche&entree=fleur-a&selection=all&filtres=ouverts"));
    expect(legacy).toEqual({ surface: "market", selection: "products", entry: "fleur-a" });
    expect(shopResultsHref(legacy!)).toBe("/boutique?selection=products#shop-card-market-fleur-a");
    expect(shopResultsHref(global!)).toBe("/boutique?selection=all&filtres=ouverts#shop-card-market-fleur-a");
  });

  it.each([
    "depuis=marche&entree=a&selection=wrong",
    "depuis=marche&entree=a&ferme=../autre",
    "depuis=marche&entree=a&ferme=a&ferme=b",
    "depuis=accueil&entree=a&ferme=ferme-b",
    "depuis=marche&entree=first&entree=second",
    "depuis=producteur&entree=a",
    "depuis=region&entree=a&selection=regions&region=absente",
    "depuis=categorie&entree=a&rayon=autre",
    "depuis=marche&entree=../ailleurs",
    "depuis=marche&entree=a&culture=hydro",
    "depuis=marche&entree=a&selection=featured",
    "depuis=marche&entree=a&filtres=autre",
    "depuis=marche&entree=a&filtres=ouverts&filtres=ouverts",
    "depuis=marche&entree=a&tri=autre",
    "depuis=marche&entree=a&tri=prix-croissant&tri=prix-decroissant",
    "depuis=categorie&entree=a&rayon=fleurs-cbd&tri=prix-croissant",
    "depuis=categorie&entree=a&rayon=fleurs-cbd&filtres=ouverts",
    "depuis=accueil&entree=a&selection=all",
    "depuis=accueil&entree=a&culture=greenhouse",
    "depuis=accueil&entree=a&categorie=fleurs",
    "depuis=accueil&entree=a&producteur=ferme",
    "depuis=accueil&entree=a&filtres=ouverts",
    "depuis=accueil&entree=a&tri=prix-decroissant",
    "depuis=marche&entree=a&selection=by-price",
    "depuis=comparatif&entree=a&selection=all",
    "depuis=comparatif&entree=a&culture=greenhouse",
    "depuis=comparatif&entree=a&categorie=fleurs",
    "depuis=comparatif&entree=a&rayon=fleurs-cbd",
    "depuis=comparatif&entree=a&producteur=ferme",
    "depuis=comparatif&entree=a&filtres=ouverts",
    "depuis=comparatif&entree=a&tri=prix-croissant",
    "depuis=comparatif&entree=a&region=Bretagne",
  ])("falls back for an invalid origin", query => {
    expect(parseShopOrigin(new URLSearchParams(query))).toBeNull();
  });

  it("preserves multiple values from Next page props so they can be rejected", () => {
    expect(parseShopOrigin(shopSearchParams({ depuis: "marche", entree: ["a", "b"] }))).toBeNull();
    expect(parseShopOrigin(shopSearchParams({}))).toBeNull();
  });
});
