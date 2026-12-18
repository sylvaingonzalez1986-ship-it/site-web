import {describe,expect,it} from "vitest";
import {getKqBedRootDiagnosis} from "./kq-bed-root-diagnosis";
import type {KqLivingBed,KqBedHabitat} from "./kq-medium-recipes";

function bed(water:readonly [number,number,number]|null, airIndex:number|null=61, airNow=false):KqLivingBed{
 const habitat:KqBedHabitat={active:true,pressure:"none",dry:0,air:0,balanced:0,samples:1,water:65,
  airIndex,structure:62,dryNow:false,airNow,pockets:water?{water,worms:[0,0,0],springtails:[0,0,0],woodlice:[0,0,0]}:null};
 return {area:1,volumeMl:250000,revision:1,cycles:1,covered:true,springtails:false,careDue:false,feedReadyAt:null,
  reserve:2,nitrogen:{released:8,available:5,absorbed:3,tracking:true,lastSaved:false,threshold:12},colonies:{
   worms:{points:0,status:"absent",capacity:4},springtails:{points:0,status:"absent",capacity:4},
   recycleSteady:false,fastCompost:false,canRelocate:false,habitat,
  }};
}
describe("lecture de la zone racinaire, sans second moteur de nutrition",()=>{
 it("détecte une surface sèche malgré un fond humide, puis pondère autrement en floraison",()=>{
  const b=bed([25,48,90]);
  expect(getKqBedRootDiagnosis(b,{phase:1,label:"Plantule"})).toMatchObject({condition:"dry",water:25});
  expect(getKqBedRootDiagnosis(b,{phase:2,label:"Croissance"})).toMatchObject({condition:"dry",water:34});
  expect(getKqBedRootDiagnosis(b,{phase:4,label:"Floraison"})).toMatchObject({condition:"observed",water:47});
 });
 it("distingue eau et air, sans attribuer le signe à un élément",()=>{
  expect(getKqBedRootDiagnosis(bed([20,34,41],22,true),{phase:2,label:"Croissance"})).toMatchObject({condition:"mixed",air:22});
  expect(getKqBedRootDiagnosis(bed([70,75,60],22,true),{phase:2,label:"Croissance"})).toMatchObject({condition:"air"});
 });
 it("ne comble pas un relevé manquant, même avec une moyenne connue",()=>{
  expect(getKqBedRootDiagnosis(bed(null),{phase:2,label:"Croissance"})).toMatchObject({condition:"unknown",water:null});
  const noHistory=bed([65,64,69]);
  noHistory.colonies!.habitat!.samples=0;
  expect(getKqBedRootDiagnosis(noHistory,{phase:2,label:"Croissance"})?.water).toBeNull();
  expect(getKqBedRootDiagnosis(bed([65,64,69]),null)).toBeNull();
  expect(getKqBedRootDiagnosis(noHistory,{phase:0,label:"Germination"})).toBeNull();
 });
 it("lit le compte connu pour la récolte sans le débiter et sans inventer de besoin NPK",()=>{
  const b=bed([65,58,66]), frozen=JSON.stringify(b),growth={phase:3,label:"Premières fleurs"};
  const r=getKqBedRootDiagnosis(b,growth);
  expect(r?.mulchGoal).toEqual({available:5,target:12,staged:true});
  expect(getKqBedRootDiagnosis(b,growth)).toEqual(r);
  expect(JSON.stringify(b)).toBe(frozen);
 });
});
