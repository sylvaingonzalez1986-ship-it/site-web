import {describe,expect,it} from "vitest";
import {getKqBedAirPanel} from "./kq-bed-air-panel";
import type {KqBedHabitat,KqLivingBed} from "./kq-medium-recipes";

function bed(change:Partial<KqBedHabitat>={}):KqLivingBed{
 return {
  area:1,volumeMl:250000,revision:1,cycles:1,covered:true,springtails:false,careDue:false,feedReadyAt:null,reserve:4,
  mix:{base:195,dosage:{structure:30,compost:20,verm:5,biochar:0},
   profile:{air:59,holding:47,dryRate:104,rootStress:0,reserve:4,excess:0,scores:{fast:44,balanced:85,wet:56}}},
  colonies:{
   worms:{points:1,status:"steady",capacity:4},springtails:{points:0,status:"absent",capacity:4},
   recycleSteady:false,fastCompost:false,canRelocate:false,
   habitat:{active:true,pressure:"none",dry:0,air:0,balanced:1,samples:4,dryNow:false,airNow:false,
    structure:59,water:62,airIndex:61,wormAirBonus:2,galleries:{top:12,mid:8,deep:4},...change},
  },
 };
}

describe("Aération du bac",()=>{
 it("sépare le bilan du serveur des quatre essais et ne modifie pas la partie",()=>{
  const b=bed(),snapshot=structuredClone(b);
  const model=getKqBedAirPanel(b);
  expect(model).toMatchObject({score:61,base:59,bonus:2,water:62,loss:0,galleries:[12,8,4]});
  expect(model.scenarios).toEqual([
   {water:62,base:59,loss:0,bonus:2,score:61},
   {water:75,base:59,loss:15,bonus:2,score:46},
   {water:89,base:59,loss:36,bonus:2,score:25},
   {water:95,base:59,loss:45,bonus:0,score:14},
  ]);
  expect(getKqBedAirPanel(b)).toEqual(model);
  expect(b).toEqual(snapshot);
 });

 it("conserve l’indice publié et utilise l’eau exacte avant arrondi de la perte",()=>{
  const b=bed({air:2,water:66,waterExact:65.6,airIndex:60});
  expect(getKqBedAirPanel(b)).toMatchObject({score:60,water:65.6,loss:1,bonus:2});
  expect(getKqBedAirPanel(bed({air:2,airIndex:49})).score).toBe(49);
 });

 it("applique les seuils SQL à 42, 65 et 90 et ne compte que les tranches complètes de 12",()=>{
  const b=bed({galleries:{top:12,mid:8,deep:3}});
  const {scenarios}=getKqBedAirPanel(b,[41.99,42,65,66,89.99,90]);
  expect(scenarios.map(s=>s.bonus)).toEqual([0,1,1,1,1,0]);
  expect(scenarios.map(s=>s.loss)).toEqual([0,0,0,2,37,38]);
 });

 it("plafonne la perte au mélange avant d’ajouter jusqu’à six points de galeries",()=>{
  const b=bed({structure:10,galleries:{top:24,mid:24,deep:24},water:89,airIndex:6,wormAirBonus:6});
  const model=getKqBedAirPanel(b,[89,100]);
  expect(model).toMatchObject({base:10,score:6,loss:10,bonus:6});
  expect(model.scenarios.map(s=>s.score)).toEqual([6,0]);
 });

 it("préserve le dernier indice au repos et distingue les données absentes des zéros",()=>{
  const resting=bed({active:false,restSamples:1,airIndex:0,water:100,structure:10,wormAirBonus:null});
  expect(getKqBedAirPanel(resting)).toMatchObject({score:0,water:100,bonus:null});
  const legacy=bed({galleries:null});
  expect(getKqBedAirPanel(legacy)).toMatchObject({score:61,bonus:2,galleries:null,scenarios:[]});
  const empty=bed({airIndex:null,water:null,wormAirBonus:null,galleries:{top:0,mid:0,deep:0}});
  expect(getKqBedAirPanel(empty)).toMatchObject({score:null,water:null,loss:null,bonus:null,galleries:[0,0,0]});
  expect(getKqBedAirPanel(empty).scenarios[0].bonus).toBe(0);
 });

 it("ignore les mesures hors plage et les profondeurs invalides",()=>{
  const b=bed({water:101,airIndex:NaN,wormAirBonus:-1,galleries:{top:25,mid:0,deep:0}});
  expect(getKqBedAirPanel(b)).toMatchObject({score:null,water:null,loss:null,bonus:null,galleries:null,scenarios:[]});
 });

 it("affiche les quantités de toute la surface en gardant le biochar en grammes",()=>{
  const b=bed();
  b.area=3;
  b.volumeMl=750000;
  b.mix!.base=194.995;
  b.mix!.dosage.biochar=1;
  expect(getKqBedAirPanel(b).ingredients.map(p=>[p.key,p.amount,p.unit])).toEqual([
   ["base",584.985,"L"],["structure",90,"L"],["compost",60,"L"],["verm",15,"L"],["biochar",3,"g"],
  ]);
 });

 it("lit le profil avant le premier relevé et reconnaît le terreau seul des anciens bacs",()=>{
  const b=bed();
  delete b.colonies;
  expect(getKqBedAirPanel(b)).toMatchObject({base:59,score:null,water:null,bonus:null,scenarios:[]});
  expect(getKqBedAirPanel(b).ingredients).toHaveLength(4);
  b.mix=null;
  expect(getKqBedAirPanel(b)).toMatchObject({base:50,score:null,ingredients:[{key:"base",amount:250,unit:"L"}]});
  delete b.mix;
  expect(getKqBedAirPanel(b)).toMatchObject({base:null,score:null,ingredients:[]});
 });
});
