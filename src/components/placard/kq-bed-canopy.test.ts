import {describe,expect,it} from "vitest";
import {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";
import type {KqCultureEventKind} from "@/lib/kanab-quest-culture-cycle";
import {KQ_BED_SKY,kqBedCanopyFrame,kqBedCanopyLayout,kqCanopyLeafPoint} from "./kq-bed-canopy";
import {kqCutawayBounds,kqCutawayPreset,kqCutawayScale} from "./kq-bed-cutaway-camera";

const opensAt="2026-12-10T00:00:00.000Z",closesAt="2026-12-10T10:00:00.000Z";
function layer(stage:KqCultureEventKind,h:number){
 const frame=kqBedVisualGrowth(true,{stage,events:[{id:stage,kind:stage,opensAt,closesAt,status:"available"}]},Date.parse(opensAt)+h*3_600_000)!;
 return kqBedCanopyLayout(kqBedCanopyFrame(frame));
}
describe("une coupe de la cime aux racines",()=>{
 it("différencie la plantule, les étages de feuilles et les textures de floraison",()=>{
  const seed=layer("installation",0), sprout=layer("installation",6)!, grow=layer("growth",8)!;
  const first=layer("flowering",3)!, full=layer("maturation",8)!, ripe=layer("harvest",10)!;
  expect(seed).toBeNull();
  expect(sprout.leaves.filter(l=>l.cotyledon)).toHaveLength(2);
  expect(grow.tip.y).toBeLessThan(sprout.tip.y);
  expect(grow.branches.length).toBeGreaterThan(sprout.branches.length);
  expect(grow.buds).toHaveLength(0);
  expect(first.buds.at(-1)?.layers[0].opacity).toBeGreaterThan(0);
  expect(full.buds.length).toBeGreaterThan(3);
  expect(full.buds.at(-1)?.layers[2].opacity).toBeGreaterThan(0);
  expect(ripe.buds.at(-1)?.layers[3].opacity).toBeGreaterThan(.9);
  expect(ripe.tip.y).toBeGreaterThan(KQ_BED_SKY+72);
  expect(ripe.base).toEqual({x:500,y:126});
 });
 it("positionne le PBI sur la géométrie réellement peinte et de façon déterministe",()=>{
  const a=layer("maturation",8)!;
  expect(layer("maturation",8)).toEqual(a);
  for(const leaf of a.leaves){
    expect(kqCanopyLeafPoint(leaf,0)).toEqual(leaf.origin);
    expect(kqCanopyLeafPoint(leaf,.55)).not.toEqual(leaf.origin);
  }
 });
 it.each([[320,640],[390,844],[844,390],[1440,900]])("cadre entièrement la coupe à %i × %i", (width,height)=>{
  const size={width,height},all=kqCutawayPreset("whole",size,true),scale=kqCutawayScale(size)*all.zoom;
  expect(scale*1000).toBeLessThanOrEqual(width+1e-6);
  expect(scale*(520-KQ_BED_SKY)).toBeLessThanOrEqual(height+1e-6);
  expect(all.y).toBe(60);
  const surface=kqCutawayPreset("surface",size,true),soil=kqCutawayPreset("soil",size,true);
  expect(surface.y).toBeGreaterThan(125);
  expect(soil.y).toBe(260);
  expect(kqCutawayBounds({...surface,y:surface.y-120},size,true).y).toBeLessThan(surface.y);
  expect(kqCutawayPreset("surface",size,false)).toEqual({x:500,y:260,zoom:1});
 });
});
