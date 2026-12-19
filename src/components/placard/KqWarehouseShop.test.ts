import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { createKqWarehouseEmpty } from "@/lib/kanab-quest-warehouse";
import { KqWarehouseShop } from "./KqWarehouseShop";

function renderShop(props: Partial<ComponentProps<typeof KqWarehouseShop>>) {
  const html = renderToStaticMarkup(createElement(KqWarehouseShop, {
    open: true, onClose: () => {}, state: createKqWarehouseEmpty(), handling: {},
    cultureEquipment: true,
    locked: false, cashCents: 50000, migrationCreditCents: 0, onChooseProduct: () => {},
    ...props,
  }));
  const mobile = [...html.matchAll(/<option value="([^"]+)"/g)].map(match => match[1]);
  const tabs = [...html.matchAll(/data-warehouse-shop-category="([^"]+)"/g)].map(match => match[1]);
  expect(mobile).toEqual(tabs);
  expect(html).not.toMatch(/SIM-WATER-0[23]|Centrale d’irrigation|water-3\.webp/);
  return { html, mobile };
}

it.each([undefined, "CARE-IRON"])("keeps inputs out of the warehouse shop, including old targets (%s)", initialEquipmentCode => {
  const { html, mobile } = renderShop({ initialDepartment: "nutrition", initialEquipmentCode, onWorkshopChange: () => {} });
  expect(mobile).toEqual(expect.arrayContaining(["substrate", "water", "lighting", "hygiene"]));
  expect(mobile).not.toContain("nutrition");
  expect(html).toContain('<option value="substrate" selected="">');
  expect(html).not.toMatch(/Intrants|data-warehouse-supply|data-warehouse-buy-pack/);
});

it("propose uniquement l’atelier de thé de compost dans son rayon", () => {
  const { html, mobile } = renderShop({ initialDepartment: "water", onWorkshopChange: () => {} });
  expect(mobile).toContain("water");
  expect(html).toContain('<option value="water" selected="">Thé de compost</option>');
  expect(html).toContain("Lecture de l’atelier");
  expect(html).not.toContain("data-warehouse-shop-product=");
});

it("ouvre le rayon des bacs si le TCO est indisponible ou si un devis est en cours", () => {
  for (const props of [{}, { onWorkshopChange: () => {}, planReview: { payableCents: 100, onOpen: () => {} } }]) {
    const { html, mobile } = renderShop({ ...props, initialDepartment: "water", initialEquipmentCode: "SIM-WATER-03" });
    expect(mobile).not.toContain("water");
    expect(html).toContain('<option value="substrate" selected="">');
    expect(html).toContain('data-warehouse-shop-choose="SIM-SUBSTRATE-01"');
  }
});
