import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { createKqWarehouseEmpty } from "@/lib/kanab-quest-warehouse";
import { KqWarehouseShop } from "./KqWarehouseShop";

it.each([undefined, "CARE-IRON"])("keeps inputs out of the warehouse shop, including old targets (%s)", initialEquipmentCode => {
  const html = renderToStaticMarkup(createElement(KqWarehouseShop, {
    open: true, onClose: () => {}, state: createKqWarehouseEmpty(), handling: {},
    initialDepartment: "nutrition", initialEquipmentCode, cultureEquipment: true,
    locked: false, cashCents: 50000, migrationCreditCents: 0, onChooseProduct: () => {},
  }));
  const mobile = [...html.matchAll(/<option value="([^"]+)"/g)].map(match => match[1]);
  const tabs = [...html.matchAll(/data-warehouse-shop-category="([^"]+)"/g)].map(match => match[1]);
  expect(mobile).toEqual(tabs);
  expect(mobile).toEqual(expect.arrayContaining(["substrate", "water", "lighting", "hygiene"]));
  expect(mobile).not.toContain("nutrition");
  expect(html).toContain('<option value="substrate" selected="">');
  expect(html).not.toMatch(/Intrants|data-warehouse-supply|data-warehouse-buy-pack/);
});
