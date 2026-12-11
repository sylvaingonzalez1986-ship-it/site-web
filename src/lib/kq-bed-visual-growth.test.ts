import {describe,expect,it} from "vitest";
import type {KqCultureEventKind} from "./kanab-quest-culture-cycle";
import {kqBedVisualGrowth} from "./kq-bed-visual-growth";
const opensAt="2026-12-11T00:00:00Z",closesAt="2026-12-11T10:00:00Z";
const view=(stage:KqCultureEventKind,h:number)=>kqBedVisualGrowth(true,{stage,events:[{id:stage,kind:stage,opensAt,closesAt,status:"available"}]},Date.parse(opensAt)+h*3_600_000)!;
describe("soil cutaway visual growth",()=>{
 it("shows all seven visual stages without advancing the authoritative stage",()=>{
  expect([view("installation",0),view("installation",6),view("growth",6),view("flowering",0),view("flowering",8),view("maturation",8),view("harvest",4)].map(f=>f.phase)).toEqual([0,1,2,3,4,5,6]);
  expect(view("flowering",90).phase).toBe(4);
  expect(view("installation",-4).phase).toBe(0);
 });
 it("uses the matching texture for first, full, then late flowering",()=>{
  expect(view("flowering",3).blossom(0).map(x=>x.opacity>0)).toEqual([true,false,false,false]);
  expect(view("maturation",8).blossom(0).map(x=>x.opacity>0)).toEqual([false,false,true,false]);
  expect(view("harvest",10).blossom(0)[3].opacity).toBeGreaterThan(.9);
  expect(view("flowering",5).blossom(6)[0].opacity).toBeLessThan(view("flowering",5).blossom(0)[0].opacity);
 });
 it("expands roots and removes the plant after harvest without deleting soil",()=>{
  expect(view("growth",8).primary).toBeGreaterThan(view("installation",4).primary);
  expect(kqBedVisualGrowth(false,undefined,undefined)).toBeNull();
  expect(kqBedVisualGrowth(true,{stage:"harvest",events:[],harvestedAt:closesAt},0)).toBeNull();
 });
});
