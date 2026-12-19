import { describe, expect, it } from "vitest";
import { getKqWarehouseInputPack } from "./kanab-quest-warehouse-preparations";
import { getKqCuratedTerralbaCareOffers, KQ_TERRALBA_CARE_SELECTION } from "./kq-terralba-selection";
import { isKqOllaListed } from "./kq-medium-recipes";
import catalog from "./kq-terralba-shop.json";

const offers=KQ_TERRALBA_CARE_SELECTION.map(({code})=>({code,kind:"consumable",...getKqWarehouseInputPack(code)!}));

describe("selected care shelf", ()=>{
 it("keeps supplier mentions and links out of the entire client catalogue",()=>{
  expect(JSON.stringify(catalog)).not.toMatch(/terralba|https?:\/\//i);
  expect(catalog.entries.flatMap(entry=>entry.checkedArtwork?.src ?? [])).toEqual([
   "/placard/equipement/kit-tco-11l.webp",
   "/placard/equipement/hailea-aco-9602.webp",
  ]);
 });
 it("hides only the redundant unowned 1.5 L offer",()=>{
  expect(isKqOllaListed("wepot-15",false)).toBe(false);
  expect(isKqOllaListed("wepot-15",true)).toBe(true);
  for(const name of ["terr-triangle-15","terr-bottle-1","lutton-4"]) expect(isKqOllaListed(name,false)).toBe(true);
 });
 it("gives each one of the tested roles a single distinct choice, with the exact source variant",()=>{
  const ready=getKqCuratedTerralbaCareOffers(offers);
  expect(ready.map(x=>x.entryId)).toEqual(["2","3","17","67","6"]);
  for(const selection of ready){
   expect(catalog.entries.find(x=>x.id===selection.entryId)?.variants.some(x=>x.id===selection.variantId)).toBe(true);
  }
  expect(new Set(ready.flatMap(x=>"target" in x?[x.target]:[])).size).toBe(4);
 });
 it("shows nothing before the register responds and no unselected, price-drifted or wrong-size offer",()=>{
  const [first,second,third,fourth]=offers;
  expect(getKqCuratedTerralbaCareOffers([])).toEqual([]);
  expect(getKqCuratedTerralbaCareOffers([first,{...second,packPriceCents:second.packPriceCents+1},
   {...third,chargesPerPack:third.chargesPerPack+1},{...fourth,kind:"equipment"},{...first,code:"other"}]).map(x=>x.entryId)).toEqual(["2"]);
 });
});
