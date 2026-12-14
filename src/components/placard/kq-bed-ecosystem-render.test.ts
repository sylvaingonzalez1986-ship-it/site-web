import {describe,expect,it} from "vitest";
import {kqBedLayerAt,kqBedWormSample} from "./kq-bed-ecosystem-render";

describe("Identités et couches de la coupe Canvas",()=>{
 const groups=["epigeic","endogeic","anecic"];
 const full=groups.flatMap(g=>Array.from({length:6},(_,i)=>g+":"+(i+1)));
 it("répartit les six places entre les groupes, sans modifier la population",()=>{
  const ids=Object.freeze([...full]);
  const sample=kqBedWormSample(ids);
  expect(sample).toEqual(["epigeic:1","endogeic:1","anecic:1","epigeic:2","endogeic:2","anecic:2"]);
  expect(kqBedWormSample(ids,"anecic:6")).toEqual([...sample.slice(0,5),"anecic:6"]);
  expect(kqBedWormSample(ids,"anecic:42")).toEqual(sample);
  expect(kqBedWormSample(ids,"springtails:3")).toEqual(sample);
  expect(ids).toEqual(full);
 });
 it("retrouve le septième ver au premier renouvellement et ne ressuscite aucun disparu",()=>{
  const seven=full.filter(id=>id.endsWith(":1")||id.endsWith(":2")||id==="epigeic:3");
  for(const id of seven){
   const sample=kqBedWormSample(seven,id);
   expect(new Set(sample).size).toBe(6);
   expect(sample).toContain(id);
  }
  expect(kqBedWormSample([],"anecic:2")).toEqual([]);
  expect(kqBedWormSample(["endogeic:4"],"anecic:2")).toEqual(["endogeic:4"]);
 });
 it("réutilise les frontières du geste sur les trois niveaux",()=>{
  expect([124,125,256,257,388,389,519,520].map(kqBedLayerAt)).toEqual([0,0,0,1,1,2,2,2]);
 });
});
