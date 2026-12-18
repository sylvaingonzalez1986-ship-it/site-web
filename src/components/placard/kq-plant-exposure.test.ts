import {describe,expect,it} from "vitest";
import {defoliate,exposure,initialStudy,orient,section,type Study} from "./kq-four-study";
import {lightChanges,plantLightSites,shadeSources} from "./kq-plant-markers";
import {nodeRows,tipRows} from "./kq-plant-presentation";

const start=orient(orient({...initialStudy(),stage:3},"2",54*Math.PI/180),"3",-Math.PI/3);
const high=section(start,"1",1);
const both=section(high,"0",0);
const withoutRight=defoliate(both,"1@1");
const clear=defoliate(withoutRight,"1@0");
const sites=(s:Study)=>plantLightSites(exposure(s));
const read=(s:Study)=>sites(s).find(t=>t.id==="n:1#1/-1")!;

describe("Exposition du bourgeon 2G² au relevé 2",()=>{
 it("signale un nouvel obstacle même si aucun rayon supplémentaire ne passe",()=>{
  expect(read(start).label).toBe("Bourgeon 2G²");
  expect(shadeSources(read(start))).toEqual([{id:"1@3",count:5}]);
  expect(shadeSources(read(high))).toEqual([{id:"1@1",count:5}]);
  expect(shadeSources(read(both))).toEqual([{id:"1@1",count:5}]);
  expect(exposure(both).capture.toFixed(2)).toBe("0.84");
  expect(sites(both)).toHaveLength(22);
  expect(lightChanges(sites(start),sites(both))).toEqual({removed:5,brighter:0,darker:0});
  expect(read(section(section(start,"0",0),"1",1))).toEqual(read(both));
 });
 it("distingue la feuille qui bloque les rayons de sa voisine, sans modifier le témoin",()=>{
  expect(read(defoliate(both,"1@0")).direct).toBe(0);
  expect([both,withoutRight,clear].map(s=>read(s).direct)).toEqual([0,.8,1]);
  expect(shadeSources(read(withoutRight))).toEqual([{id:"1@0",count:1}]);
  expect(shadeSources(read(clear))).toEqual([]);
  expect(both.wound).toBeLessThan(withoutRight.wound);
  expect(exposure(withoutRight).capture).toBeLessThan(exposure(both).capture);
  expect(both.removed).toEqual([]);
 });
 it("laisse passer un rayon après rotation sans enlever de feuille",()=>{
  const bent=orient(both,"1",Math.PI/6);
  expect(read(bent).direct).toBe(.2);
  expect(bent.wound).toBe(both.wound);
  expect(bent.removed).toEqual(both.removed);
 });
 it("montre le même direct dans les tableaux et sur les disques",()=>{
  for(const s of [start,both,withoutRight,clear]){
   const e=exposure(s);
   const row=nodeRows(e,e).find(row=>row[0]==="2G²");
   expect(row?.[2]).toBe(Math.round(read(s).direct*100)+" %");
   for(const [i,t] of e.tips.entries()){
    expect(tipRows(e,e)[i][1].split(" ").slice(1).join(" ")).toBe(Math.round(t.direct*100)+" %");
   }
  }
  expect(nodeRows(exposure(both),exposure(withoutRight)).find(r=>r[0]==="2G²")?.[2]).toBe("0 % → 80 %");
 });
 it("ne conseille aucun retrait en cas de panne",()=>{
  const dark=read({...both,lamp:"off"});
  expect(dark.direct).toBe(0);
  expect(shadeSources(dark)).toEqual([]);
 });
});
