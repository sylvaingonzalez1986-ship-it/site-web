import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import type {KqBedHabitat,KqLivingBed,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import {KqBedMulchPanel} from "./KqBedMulchPanel";
import {KQ_MULCH_LABELS,type KqMulchCode,type KqMulchOption} from "@/lib/kq-bed-mulch";

const rule:KqMulchOption={priceCents:500,collectMinutes:120,days:10,slow:15,matter:3,food:4};
const mulchOptions=Object.fromEntries(Object.keys(KQ_MULCH_LABELS).map(key=>[key,rule])) as Record<KqMulchCode,KqMulchOption>;
const active:KqBedHabitat={active:true,pressure:"none",dry:0,air:0,balanced:0,samples:0,
 water:55,airIndex:58,structure:35,dryNow:false,airNow:false};
const colony={points:0,capacity:3,status:"absent"} as const;
const bare:KqLivingBed={area:1,volumeMl:250000,revision:1,cycles:0,covered:false,springtails:false,careDue:false,
 feedReadyAt:null,reserve:2,colonies:{worms:colony,springtails:colony,recycleSteady:false,fastCompost:false,canRelocate:false,habitat:active}};
const page=(bed:KqLivingBed,startLive=true,minutes=720)=>{
 const living:NonNullable<KqMediumSnapshot["livingSoil"]>={mlPerM2:250000,springtailPriceCents:450,compostFree:0,beds:{bac:bed},
  mulchOptions,mulchDuringCulture:startLive,mulchWorkMinutes:minutes};
 return renderToStaticMarkup(createElement(KqBedMulchPanel,{bed,living,zoneId:"bac",running:true,cash:9000,busy:false,choose:()=>{},refresh:()=>{}}));
};

it("propose le paillage et son coût sur une culture manuelle prise en charge",()=>{
 const html=page(bare);
 expect(html).toMatch(/data-mulch-origin="buy"[^>]*><strong>Acheter et poser/);
 expect(html).not.toMatch(/data-mulch-origin="buy"[^>]*\bdisabled/);
 expect(html).not.toContain("Mettre en réserve sans poser");
 expect(page(bare,false)).not.toContain("Acheter et poser");
});

it("propose le retrait mais maintient les gardes de temps et de couvert historique",()=>{
 const layered:KqLivingBed={...bare,mulch:{code:"leaves",active:true,since:"2026-01-02T00:00:00Z",until:"2026-01-15T00:00:00Z"}};
 expect(page(layered)).toMatch(/data-mulch-remove="true"[^>]*>Retirer le paillage/);
 expect(page(layered,true,0)).toContain("Pas assez de temps de travail");
 expect(page({...bare,covered:true})).not.toContain("Retirer le paillage");
});
