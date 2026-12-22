import { readFileSync } from "node:fs";
import { KQ_SHOP_CATALOG } from "./kanab-quest-shop-catalog";
import { describe, expect, it } from "vitest";
import { getKqProspectedShops } from "./kanab-quest-prospected-shops";
describe("named shop contacts", () => {
  it("only identifies recorded contacts, with stable distinct names, cities and sizes", () => {
    const shops = getKqProspectedShops({rennes:2,brest:1,"countryside-35":4},["rennes:1"]);
    expect(shops.map(s=>s.id)).toEqual(["rennes:1","rennes:2","brest:1"]);
    expect(shops.map(s=>s.city)).toEqual(["Rennes","Rennes","Brest"]);
    expect(shops.map(s=>s.capacityUnits)).toEqual([250,800,250]);
    expect(new Set(shops.map(s=>s.name)).size).toBe(3);
    expect(shops.filter(s=>s.served).map(s=>s.id)).toEqual(["rennes:1"]);
    expect(getKqProspectedShops({rennes:3},[])[0].name).toBe(shops[0].name);
  });
  it("preserves nominal ceilings while exposing a durable recontact remainder", () => {
    const next = "2026-12-22T23:15:00Z";
    const shops = getKqProspectedShops({rennes: 2}, ["rennes:1"], {"rennes:1": {remainingUnits:150, nextAvailableAt:next}});
    expect(shops[0]).toMatchObject({capacityUnits:250, remainingUnits:150, nextAvailableAt:next, served:true});
    expect(shops[1]).toMatchObject({capacityUnits:800, remainingUnits:800, served:false});
    expect(getKqProspectedShops({rennes: 1}, [], {"rennes:1":{remainingUnits:9999}})[0].remainingUnits).toBe(250);
    expect(getKqProspectedShops({rennes: 1}, ["rennes:1"])[0].remainingUnits).toBeUndefined();
  });
  it("ignores malformed or unavailable contacts", () => {
    expect(getKqProspectedShops({rennes:"1",brest:-1,vannes:1.5},[])).toEqual([]);
  });
});

describe("100 enseignes fictives", () => {
  it("répartit exactement 100 noms uniques sur les 17 villes et borne les anciens compteurs", () => {
    const all = getKqProspectedShops(Object.fromEntries(KQ_SHOP_CATALOG.map(city => [city.id, 1000])), []);
    expect(all.length).toBe(100);
    expect(new Set(all.map(shop => shop.name.normalize("NFC").toLocaleLowerCase("fr"))).size).toBe(100);
    expect(new Set(all.map(shop => shop.city)).size).toBe(17);
    for (const [size, count] of [[10, 4], [6, 7], [3, 6]]) {
      expect(KQ_SHOP_CATALOG.filter(city => city.names.length === size)).toHaveLength(count);
    }
    expect(all.find(s => s.name === "Le Phare des Terpènes")).toMatchObject({ city: "Saint-Malo", capacityUnits: 250 });
    expect(all.find(s => s.name === "L’Ouest en Fleurs")).toMatchObject({ city: "Brest", capacityUnits: 800 });
  });
  it("accorde les limites SQL de chaque ville avec le catalogue du jeu", () => {
    const sql = readFileSync("supabase/migrations/20261204000200_kq_prospected_shop_sales.sql", "utf8");
    const sizes = Object.fromEntries([...sql.matchAll(/WHEN '([a-z-]+)' THEN (\d+)/g)].map(([,id,len]) => [id,Number(len)]));
    expect(sizes).toEqual(Object.fromEntries(KQ_SHOP_CATALOG.map(city => [city.id, city.names.length])));
  });
});
