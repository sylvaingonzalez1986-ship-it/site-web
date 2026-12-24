import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import type {KqLivingBed,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import {KqBedMulchPanel} from "./KqBedMulchPanel";
import {KQ_MULCH_LABELS,type KqMulchCode,type KqMulchOption} from "@/lib/kq-bed-mulch";

const rule:KqMulchOption={priceCents:500,collectMinutes:120,days:10,slow:12,matter:2,food:2,nutrients:{n:6,p:3,k:4}};
const mulchOptions=Object.fromEntries(Object.keys(KQ_MULCH_LABELS).map(key=>[key,rule])) as Record<KqMulchCode,KqMulchOption>;
const bare:KqLivingBed={area:1,volumeMl:250000,revision:1,cycles:0,covered:false,springtails:false,careDue:false,feedReadyAt:null,reserve:2};
const html=(bed:KqLivingBed,available=true,cash=10000)=>{
 const living:NonNullable<KqMediumSnapshot["livingSoil"]>={mlPerM2:250000,springtailPriceCents:450,compostFree:0,beds:{bac:bed},
  mulchOptions,mulchMixAvailable:available,mulchWorkMinutes:720,mulchStock:{leaves:0.5,straw:0.5}};
 return renderToStaticMarkup(createElement(KqBedMulchPanel,{bed,living,zoneId:"bac",running:false,cash,busy:false,choose:()=>{},refresh:()=>{}}));
}
it("presents the gated mix chooser with coverage, cost, game time and fractional stock leftovers",()=>{
 expect(html(bare)).toContain("Créer un mélange · 100 % de la surface");
 expect(html(bare)).toMatch(/50 \/ 50.*Feuilles.*50 %.*0,5 m².*Paille.*50 %.*0,5 m²/);
 expect(html(bare)).toMatch(/10\s€ · 1 h.*0,5 m² restant en stock/);
 expect(html(bare,false)).not.toContain("Créer un mélange");
 expect(html(bare,true,99)).toContain("Budget insuffisant");
 expect(html({...bare,careDue:true})).not.toContain("Créer un mélange");
});
it("restores both materials and explains why mixed topups are unavailable",()=>{
 const bed:KqLivingBed={...bare,mulch:{code:"leaves",mix:{a:"leaves",b:"straw",pct:50,food:2,slow:12,seconds:1000},
  active:true,since:"2026-12-10T12:00:00Z",until:"2026-12-20T12:00:00Z"},
  mulchNutrients:{layer:{reactive:true,decomposedPercent:25,released:{n:0,p:0,k:1},remaining:{n:4,p:2,k:3}},returned:{n:0,p:0,k:1}},
  mulchTopUp:{remainingPercent:75,addedPercent:0,reason:"mixed"}};
 const result=html(bed);
 expect(result).toContain("50 % Feuilles · 50 % Paille");
 expect(result).toContain("Un mélange est une seule couche.");
 expect(result).not.toContain("Même matière uniquement");
 expect(result).not.toContain("Créer un mélange");
});
