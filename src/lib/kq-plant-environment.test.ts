import {describe,expect,it} from "vitest";
import {kqPlantEnvironment} from "./kq-plant-environment";
import type {KqCultureCycle,KqCultureEvent} from "./kanab-quest-culture-cycle";
import type {KqRootNitrogen} from "./kq-root-nitrogen";

const h=(hour:number)=>Date.UTC(2026,0,1,hour);
const stamp=(hour:number)=>new Date(h(hour)).toISOString();
const income=(hour:number,status:KqRootNitrogen["status"], taken=0,active=false):KqRootNitrogen=>({
  at:stamp(hour),demand:8,availableBefore:8,credited:0,taken,remaining:8-taken,
  deficiencyActive:active,status,shortStreak:status==="deficient"?2:status==="short"?1:0,
});
const row=(hour:number,kind:KqCultureEvent["kind"],parts:Partial<KqCultureEvent>={}):KqCultureEvent=>({
  id:kind,kind,opensAt:stamp(hour),closesAt:stamp(hour+1),openedAt:stamp(hour),status:"resolved",...parts,
});
const cycle=(events:KqCultureEvent[]):KqCultureCycle=>({version:1,profileVersion:2,plantedAt:stamp(0),stage:"maturation",events});

describe("Bilan de plante au moment du relevé",()=>{
 it("ne transforme ni l’absence ni une mesure future en manque",()=>{
  const c=cycle([row(10,"growth",{rootNitrogen:income(10,"deficient",1,true)})]);
  expect(kqPlantEnvironment(c,h(9))).toEqual({signals:{},observed:false,vigor:1,rootVigor:1});
  expect(kqPlantEnvironment(c,h(10))).toMatchObject({signals:{N:"deficient"},observed:true});
  expect(kqPlantEnvironment(c,h(10)).vigor).toBeLessThan(1);
 });
 it("ne gomme pas une carence lors de la reprise",()=>{
  const c=cycle([row(1,"growth",{rootNitrogen:income(1,"short",4)}),
   row(10,"flowering",{rootNitrogen:income(10,"deficient",2,true)}),
   row(16,"maturation",{rootNitrogen:income(16,"recovering",8)})]);
  const [first,deficient,recovering]=[1,10,16].map(time=>kqPlantEnvironment(c,h(time)));
  expect(first.vigor).toBeGreaterThan(deficient.vigor);
  expect(recovering.vigor).toBeGreaterThan(deficient.vigor);
  expect(recovering.vigor).toBeLessThan(1);
  expect(kqPlantEnvironment(c,h(10))).toEqual(deficient);
 });
 it("ne paie pas deux fois un frein hydrique et racinaire",()=>{
  const water={zoneId:"fixture",waterPercent:0};
  const stressed=row(10,"flowering",{rootNitrogen:income(10,"access-limited",0,true),irrigation:water});
  expect(kqPlantEnvironment(cycle([stressed]),h(10))).toEqual({
   vigor:.52,rootVigor:.52,observed:true,signals:{N:"access-limited"},
  });
 });
 it("répercute la vitalité relevée sans inventer un bilan racinaire",()=>{
  const c=cycle([row(10,"flowering",{plantVitality:25}),row(16,"maturation",{plantVitality:82})]);
  const stressed=kqPlantEnvironment(c,h(10));
  expect(stressed).toMatchObject({vitality:25,rootVigor:1,observed:false});
  expect(stressed.vigor).toBeCloseTo(.6);
  expect(kqPlantEnvironment(c,h(16)).vigor).toBe(1);
 });
});
