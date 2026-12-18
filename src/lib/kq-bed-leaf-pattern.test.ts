import {describe,expect,it} from "vitest";
import type {KqCultureCycle,KqCultureEvent} from "./kanab-quest-culture-cycle";
import {getKqNutritionHarvest} from "./kq-nutrition-harvest";
import {kqBedLeafPattern,kqBedLeafCaption} from "./kq-bed-leaf-pattern";
import type {KqRootNitrogen} from "./kq-root-nitrogen";

const at="2026-12-18T10:00:00Z";
function sample(status:KqRootNitrogen["status"],active=status==="deficient"){
 const blocked=status==="access-limited",short=status==="short"||status==="deficient";
 return {at,status,observedReturn:0,deficiencyActive:active,taken:blocked?0:short?2:6,demand:6,
  remaining:blocked?6:0,availableBefore:short?2:6,credited:0,shortStreak:short?active?2:1:0};
}
const cycle=(metrics:Partial<KqCultureEvent>):KqCultureCycle=>({version:1,profileVersion:2,plantedAt:at,stage:"flowering",
 rootNitrogenVersion:1,rootHarvestVersion:1,
 events:[{id:"flowering",kind:"flowering",openedAt:at,opensAt:at,closesAt:at,status:"available",...metrics}]});
const bad=sample("deficient"),normal=sample("covered");
const none=kqBedLeafPattern(undefined,false);
describe("Lecture du feuillage sans effet sur la récolte",()=>{
 it("ne marque rien sans bilan, hors culture, ou avec un simple risque",()=>{
  expect(kqBedLeafPattern(undefined,true)).toEqual(none);
  expect(kqBedLeafPattern(cycle({rootNitrogen:bad}),false)).toEqual(none);
  for(const s of ["covered","short","access-limited"] as const){
   expect(kqBedLeafPattern(cycle({rootNitrogen:sample(s)}),true)).toEqual(none);
  }
 });
 it("distingue les quatre motifs et ne modifie pas les reçus",()=>{
  for(const id of ["n","p","k","mg"] as const){
   const c=cycle({rootNitrogen:id==="n"?bad:normal,rootPK:{p:id==="p"?bad:normal,k:id==="k"?bad:normal},rootMg:id==="mg"?bad:normal});
   const copy=JSON.stringify(c);
   expect(kqBedLeafPattern(c,true)).toEqual({...none,[id]:1,nutritionLoss:2});
   expect(JSON.stringify(c)).toEqual(copy);
  }
 });
 it("conserve un signe encore actif en accès limité sans le recompter",()=>{
  const c=cycle({rootMg:sample("access-limited",true)});
  expect(kqBedLeafPattern(c,true)).toEqual({...none,mg:1});
 });
 it("superpose les motifs et atténue les traces de reprise",()=>{
  const c=cycle({rootNitrogen:sample("recovering"),rootPK:{p:bad,k:bad},rootMg:bad});
  const result=getKqNutritionHarvest(c);
  const p=kqBedLeafPattern(c,true);
  expect(p).toMatchObject({p:1,k:1,mg:1,nutritionLoss:2});
  expect(p.n).toBeGreaterThan(0);expect(p.n).toBeLessThan(1);
  expect(getKqNutritionHarvest(c)).toEqual(result);
 });
 it("ne transporte pas une carence ancienne sur les feuilles du nouveau stade",()=>{
  const c=cycle({rootNitrogen:bad});
  expect(kqBedLeafPattern({...c,stage:"maturation"},true)).toEqual({...none,late:true,nutritionLoss:2});
 });
 it("ignore la composante de récolte sur un ancien cycle",()=>{
  expect(kqBedLeafPattern({...cycle({rootMg:bad}),rootHarvestVersion:undefined},true)).toEqual({...none,mg:1});
 });
});

it("décrit les signes du bilan et conserve la mention du blocage",()=>{
 expect(kqBedLeafCaption(cycle({rootPK:{p:bad,k:normal}}),true,null)).toContain("taches brunes");
 expect(kqBedLeafCaption(cycle({rootMg:bad}),true,null)).toContain("nervures");
 expect(kqBedLeafCaption(cycle({rootMg:sample("access-limited",true)}),true,"Blocage")).toEqual("Blocage");
 expect(kqBedLeafCaption(undefined,false,null)).toBeNull();
});
