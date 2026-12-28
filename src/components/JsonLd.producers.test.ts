import { describe, expect, it, vi } from "vitest";
import type { Product } from "@/data/products";
import { OWN_PRODUCER_ID } from "@/lib/own-producer";
import { getSiteUrl } from "@/lib/site-url";
import { CollectionPageJsonLd, OrganizationJsonLd, ProductJsonLd, WebPageJsonLd, WebSiteJsonLd } from "./JsonLd";

vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-nonce": "test-nonce" }) }));
const base = getSiteUrl();
const seller = { "@id": base + "/#organization" };
const product: Product = { id: "fleur", name: "Fleur", category: "fleurs", image: "/f.jpg", description: "Test", price: 2.5, producerId: "producer-1" };
const producer = { id: "producer-1", name: "Ty Kanna", department: "Morbihan", region: "Bretagne", location: "Morbihan, Bretagne" };
const house = { ...producer, id: OWN_PRODUCER_ID, name: "Les Chanvriers Bretons", department: "Ille-et-Vilaine", location: "Ille-et-Vilaine, Bretagne" };
const card = { product, producer };
const page = { url: base, name: "Marché", description: "Récoltes" };

describe("Rôles, vente et localisation", () => {
  it("sépare le siège et l'exploitation, même en vente maison", async () => {
    const store = (await OrganizationJsonLd()).props.data;
    expect(store).toMatchObject({ ...seller, "@type": "OnlineStore", legalName: "Les Champs Bretons", address: { addressLocality: "Paris" } });
    for (const key of ["priceRange", "currenciesAccepted", "founder"]) expect(store).not.toHaveProperty(key);
    const site = (await WebSiteJsonLd()).props.data;
    expect(site.publisher).toEqual(seller);
    expect(site).not.toHaveProperty("potentialAction");
    const data = (await ProductJsonLd({ product: { ...product, producerId: OWN_PRODUCER_ID }, producer: house })).props.data;
    expect(data.manufacturer).toMatchObject({ "@id": base + "/#producer-" + OWN_PRODUCER_ID, location: { name: "Ille-et-Vilaine" } });
    expect(data.offers.seller).toEqual(seller);
    expect(data.brand.name).toBe(house.name);
  });
  it("distingue la mention de la maison sur la carte de la récolte confirmée", async () => {
    const legacy = { product: { ...product, producerId: undefined }, producer: house };
    const data = (await ProductJsonLd(legacy)).props.data;
    expect(data.manufacturer).toBeUndefined();
    expect(data.brand).toBeUndefined();
    expect(data.offers.seller).toEqual(seller);
    const category = await CollectionPageJsonLd({ ...page, producerCards: [legacy] });
    expect(category.props.data.mentions).toMatchObject([{ name: house.name }]);
  });
  it("limite la localisation des Cévennes à la région commune des deux indications", async () => {
    const id = "producer-1773873534114-8538";
    const detail = await ProductJsonLd({
      product: { ...product, producerId: id },
      producer: { id, name: "Ferme", department: "Lozere", region: "Occitanie", location: "Lozere, Occitanie" },
    });
    expect(detail.props.data.manufacturer.location).toMatchObject({
      name: "Occitanie", containedInPlace: { "@type": "Country", name: "France" },
    });
  });
  it("écarte le rapport de Sour RNA non confirmé sans masquer un remplacement", async () => {
    const source = "https://eyowwwpdmfrulhkpvlnf.supabase.co/storage/v1/object/public/product-analyses/e3a728b0-c5c3-48a5-969c-7b8b3d07c40f.pdf";
    const item = { ...product, id: "product-1773870065552" };
    const before = await ProductJsonLd({ product: { ...item, analysisPdf: source + "?view=1" } });
    const after = await ProductJsonLd({ product: { ...item, analysisPdf: "/lot-suivant.pdf" } });
    expect(before.props.data.subjectOf).toBeUndefined();
    expect(after.props.data.subjectOf.url).toBe(base + "/lot-suivant.pdf");
  });
  it.each([["Morbihan","Bretagne"],["Lozère","Occitanie"],["Loire-Atlantique","Pays de la Loire"],["Mayenne","Pays de la Loire"]])("situe la ferme en %s sans déduire le lieu de culture", async (department, region) => {
    const data = (await ProductJsonLd({ product, producer: { ...producer, department, region, location: department + ", " + region } })).props.data;
    expect(data.manufacturer).toMatchObject({ "@id": base + "/#producer-producer-1", location: { name: department, containedInPlace: { name: region, containedInPlace: { "@type": "Country", name: "France" } } } });
    expect(data.offers.seller).toEqual(seller);
    expect(data.brand).toBeUndefined();
    expect(data).not.toHaveProperty("countryOfOrigin");
  });
  it("évite les identités inventées, ambiguës ou non agricoles", async () => {
    for (const input of [
      { product }, { product: { ...product, producerId: undefined } },
      { product, producer: house }, { product, producer: { name: "Anonyme" } },
      { product: { ...product, producerId: undefined }, producer: { ...house, department: "", location: "Bretagne" } },
      { product: { ...product, isPack: true }, producer },
      { product: { ...product, category: "accessoires" as const }, producer },
      { product: { ...product, id: "printful-p-5" }, producer },
    ]) {
      const data = (await ProductJsonLd(input)).props.data;
      expect(data.manufacturer).toBeUndefined();
      expect(data.brand).toBeUndefined();
      expect(data.offers.seller).toEqual(seller);
    }
  });
  it("omet les lieux masqués, inconnus ou incohérents", async () => {
    for (const delta of [{ location: "Bretagne" }, { location: "Jura, Bretagne", department: "Jura" }, { location: "", region: "" }]) {
      const data = (await ProductJsonLd({ product, producer: { ...producer, ...delta } })).props.data;
      expect(data.manufacturer.location).toBeUndefined();
    }
  });
  it("conserve le même vendeur et les deux états des variantes", async () => {
    const data = (await ProductJsonLd({ producer, product: { ...product, variantOptions: [1, 0].map((n, i) => ({
      id: String(i), label: (i+1) + " g", price: (i+1)*3, stockQuantity: n,
    })) } })).props.data;
    expect(data.offers).toMatchObject(["InStock","OutOfStock"].map((state,i) => ({
      priceCurrency: "EUR", price: 3*(i+1), seller, availability: "https://schema.org/" + state,
    })));
  });
  it("limite les mentions aux cartes passées, sans doubler une ferme", async () => {
    const a = (await WebPageJsonLd({ ...page, about: [], producerCards: [card, card] })).props.data;
    const b = (await ProductJsonLd(card)).props.data;
    expect(a.mentions).toEqual([b.manufacturer]);
    expect(a.publisher).toEqual(seller);
    expect(a.isPartOf["@id"]).toBe(base + "/#website");
    expect((await WebPageJsonLd({ ...page, about: [], producerCards: [] })).props.data).not.toHaveProperty("mentions");
    const clash = { product, producer: { ...producer, name: "Autre" } };
    expect((await WebPageJsonLd({ ...page, about: [], producerCards: [card, clash] })).props.data).not.toHaveProperty("mentions");
  });
  it("conserve les liens de catégorie et évite la liste figée du Marché", async () => {
    expect((await CollectionPageJsonLd(page)).props.data).not.toHaveProperty("mainEntity");
    const data = (await CollectionPageJsonLd({ ...page, products: [product], producerCards: [card] })).props.data;
    expect(data.mainEntity.itemListElement).toEqual([{ "@type": "ListItem", position: 1, url: base + "/boutique/fleurs-cbd/fleur" }]);
    expect(data.mentions[0].name).toBe(producer.name);
    expect(JSON.stringify(data)).not.toContain('"@type":"Offer"');
  });
  it("respecte le nonce et échappe le contenu CMS dans le script final", async () => {
    const element = await ProductJsonLd({ product, producer: { ...producer, name: "Test </script> & suite" } });
    const script = element.type(element.props);
    expect(script.props.nonce).toBe("test-nonce");
    const raw = script.props.dangerouslySetInnerHTML.__html;
    expect(raw).not.toContain("</script>");
    expect(JSON.parse(raw).manufacturer.name).toBe("Test </script> & suite");
  });
});
