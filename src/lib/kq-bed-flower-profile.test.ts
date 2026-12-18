import { describe,expect,it } from "vitest";
import {getKqCannabinoidReport,getKqTerpeneReport} from "./kanab-quest-care";
import {getKqBuddieCultivationProfile} from "./kanab-quest-buddie-cultivation";
import {applyKqBedFlowerProfile} from "./kq-bed-flower-profile";
import type {KqGameState} from "./kanab-quest-game";

const code="HH2026-001", sample={zoneId:"zone-a",area:2,slots:8,favorable:8,active:8,terpenes:6,cannabinoids:4};
function sameFlower(t=74,c=70){
 return {rulesVersion:3,stageIndex:4,phase:"resolved",varietyCode:code,cultivationProfile:getKqBuddieCultivationProfile(code,2),
  harvestGrams:80,warehouse:{zoneId:"zone-a",activeAreaM2:2},
  care:{terpenes:t,cannabinoidExpression:c,cannabinoidConversion:4,cannabinoidOxidation:0}} as KqGameState;
}
describe("expression du lot propre à son bac",()=>{
 it("alimente les deux rapports natifs, sans changer l’identité génétique ni la masse",()=>{
  const base=sameFlower(), better=applyKqBedFlowerProfile(base,sample);
  expect(getKqTerpeneReport(better)?.score).toBe(80);
  expect(getKqTerpeneReport(better)!.totalPercent).toBeGreaterThan(getKqTerpeneReport(base)!.totalPercent);
  expect(getKqCannabinoidReport(better).score).toBe(74);
  expect(getKqCannabinoidReport(better).totals.cbd).toBeGreaterThan(getKqCannabinoidReport(base).totals.cbd);
  expect(getKqCannabinoidReport(better).profile).toEqual(getKqCannabinoidReport(base).profile);
  expect(better.harvestGrams).toBe(base.harvestGrams);
 });
 it("refuse autre zone, autre surface, données incohérentes et résolutions jumelles",()=>{
  const base=sameFlower();
  for(const raw of [null,{...sample,favorable:0,active:0},{...sample,active:7},{...sample,favorable:7,active:0,cannabinoids:0},{...sample,zoneId:"voisin"},{...sample,area:1},{...sample,slots:2},{...sample,cannabinoids:300}])
   expect(applyKqBedFlowerProfile(base,raw)).toBe(base);
  const final=applyKqBedFlowerProfile(base,sample);
  expect(applyKqBedFlowerProfile(final,sample)).toBe(final);
 });
 it("garde le plafond réel et annonce seulement le gain attribué",()=>{
  const final=applyKqBedFlowerProfile(sameFlower(98,97),sample);
  expect(final.care).toMatchObject({terpenes:99,cannabinoidExpression:99});
  expect(final.livingBedFlowerProfile).toMatchObject({terpenes:1,cannabinoids:2});
 });
});
