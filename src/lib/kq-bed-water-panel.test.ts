import {describe,expect,it} from "vitest";
import type {KqWarehouseCareNeed} from "./kanab-quest-warehouse-care";
import type {KqBedHabitat} from "./kq-medium-recipes";
import {getKqBedWaterPanel,getKqOllaVolume} from "./kq-bed-water-panel";

const need:KqWarehouseCareNeed={
 zoneId:"bac",runId:"cycle",waterPercent:34,targetPercent:75,
 status:"care",pending:null,nutritionAvailable:0,
};
const reading=(patch:Partial<KqWarehouseCareNeed>)=>getKqBedWaterPanel("bac",true,undefined,{...need,...patch});

describe("Eau du bac",()=>{
 it("propose l’arrosage du sol même avec un passage programmé",()=>{
  expect(reading({pending:"scheduled"})).toMatchObject({manual:true,state:"care",water:34,target:75});
  expect(reading({status:"watch"}).manual).toBe(true);
 });
 it.each(["working","queued","travel"] as const)("suit un soin en cours (%s) sans le doubler",pending=>{
  expect(reading({pending})).toMatchObject({manual:false,state:"pending"});
 });
 it.each(["excess","good"] as const)("laisse le suivi accessible quand le sol est suffisamment humide (%s)",status=>{
  expect(reading({status})).toMatchObject({manual:false,state:status});
 });
 it("ignore le relevé d’une autre zone et les indices impossibles",()=>{
  expect(reading({zoneId:"autre"})).toMatchObject({manual:false,state:"unknown",target:null,water:null,profile:null});
  expect(reading({waterPercent:Infinity,targetPercent:-1})).toMatchObject({target:null,water:null});
 });
 it("affiche les mesures du bac, même sans devis, sans inventer de profil",()=>{
  const habitat:KqBedHabitat={
   active:true,pressure:"dry",dry:1,air:0,balanced:0,samples:0,water:0,
   dryNow:true,airNow:false,airIndex:null,structure:62,
   pockets:{water:[0,0,0],worms:[0,0,0],springtails:[0,0,0],woodlice:[0,0,0]},
  };
  expect(getKqBedWaterPanel("bac",true,habitat)).toMatchObject({manual:true,water:0,profile:null,target:null});
  expect(getKqBedWaterPanel("bac",false,habitat,need)).toMatchObject({manual:false,state:"rest",water:0,target:72});
 });
 it("distingue la quantité à verser et la capacité totale",()=>{
  const jar={units:1,litres:6,x:450,remainingMl:4000};
  expect(getKqOllaVolume(jar)).toEqual({stored:4000,capacity:6000,missing:2000});
  expect(getKqOllaVolume({...jar,units:5,remainingMl:12750})?.missing).toBe(17250);
  expect(getKqOllaVolume({...jar,remainingMl:6100})?.missing).toBe(0);
  expect(getKqOllaVolume({...jar,units:0})).toBeNull();
 });
});
