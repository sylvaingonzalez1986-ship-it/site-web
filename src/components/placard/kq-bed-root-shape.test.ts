import {describe,expect,it} from "vitest";
import {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";
import {kqBedRootGeometry} from "./kq-bed-ecosystem-render";

const opensAt="2026-12-11T00:00:00Z",closesAt="2026-12-11T07:00:00Z";
function seedling(hours:number,seed=314){
  const stage="installation" as const;
  const growth=kqBedVisualGrowth(true,{stage,events:[
    {id:stage,kind:stage,opensAt,closesAt,status:"available"},
  ]},Date.parse(opensAt)+hours*3_600_000)!;
  return kqBedRootGeometry({seed,roots:growth.primary,branches:growth.branch(3,30)});
}

describe("Racines de la coupe Mon bac",()=>{
  it("laisse le bac vide sans plante et dessine une courte radicule à la germination",()=>{
    expect(kqBedRootGeometry({seed:314,roots:0,branches:0}).paths).toEqual([]);
    const {paths,collar}=seedling(0);
    expect(paths).toHaveLength(1);
    expect(paths[0].pts[0]).toBe(collar);
    expect(paths[0].pts.at(-1)!.y-collar.y).toBeLessThan(6);
  });
  it("fait apparaître les latérales après le pivot, plus fin que la tige de la plantule",()=>{
    const early=seedling(2),later=seedling(3.7);
    expect(early.paths).toHaveLength(1);
    const pivot=early.paths[0],older=later.paths.at(-1)!;
    expect(pivot.width).toBeLessThan(2.45);
    expect(pivot.pts.at(-1)!.y-early.collar.y).toBeLessThan(22);
    expect(older.width).toBeLessThan(1.5);
    expect(older.pts.at(-1)!.y-later.collar.y).toBeLessThan(45);
    expect(older.pts.slice(0,pivot.pts.length-1)).toEqual(pivot.pts.slice(0,-1));
    expect(later.paths.length).toBeGreaterThan(1);
    for(const axis of later.paths.slice(0,-1)){
      expect(axis.width).toBeLessThan(older.width);
      expect(older.pts.slice(1,-2)).toContain(axis.pts[0]);
    }
  });
  it("garde les insertions en place pendant la croissance et rattache chaque ramification",()=>{
    for(const seed of [1,314,6200]){
      const young=seedling(5,seed);
      const mature=kqBedRootGeometry({seed,roots:1,branches:1});
      const pivot=mature.paths.at(-1)!;
      expect(pivot.width).toBeGreaterThan(young.paths.at(-1)!.width);
      expect(pivot.pts[0]).toBe(mature.collar);
      const vertices=new Set(mature.paths.flatMap(axis=>axis.pts.slice(1)));
      expect(mature.paths.some(axis=>axis.order===2)).toBe(true);
      expect(mature.paths.slice(0,-1).every(axis=>vertices.has(axis.pts[0]))).toBe(true);
      for(const axis of young.paths){
        const same=mature.paths.find(a=>a.order===axis.order&&a.pts[0].x===axis.pts[0].x&&a.pts[0].y===axis.pts[0].y);
        expect(same?.pts.slice(0,axis.pts.length-1)).toEqual(axis.pts.slice(0,-1));
      }
    }
  });
});
