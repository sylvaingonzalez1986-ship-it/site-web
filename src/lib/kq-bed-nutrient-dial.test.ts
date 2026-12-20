import { describe, expect, it } from "vitest";
import {getKqDialAttention,getKqDialReadings,getKqDialSoilStock} from "./kq-bed-nutrient-dial";
import type {KqRootNitrogen} from "./kq-root-nitrogen";
import type {KqCultureCycle} from "./kanab-quest-culture-cycle";

const status=(value:KqRootNitrogen["status"]):KqRootNitrogen=>({
  at:"2026-12-16T12:00:00Z",status:value,availableBefore:2,demand:2,credited:0,
  taken:0,remaining:2,shortStreak:0,deficiencyActive:value==="deficient",
});
describe("Instruments du bac",()=>{
 it("signale un vrai manque sans qualifier un blocage de carence",()=>{
  expect(getKqDialAttention({n:status("access-limited"),p:status("short")})).toMatchObject({
    first:"n",status:"access-limited",label:"Absorption freinée"
  });
  expect(getKqDialAttention({n:status("access-limited"),mg:status("deficient"),p:status("deficient")})).toMatchObject({
    first:"p",status:"deficient",label:"Carence simulée · P, Mg"
  });
 });
 it("ne met pas de valeur dans les anciens relevés et au repos",()=>{
  const cycle={stage:"growth",events:[{kind:"installation",rootNitrogen:status("deficient")},
    {kind:"growth",rootNitrogen:status("covered")}]} as KqCultureCycle;
  expect(getKqDialReadings(cycle,true)).toMatchObject({n:{status:"covered"},p:undefined,mg:undefined});
  expect(getKqDialAttention(getKqDialReadings(cycle,true))).toBeNull();
  expect(getKqDialReadings(cycle,false)).toEqual({n:undefined,p:undefined,k:undefined,mg:undefined});
  expect(getKqDialAttention(getKqDialReadings(undefined,true))).toBeNull();
 });
});

describe("Stock du sol sans bilan des racines",()=>{
 const z={n:0,p:0,k:0,mg:0};
 const available={n:4,p:0,k:3,mg:2};
 const stock={version:1,legacy:false,available,opening:available,slow:z,inputs:z,plant:z,exports:z,
  observed:{p:0,k:0},nextStep:0,mycoTakenP:0,savedN:0,surfaceTakenN:0,compostSteps:0};
 it("distingue un zéro réel d’un relevé absent ou invalide",()=>{
  expect(getKqDialSoilStock({},stock)).toEqual({available,projected:false});
  expect(getKqDialSoilStock({},undefined)).toBeNull();
  expect(getKqDialSoilStock({},{...stock,available:{...available,p:1}})).toBeNull();
 });
 it("distingue le solde disponible du dernier relevé",()=>{
  expect(getKqDialSoilStock({n:undefined},{...stock,projected:true})).toEqual({available,projected:true});
 });
 it("préserve le bilan des racines quand un stade est relevé",()=>{
  expect(getKqDialSoilStock({p:status("access-limited")},stock)).toBeNull();
 });
});
