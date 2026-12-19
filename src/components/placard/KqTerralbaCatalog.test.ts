import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { KqTerralbaCatalog, type KqTerralbaEntry } from "./KqTerralbaCatalog";

const active: KqTerralbaEntry = {
 id:"k", name:"Sulfate de potassium K51", category:"Corriger un manque", use:"Vérifie la carence avant de l’utiliser.",
 variants:[{id:"actual",label:"Sachet de 500 g",integration:"available",gamePriceCents:550,regularPriceCents:600},
 {id:"unknown",label:"Grand sac jamais vérifié",integration:"pending",regularPriceCents:1250}],
};
const inactive: KqTerralbaEntry={
 id:"unavailable",name:"Extrait non raccordé",category:"Essai",variants:[{id:"x",label:"2 L",integration:"pending",gamePriceCents:333}],
};
describe("Input shelf",()=>{
 it("shows only a concrete use, purchasable package and game quote; puts merchant pricing in details",()=>{
  const html=renderToStaticMarkup(createElement(KqTerralbaCatalog,{entries:[active,inactive],onPurchase:vi.fn()}));
  expect(html).toContain(">Intrants</h2>");
  expect(html).not.toMatch(/terralba|<a\b/i);
  expect(html).toContain("Sulfate de potassium K51");
  expect(html).toMatch(/Voir le devis · 5,50\s*€/);
  expect(html).toMatch(/<details>.*Prix normal<\/dt><dd>6,00\s*€/);
  expect(html).not.toContain("Grand sac jamais vérifié");
  expect(html).not.toContain("Extrait non raccordé");
  expect(html).not.toContain("Visuel à vérifier");
 });
 it("shows an empty state without offering pending products",()=>{
  const html=renderToStaticMarkup(createElement(KqTerralbaCatalog,{entries:[inactive],onPurchase:vi.fn()}));
  expect(html).toContain("Aucune référence");
  expect(html).not.toContain("Voir le devis");
 });
});
