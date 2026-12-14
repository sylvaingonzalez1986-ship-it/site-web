import {describe,expect,it} from "vitest";
import type {KqBedHabitat} from "./kq-medium-recipes";
import {describeKqBedWaterContrast,formatKqBedWaterIndex,getKqBedWaterProfile} from "./kq-bed-water-reading";

const h:KqBedHabitat={active:false,pressure:"dry",dry:4,air:0,balanced:0,samples:0,restSamples:1,
 water:41.6,airIndex:55,structure:50,dryNow:true,airNow:false,pockets:{water:[12,45,68],worms:[0,1,1],springtails:[0,1,1],woodlice:[0,1,1]}};
describe("Relevé de l’eau par couche",()=>{
 it("ne remplace pas un profil vertical par la moyenne",()=>{
  expect(getKqBedWaterProfile(h)).toEqual([12,45,68]);
  expect(describeKqBedWaterContrast(getKqBedWaterProfile(h))).toContain("fond");
  expect(describeKqBedWaterContrast([68,45,12])).toContain("surface");
 });
 it("distingue un relevé nul d’un état ancien non renseigné",()=>{
  expect(getKqBedWaterProfile(undefined)).toBeNull();
  expect(getKqBedWaterProfile({...h,restSamples:0})).toBeNull();
  expect(getKqBedWaterProfile({...h,pockets:{...h.pockets!,water:[0,0,0]}})).toEqual([0,0,0]);
  expect(getKqBedWaterProfile({...h,pockets:{...h.pockets!,water:[0,101,0]}})).toBeNull();
 });
 it("ne transforme pas 41,6 en 42 ou en pourcentage réel",()=>{
  expect(formatKqBedWaterIndex(h.water)).toBe("41,6");
  expect(formatKqBedWaterIndex(null)).toBeNull();
 });
});
