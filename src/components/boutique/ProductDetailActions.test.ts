import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Product } from "@/data/products";
import { ProductDetailActions, ProductDetailAnalysis } from "./ProductDetailActions";

vi.mock("@/context/CartContext", () => ({
  useCart: () => ({ addToCart: vi.fn(), cartLoading: false }),
}));

const product: Product = {
  id: "variant-test",
  name: "Fleur de test",
  category: "fleurs",
  price: 99,
  image: "/fleur.webp",
  description: "Fleur de test",
  variantOptions: [
    { id: "large", label: "10 g", price: 19.5, stockQuantity: 0 },
    { id: "small", label: "5 g", price: 11.5, stockQuantity: 2 },
  ],
};

function render(overrides: Partial<Product> = {}) {
  return renderToStaticMarkup(createElement(ProductDetailActions, {
    product: { ...product, ...overrides },
  }));
}

describe("ProductDetailActions server-rendered offer controls", () => {
  it("selects the available format and shows the price on each public option", () => {
    const html = render({ analysisPdf: "/analyses/lot.pdf" });

    expect(html).toMatch(/<option value="small" selected="">5 g — 11,50\s*€<\/option>/u);
    expect(html).toMatch(/<option value="large" disabled="">10 g — 19,50\s*€ \(rupture\)<\/option>/u);
    const addButton = html.match(/<button [^>]*data-ui-commerce="primary"[^>]*>/u)?.[0];
    expect(addButton).toBeDefined();
    expect(addButton).not.toContain('disabled=""');
    expect(html).toContain('href="/analyses/lot.pdf"');
  });

  it("disables buying when all formats are out of stock without falling back to the base price", () => {
    const html = render({
      variantOptions: product.variantOptions?.map((variant) => ({ ...variant, stockQuantity: 0 })),
    });

    expect(html).toMatch(/<select[^>]* disabled="">/u);
    expect(html).toContain('<option value="" selected="">Aucun format en stock</option>');
    expect(html.match(/<option value="(?:large|small)" disabled="">/gu)).toHaveLength(2);
    expect(html).toMatch(/<button [^>]*data-ui-commerce="primary"[^>]* disabled=""[^>]*>/u);
    expect(html).toContain("En rupture");
    expect(html).not.toMatch(/99,00\s*€/u);
    expect(html).toContain("Aucune analyse de laboratoire publiée");
  });
  it("shows planned restocking only when no format can be bought", () => {
    const unavailable = render({
      stockNotice: "restocking",
      variantOptions: product.variantOptions?.map((variant) => ({ ...variant, stockQuantity: 0 })),
    });
    expect(unavailable).toMatch(/<button [^>]*data-ui-commerce="primary"[^>]* disabled=""[^>]*>/u);
    expect(unavailable).toContain("En réapprovisionnement");
    const available = render({ stockNotice: "restocking" });
    expect(available).not.toContain("En réapprovisionnement");
    expect(available).toContain("Ajouter au panier");
  });
  it("preserves the legacy contest order and shows a real shipping estimate", () => {
    const html = renderToStaticMarkup(createElement(ProductDetailActions, {
      product: { ...product, variantOptions: undefined, price: 4, analysisPdf: "/analyses/lot.pdf" },
      shippingConfig: { relayFeeEur: 4.9, homeFeeEur: 6.9, freeShippingThresholdEur: 89 },
      showDeliverySummary: true,
      afterOffer: createElement("h2", null, "Le profil en détail"),
    }));
    expect(html).toMatch(/Total livré estimé<\/span> <strong>8,90\s*€/u);
    expect(html.indexOf("Ajouter au panier")).toBeLessThan(html.indexOf("Total livré estimé"));
    expect(html.indexOf("Total livré estimé")).toBeLessThan(html.indexOf("Le profil en détail"));
    expect(html.indexOf("Le profil en détail")).toBeLessThan(html.indexOf('/analyses/lot.pdf'));
  });

  it("places the real published analysis before the editorial purchase controls, without duplicating it",()=>{
    const selected={...product,variantOptions:undefined,price:4,analysisPdf:"/analyses/lot.pdf"};
    const html=renderToStaticMarkup(createElement(Fragment,null,
      createElement("section",{"data-product-profile-details":true},"Le profil"),
      createElement(ProductDetailAnalysis,{product:selected,editorial:true}),
      createElement(ProductDetailActions,{product:selected,editorial:true,shippingConfig:{relayFeeEur:4.9,homeFeeEur:6.9,freeShippingThresholdEur:89},showDeliverySummary:true})
    ));
    expect(html.indexOf("Le profil")).toBeLessThan(html.indexOf("/analyses/lot.pdf"));
    expect(html.indexOf("/analyses/lot.pdf")).toBeLessThan(html.indexOf("Ajouter au panier"));
    expect(html.match(/href="\/analyses\/lot.pdf"/gu)).toHaveLength(1);
    expect(html).toMatch(/Total livré estimé<\/span> <strong>8,90\s*€/u);
  });
  it("does not invent a link or analysis when the document is missing",()=>{
    const html=renderToStaticMarkup(createElement(ProductDetailAnalysis,{product,editorial:true}));
    expect(html).toContain("Pas de document publié");expect(html).not.toContain('target="_blank"');
  });

});
