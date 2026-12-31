import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Product } from "@/data/products";
vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()) }));
import { ProductJsonLd, ProductLinksJsonLd, WebPageJsonLd } from "./JsonLd";

const product: Product = { id: "test", name: "Fleur", category: "fleurs", price: 3, image: "/flower.jpg", description: "Fleur test" };
async function data(overrides: Partial<Product>) {
  const element = await ProductJsonLd({ product: { ...product, ...overrides } });
  return element.props.data;
}

describe("product structured data availability", () => {
  beforeEach(() => vi.clearAllMocks());
  it("does not invent a base offer when all configured variants are disabled", async () => {
    expect((await data({ variantOptions: [{ id: "disabled", label: "5 g", price: 10, enabled: false }] })).offers).toEqual([]);
  });
  it("uses the same stock precedence as the purchase selector", async () => {
    const result = await data({ variantOptions: [{ id: "available", label: "5 g", price: 10, stockQuantity: 3, inStock: false }, { id: "empty", label: "10 g", price: 15, stockQuantity: 0, inStock: true }] });
    expect(result.offers.map((offer: { availability: string }) => offer.availability)).toEqual(["https://schema.org/InStock", "https://schema.org/OutOfStock"]);
  });
  it("does not call unknown tracked inventory available", async () => {
    expect((await data({ trackStock: true })).offers.availability).toBe("https://schema.org/OutOfStock");
  });
  it("does not turn a restocking notice into an offer or hide a purchasable format", async () => {
    const off = { id: "empty", label: "5 g", price: 10, stockQuantity: 0 };
    const on = { id: "available", label: "10 g", price: 15, stockQuantity: 2 };
    expect((await data({ stockNotice: "restocking", variantOptions: [off] })).offers[0].availability).toBe("https://schema.org/OutOfStock");
    expect((await data({ stockNotice: "restocking", variantOptions: [off, on] })).offers).toEqual([
      expect.objectContaining({ availability: "https://schema.org/OutOfStock" }),
      expect.objectContaining({ availability: "https://schema.org/InStock" }),
    ]);
  });
  it("never emits an invalid numeric price", async () => {
    expect((await data({ price: NaN })).offers).toBeUndefined();
    expect((await data({ variantOptions: [{ id: "bad", label: "1 g", price: Infinity }] })).offers).toEqual([]);
  });
  it("does not attribute an unresolved partner product to the shop", async () => {
    const result = await data({ producerId: "unknown-partner" });
    expect(result.brand).toBeUndefined();
    expect(result.manufacturer).toBeUndefined();
    expect(result.offers.seller["@id"]).toContain("#organization");
  });
  it("publishes only a usable analysis link", async () => {
    expect((await data({ analysisPdf: "/analyses/lot.pdf" })).subjectOf.url).toMatch(/\/analyses\/lot\.pdf$/);
    expect((await data({ analysisPdf: "//other.example/lot.pdf" })).subjectOf).toBeUndefined();
    expect((await data({ analysisPdf: "javascript:alert(1)" })).subjectOf).toBeUndefined();
  });
});

describe("landing page product links", () => {
  it("uses links only for the shared guides, even when the featured product has a valid offer", async () => {
    const featured = { ...product, description: "", price: 1 };
    const guide = (await ProductLinksJsonLd({ products: [featured, { ...product, id: "another" }] })).props.data;
    expect(guide).toMatchObject({
      "@context": "https://schema.org",
      "@type": "ItemList",
      numberOfItems: 2,
    });
    expect(guide.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, url: expect.stringMatching(/[/]boutique[/]fleurs-cbd[/]test$/) },
      { "@type": "ListItem", position: 2, url: expect.stringMatching(/[/]boutique[/]fleurs-cbd[/]another$/) },
    ]);
    const detail = await data(featured);
    expect(detail["@type"]).toBe("Product");
    expect(detail.offers).toMatchObject({ price: 1, priceCurrency: "EUR", availability: "https://schema.org/InStock" });
  });


  it("keeps collection product URLs without advertising separate Product entities", async () => {
    const page = await WebPageJsonLd({
      name: "CBD pas cher",
      description: "Comparatif",
      url: "https://www.leschanvriersbretons.com/cbd-pas-cher",
      about: ["Prix du CBD"],
      products: [product, { ...product, id: "second" }],
    });
    const schema = page.props.data;
    expect(schema["@type"]).toBe("CollectionPage");
    expect(schema.mainEntity.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, url: expect.stringMatching(/[/]boutique[/]fleurs-cbd[/]test$/) },
      { "@type": "ListItem", position: 2, url: expect.stringMatching(/[/]boutique[/]fleurs-cbd[/]second$/) },
    ]);
    expect(schema.about).toEqual([{ "@type": "Thing", name: "Prix du CBD" }]);
  });

  it("leaves a regular information page unchanged without a products prop", async () => {
    const page = await WebPageJsonLd({ name: "Guide", description: "Guide", url: "https://example.test/guide", about: [] });
    expect(page.props.data["@type"]).toBe("WebPage");
    expect(page.props.data).not.toHaveProperty("mainEntity");
  });

  it("includes the real score only when supplied to the product detail schema", async () => {
    const rated = await ProductJsonLd({ product, aggregateRating: { ratingValue: 75.8, ratingCount: 1, bestRating: 100 } });
    expect(rated.props.data.aggregateRating).toMatchObject({ ratingValue: 75.8, ratingCount: 1, bestRating: 100 });
    expect((await data({})).aggregateRating).toBeUndefined();
    expect(await data({})).not.toHaveProperty("review");
  });
});

describe("public shipping structured data", () => {
  it("uses checkout pricing and distinguishes the conditional relay range from home", async () => {
    vi.stubEnv("SHIPPING_RELAY_FEE_EUR", "4.90");
    vi.stubEnv("SHIPPING_HOME_FEE_EUR", "6.90");
    vi.stubEnv("SHIPPING_FREE_THRESHOLD_EUR", "89");
    try {
      const offer = (await data({})).offers;
      expect(offer.shippingDetails).toEqual([
        expect.objectContaining({ name: "Point relais", shippingRate: { "@type": "MonetaryAmount", currency: "EUR", minValue: 0, maxValue: 4.9 }, description: expect.stringContaining("89 EUR de panier après remises") }),
        expect.objectContaining({ name: "Livraison à domicile", shippingRate: { "@type": "MonetaryAmount", currency: "EUR", value: 6.9 } }),
      ]);
      for (const detail of offer.shippingDetails) {
        expect(detail.shippingDestination).toMatchObject({ addressCountry: "FR", name: "France métropolitaine" });
        expect(detail).not.toHaveProperty("deliveryTime");
      }
      expect((await data({ variantOptions: [{ id: "v", label: "5 g", price: 10 }] })).offers[0].shippingDetails).toEqual(offer.shippingDetails);
    } finally { vi.unstubAllEnvs(); }
  });
});
