import {expect,it,vi} from "vitest";
import {createNutrientPainter} from "./kq-bed-nutrient-draw";
import type {KqBedNutrientRoute} from "@/lib/kq-bed-nutrient-route";

function canvas(){
 const translate=vi.fn(),fillText=vi.fn();
 const ctx=new Proxy({translate,fillText,createRadialGradient:()=>({addColorStop(){}})},{
  get:(obj,key)=>Reflect.get(obj,key)??(()=>undefined)
 }) as unknown as CanvasRenderingContext2D;
 return {ctx,translate,fillText};
}

it("le fragment suit les mandibules puis reste au sol quand le cloporte repart",()=>{
 const {ctx,translate,fillText}=canvas();
 const route:KqBedNutrientRoute={release:null,absorbed:0,matter:[{id:"woodlice:4",kind:"woodlice"}]};
 const paint=createNutrientPainter();
 function frame(progress:number,x:number,id="woodlice:4"){
  translate.mockClear();
  paint(ctx,{phase:"matter",progress,route,soilTop:125,targets:[],actors:[{id,x,y:130,mouth:{x:x+10,y:129}}]});
  return translate.mock.calls[0]?.[0];
 }
 expect(frame(.1,120,"woodlice:5")).toBeUndefined();
 expect(frame(.2,120)).toBe(130);
 expect(frame(.3,125)).toBe(135);
 expect(frame(.45,133)).toBe(143);
 expect(frame(.98,160)).toBe(143);
 expect(frame(.1,185)).toBe(195);
 expect(fillText).not.toHaveBeenCalled();
});

it("sépare la libération NPK du prélèvement N et attend une racine visible",()=>{
 const {ctx,fillText}=canvas(),paint=createNutrientPainter();
 const route={release:{n:2,p:1,k:2},absorbed:5};
 const inputs={route,progress:1,actors:[],targets:[],soilTop:125};
 paint(ctx,{...inputs,phase:"release"});
 expect(fillText.mock.calls.map(c=>c[0])).toEqual(["N","P","K"]);
 fillText.mockClear();
 paint(ctx,{...inputs,phase:"absorb"});
 expect(fillText).not.toHaveBeenCalled();
 paint(ctx,{...inputs,phase:"absorb",targets:[{x:501,y:250}]});
 expect(fillText.mock.calls).toEqual([["N",501,250.5]]);
});
