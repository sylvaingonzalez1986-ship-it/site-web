import {describe,expect,it} from "vitest";
import {advanceKqPbiCohort,describeKqPbiCohort,endKqPbiAtHarvest,isKqPbiCohort,recordKqPbiCohort,KQ_PBI_CYCLE_V2,type KqBedPbiCode,type KqPbiCohort} from "./kq-pbi-cohort";
const add=(action:KqBedPbiCode)=>recordKqPbiCohort(undefined,{id:"00000000-0000-4000-8000-000000000033",action,zoneId:"bac",day:0})![0];
function evolve(c:KqPbiCohort,from:number,to:number,food:(day:number)=>boolean){
 for(let d=from;d<=to;d++){c=advanceKqPbiCohort(c,d,food(d));expect(isKqPbiCohort(JSON.parse(JSON.stringify(c)),d)).toBe(true)}
 return c;
}
describe("cycles PBI v2",()=>{
 it("a des rythmes et des maintiens distincts sans proie compatible",()=>{
  const ends=Object.keys(KQ_PBI_CYCLE_V2).map(code=>{
   const c=evolve(add(code as KqBedPbiCode),1,30,()=>false);
   expect(c.endReason).toBe("resources");expect(c.broodDay).toBeUndefined();return c.endedDay;
  });
  expect(new Set(ends).size).toBeGreaterThan(2);
 });
 it("distingue la génération d’origine et la descendance visible",()=>{
  const young=evolve(add("CARE-ORIUS"),1,4,()=>true);
  expect(describeKqPbiCohort(young)).toMatchObject({stage:"descendants",scale:.43,parentPresent:true,vitality:80});
  const older=evolve(young,5,14,()=>true);
  expect(describeKqPbiCohort(older)).toMatchObject({stage:"established",scale:1,parentPresent:true});
  const onlyBrood=evolve(older,15,24,()=>true);
  expect(onlyBrood.endedDay).toBeUndefined();expect(onlyBrood.parentEndedDay).toBe(24);
  expect(describeKqPbiCohort(onlyBrood).parentPresent).toBe(false);
  expect(evolve(onlyBrood,25,40,()=>true)).toMatchObject({endedDay:38,endReason:"age"});
 });
 it("la descendance du parasitoïde se développe dans l’hôte déjà parasité, même après la fin des adultes d’origine",()=>{
  const stage=evolve(add("CARE-APHIDIUS"),1,8,d=>d===1);
  expect(stage).toMatchObject({broodDay:1,broodProgress:7,parentEndedDay:5});
  expect(describeKqPbiCohort(stage).stage).toBe("established");
 });
 it("chrysope : larve puis adulte, sans reproduction non justifiée",()=>{
  expect(describeKqPbiCohort(add("CARE-CHRYSOPERLA")).stage).toBe("growing");
  const adult=evolve(add("CARE-CHRYSOPERLA"),1,9,()=>true);
  expect(describeKqPbiCohort(adult).stage).toBe("adult");
  expect(evolve(adult,10,25,()=>true).broodDay).toBeUndefined();
 });
 it("ferme à la récolte sans effacer le groupe ni déplacer un reçu ancien",()=>{
  const c=endKqPbiAtHarvest(evolve(add("CARE-ORIUS"),1,4,()=>true),4);
  expect(c).toMatchObject({broodDay:4,endedDay:4,endReason:"harvest"});
  expect(isKqPbiCohort(c,4)).toBe(true);expect(advanceKqPbiCohort(c,9,true)).toBe(c);
  const old:KqPbiCohort={...add("CARE-ORIUS"),version:1,developed:6};
  expect(evolve(old,1,6,()=>false)).toMatchObject({version:1,endedDay:5});
  expect(describeKqPbiCohort(old)).toEqual({stage:"adult",scale:1});
 });
});
