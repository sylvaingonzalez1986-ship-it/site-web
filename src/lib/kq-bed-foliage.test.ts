import {describe,expect,it} from "vitest";
import type {KqCultureCycle,KqCultureEvent} from "./kanab-quest-culture-cycle";
import type {KqRootNitrogen} from "./kq-root-nitrogen";
import {kqBedFoliage} from "./kq-bed-foliage";
const at="2026-12-17T00:00:00Z";
const reading=(status:KqRootNitrogen["status"]):KqRootNitrogen=>({
  at,demand:6,availableBefore:0,credited:0,taken:0,remaining:0,shortStreak:0,deficiencyActive:status==="deficient",status,
});
const cycle=(metrics:Partial<KqCultureEvent>):KqCultureCycle=>({version:1,profileVersion:2,plantedAt:at,stage:"flowering",
 events:[{id:"flowering",kind:"flowering",opensAt:at,closesAt:at,status:"available",...metrics}]});
const pk=(p:KqRootNitrogen["status"],k:KqRootNitrogen["status"])=>({rootPK:{p:{...reading(p),observedReturn:0},k:{...reading(k),observedReturn:0}}});
describe("Feuillage de la coupe",()=>{
 it("signale le manque au stade courant, puis la carence confirmée",()=>{
  expect(kqBedFoliage(cycle(pk("short","covered")),true)).toMatchObject({tone:"watch"});
  expect(kqBedFoliage(cycle(pk("deficient","covered")),true)).toEqual({tone:"deficient",label:"Feuillage pâli · carence simulée (P)"});
 });
 it("distingue reprise, blocage hydrique et absence de données",()=>{
  expect(kqBedFoliage(cycle(pk("recovering","covered")),true)).toMatchObject({tone:"recovering"});
  expect(kqBedFoliage(cycle(pk("access-limited","access-limited")),true)).toMatchObject({tone:"neutral",label:expect.stringMatching(/eau ou aération/)});
  expect(kqBedFoliage(cycle({}),true)).toEqual({tone:"neutral",label:null});
  expect(kqBedFoliage(cycle({rootNitrogen:reading("deficient")}),false)).toEqual({tone:"neutral",label:null});
 });
 it("garde la carence confirmée pendant le blocage puis montre la reprise",()=>{
  const blocked={...reading("access-limited"),deficiencyActive:true};
  const {rootPK}=pk("access-limited","access-limited");
  const event={rootNitrogen:blocked,rootPK:{...rootPK,k:{...blocked,observedReturn:0}}};
  expect(kqBedFoliage(cycle(event),true)).toEqual({
   tone:"deficient",label:"Carence simulée (N, K) · absorption freinée",
  });
  expect(kqBedFoliage(cycle(event),false)).toEqual({tone:"neutral",label:null});
  expect(kqBedFoliage(cycle({rootNitrogen:reading("recovering")}),true)).toMatchObject({tone:"recovering"});
 });
 it("ne masque pas une carence encore active derrière une reprise d'un autre élément",()=>{
  expect(kqBedFoliage(cycle({...pk("recovering","deficient"),rootMg:{...reading("deficient"),observedReturn:0}}),true))
    .toMatchObject({tone:"deficient",label:expect.stringContaining("(K, Mg)")});
 });
});
