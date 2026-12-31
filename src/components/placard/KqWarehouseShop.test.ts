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
  // The mobile control reveals the same department buttons as the desktop view.
  const selector = html.match(/<strong>([^<]+)<\/strong><button[^>]*aria-expanded="false"[^>]*aria-controls="([^"]+)"[^>]*>Changer de rayon<\/button>/);
  expect(selector).not.toBeNull();
  const group = html.match(/<div role="tablist" id="([^"]+)"[^>]*aria-label="Rayons"[^>]*>([\s\S]*?)<\/div>/);
  expect(group).not.toBeNull();
  expect(selector?.[2]).toBe(group?.[1]);
  expect(html).not.toContain("<select");
  const tabs = [...(group?.[2] ?? "").matchAll(/<button[^>]*role="tab"[^>]*data-warehouse-shop-category="([^"]+)"[^>]*>[\s\S]*?<\/button>/g)];
  const departments = tabs.map(match => match[1]);
  const selected = tabs.filter(match => match[0].includes('aria-selected="true"'));
  expect(selected).toHaveLength(1);
  expect(selected[0][0]).toContain('tabindex="0"');
  expect(selected[0][0]).toContain(`${selector?.[1]}</button>`);
  expect(html).not.toMatch(/SIM-WATER-0[23]|Centrale d’irrigation|water-3\.webp/);
  return { html, departments, selected: selected[0][1] };
}

it.each([undefined, "CARE-IRON"])("keeps inputs out of the warehouse shop, including old targets (%s)", initialEquipmentCode => {
  const { html, departments, selected } = renderShop({ initialDepartment: "nutrition", initialEquipmentCode, onWorkshopChange: () => {} });
  expect(departments).toEqual(expect.arrayContaining(["substrate", "water", "lighting", "hygiene"]));
  expect(departments).not.toContain("nutrition");
  expect(selected).toBe("substrate");
  expect(html).not.toMatch(/Intrants|data-warehouse-supply|data-warehouse-buy-pack/);
});

it("propose uniquement l’atelier de thé de compost dans son rayon", () => {
  const { html, departments, selected } = renderShop({ initialDepartment: "water", onWorkshopChange: () => {} });
  expect(departments).toContain("water");
  expect(selected).toBe("water");
  expect(html).toContain("<strong>Thé de compost</strong>");
  expect(html).toContain("Lecture de l’atelier");
  expect(html).not.toContain("data-warehouse-shop-product=");
});

it("ouvre le rayon des bacs si le TCO est indisponible ou si un devis est en cours", () => {
  for (const props of [{}, { onWorkshopChange: () => {}, planReview: { payableCents: 100, onOpen: () => {} } }]) {
    const { html, departments, selected } = renderShop({ ...props, initialDepartment: "water", initialEquipmentCode: "SIM-WATER-03" });
    expect(departments).not.toContain("water");
    expect(selected).toBe("substrate");
    expect(html).toContain('data-warehouse-shop-choose="SIM-SUBSTRATE-01"');
  }
});
