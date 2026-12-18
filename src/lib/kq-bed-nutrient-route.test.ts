import {describe,expect,it} from "vitest";
import {getKqBedNutrientRoute as route,type KqBedNutrientReading} from "./kq-bed-nutrient-route";
const before:KqBedNutrientReading={at:100,crop:"cycle-a",cover:"comfrey:1",released:{n:6,p:3,k:6},uptake:{at:90,points:0}};
const after:KqBedNutrientReading={...before,at:210,released:{n:8,p:4,k:8},uptake:{at:205,points:5}};
describe("trajectoire des nutriments du bac",()=>{
 it("ne confond pas +2 N libérés avec 5 N prélevés",()=>expect(route(before,after)).toEqual({release:{n:2,p:1,k:2},absorbed:5}));
 it("ignore changement de dépôt mais garde le prélèvement du sol commun",()=>expect(route(before,{...after,cover:"comfrey:2"})).toEqual({release:null,absorbed:5}));
 it("ignore un autre cycle ou un relevé dupliqué",()=>{expect(route(before,{...after,crop:"cycle-b"})).toBeNull();expect(route(after,after)).toBeNull();});
 it("ne transforme ni l’inconnu ni un compteur décroissant en flux",()=>{expect(route(before,{...after,released:null,uptake:null})).toBeNull();expect(route(before,{...after,released:{n:7,p:4,k:5},uptake:null})).toBeNull();});
 it("ne rejoue pas un prélèvement ancien, répété ou futur",()=>{
  for(const at of [89,90,100,211])expect(route(before,{...after,released:before.released,uptake:{at,points:5}})).toBeNull();
 });
 it("ne montre aucune absorption sans culture ni donnée mesurée",()=>{
  expect(route({...before,crop:null},{...after,crop:null})?.absorbed).toBe(0);
  expect(route(before,{...after,uptake:null})?.absorbed).toBe(0);
 });
});

describe("matière organique et auxiliaires",()=>{
 const animals=[{id:"woodlice:1",kind:"woodlice"},{id:"epigeic:2",kind:"worms"}] as const;
 const initial={...before,decayed:5};
 const increased={...after,decayed:16,detritivores:animals};
 it("distingue la litière transportée des points de minéraux, même sans restitution",()=>{
  expect(route(initial,{...increased,released:before.released,uptake:null})).toEqual({release:null,absorbed:0,matter:animals});
 });
 it("n’ajoute pas de rôle animal quand aucune décomposition ne progresse",()=>{
  expect(route(initial,{...increased,decayed:5})?.matter).toBeUndefined();
  expect(route(initial,{...increased,cover:"different"})?.matter).toBeUndefined();
  expect(route(initial,{...increased,detritivores:[]})?.matter).toBeUndefined();
 });
 it("exclut un organisme non autorisé à porter des fragments",()=>{
  expect(route(initial,{...increased,detritivores:[{kind:"worms",id:"anecic:1"}]})?.matter).toBeUndefined();
 });
});

it("anime séparément un apport du même dépôt, sans réattribuer les points d’un dépôt remplacé",()=>{
 const topdress={id:"apport-a",released:{n:2,p:0,k:0},decayed:20};
 const start={...before,topdress};
 const end={...after,topdress:{...topdress,released:{n:4,p:0,k:1},decayed:41}};
 expect(route(start,end)).toMatchObject({release:{n:4,p:1,k:3},includesTopdress:true,absorbed:5});
 expect(route(start,{...end,topdress:{...end.topdress,id:"apport-b"}})).toEqual({release:{n:2,p:1,k:2},absorbed:5});
});
