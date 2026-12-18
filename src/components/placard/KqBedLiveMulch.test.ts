import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import type {KqBedHabitat,KqLivingBed,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import {getKqBedLitterActivity} from "@/lib/kq-bed-litter-activity";
import {getKqBedNutrientRoute} from "@/lib/kq-bed-nutrient-route";
import {KqBedMulchPanel} from "./KqBedMulchPanel";
import {KQ_MULCH_LABELS,KQ_TERRALBA_SURFACE,getKqMulchQuote,type KqMulchCode,type KqMulchOption} from "@/lib/kq-bed-mulch";

const rule:KqMulchOption={priceCents:500,collectMinutes:120,days:10,slow:15,matter:3,food:4};
const mulchOptions=Object.fromEntries(Object.keys(KQ_MULCH_LABELS).map(key=>[key,rule])) as Record<KqMulchCode,KqMulchOption>;
const active:KqBedHabitat={active:true,pressure:"none",dry:0,air:0,balanced:0,samples:0,
 water:55,airIndex:58,structure:35,dryNow:false,airNow:false};
const colony={points:0,capacity:3,status:"absent"} as const;
const bare:KqLivingBed={area:1,volumeMl:250000,revision:1,cycles:0,covered:false,springtails:false,careDue:false,
 feedReadyAt:null,reserve:2,colonies:{worms:colony,springtails:colony,recycleSteady:false,fastCompost:false,canRelocate:false,habitat:active}};
const page=(bed:KqLivingBed,startLive=true,minutes=720,options=mulchOptions)=>{
 const living:NonNullable<KqMediumSnapshot["livingSoil"]>={mlPerM2:250000,springtailPriceCents:450,compostFree:0,beds:{bac:bed},
  mulchOptions:options,mulchDuringCulture:startLive,mulchWorkMinutes:minutes};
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

it("ne propose les nouveaux dépôts que s’ils sont disponibles côté serveur",()=>{
 const html=page(bare);
 for(const name of ["Compost de cuisine","Fanes du jardin","Marc composté"])expect(html).toContain(name);
 expect(html).toContain('aria-label="Apports de surface"');
 const legacy={...mulchOptions} as Partial<typeof mulchOptions>;
 for(const code of ["kitchen-compost","garden-greens","coffee-compost"] as const)delete legacy[code];
 const older=page(bare,true,720,legacy as typeof mulchOptions);
 expect(older).not.toContain("Compost de cuisine");
 expect(older).toContain("Feuilles mortes");
});

it("explique ce qui est libéré, sans inventer d’absorption ni de restitution pour un couvert non mesuré",()=>{
 const bed:KqLivingBed={...bare,mulch:{code:"leaves",active:true,since:"2026-01-02T00:00:00Z",until:"2026-01-15T00:00:00Z"},
  mulchNutrients:{layer:{reactive:true,decomposedPercent:40,released:{n:2,p:1,k:3},remaining:{n:4,p:2,k:4}},returned:{n:2,p:1,k:3}}};
 const html=page(bed);
 for(const label of ["Feuilles et tiges","Racines et énergie","Gestion de l’eau","Nutriments déjà libérés dans le sol","turricules","Fragmentation par les cloportes non relevée.","Minéraliser","Prélever"])expect(html).toContain(label);
 expect(html).toContain('aria-label="2 points de jeu"');
 expect(html).not.toContain("Absorbés par les cultures");
 expect(page({...bed,mulch:{...bed.mulch!,code:"jute"},mulchNutrients:undefined})).not.toContain("Nutriments déjà libérés dans le sol");
});

it("distingue la matière compostée, les fanes et le marc des effets chiffrés",()=>{
 const samples: Record<"kitchen-compost"|"garden-greens"|"coffee-compost",RegExp>={
  "kitchen-compost":/Les épluchures ont déjà été transformées en compost/,
  "garden-greens":/Les microbes attaquent les tissus verts/,
  "coffee-compost":/pas du marc frais/
 };
 for(const [code,expected] of Object.entries(samples)){
  const bed:KqLivingBed={...bare,mulch:{code:code as KqMulchCode,active:true,since:"2026-01-02T00:00:00Z",until:"2026-01-15T00:00:00Z"},
   mulchNutrients:{layer:{reactive:true,decomposedPercent:0,released:{n:0,p:0,k:0},remaining:{n:4,p:2,k:4}},returned:{n:0,p:0,k:0}}};
  const html=page(bed);
  expect(html).toMatch(expected);
  expect(html).toContain("Qui le transforme ?");
  expect(html).toContain('aria-label="0 points de jeu"');
 }
});

it("présente les quatre vrais formats Terralba et masque une offre au prix incohérent",async()=>{
 const {default:catalog}=await import("@/lib/kq-terralba-shop.json");
 const options={...mulchOptions};
 for(const [code,ref] of Object.entries(KQ_TERRALBA_SURFACE)){
  const variant=catalog.entries.find(entry=>entry.id===ref.entryId)!.variants.find(entry=>entry.id===ref.variantId);
  expect(variant).toMatchObject({label:"100g",regularPriceCents:ref.cents,priceBasis:"selected"});
  options[code as KqMulchCode]={...rule,priceCents:ref.cents,collectMinutes:null};
  expect(getKqMulchQuote(options[code as KqMulchCode],2,"buy")).toEqual({cents:ref.cents*2,minutes:60});
 }
 const html=page(bare,true,720,options);
 for(const label of ["Luzerne en pellets","Ortie en feuille","Prêle coupée","Consoude en pellets"])expect(html).toContain(label);
 const surface=html.match(/<div role="group" aria-label="Apports de surface"[^>]*>[\s\S]*?<\/div>/)?.[0];
 for(const code of ["kitchen-compost",...Object.keys(KQ_TERRALBA_SURFACE)])expect(surface).toContain(`value="${code}"`);
 expect(html).not.toContain("Rayon Terralba");
 expect(page(bare,true,720,{...options,"terralba-comfrey":{...rule,priceCents:50}})).not.toContain("Consoude en pellets");
});

it("distingue taille de colonie et activité selon le même relevé que le trajet",()=>{
 const bed:KqLivingBed={...bare,mulch:{code:"leaves",active:true,since:"2026-01-02T00:00:00Z",until:"2026-01-15T00:00:00Z"},
  mulchNutrients:{layer:{decomposedPercent:40,released:{n:2,p:1,k:3},remaining:{n:4,p:2,k:4}},returned:{n:2,p:1,k:3}}};
 const current=(activity: "fragment"|"refuge"|"litter",observed: "tracked"|"unknown"="tracked"):KqLivingBed=>({...bed,
  colonies:{...bare.colonies!,observation:{woodlice:observed},woodlice:{points:2,capacity:3,status:"steady"},
   habitat:{...active,arthropodLife:{woodlice:{births:0,deaths:0,animals:[{id:7,age:10,health:65,layer:0,stage:"adult",activity}]}}}}});
 for(const [sample,state,label] of [
  [current("fragment"),"fragment","Cloportes : fragmentation relevée."],
  [current("refuge"),"refuge","Cloportes à l’abri."],
  [current("litter"),"not-observed","Fragmentation par les cloportes non relevée."],
  [current("fragment","unknown"),"not-observed","Fragmentation par les cloportes non relevée."]
 ] as const){
  const read=getKqBedLitterActivity(sample);
  expect(read.woodlouseState).toBe(state);
  expect(page(sample)).toContain(label);
  const a={at:1,cover:"same",crop:"crop",released:null,uptake:null,decayed:20};
  const b={...a,at:2,decayed:40,detritivores:read.actors};
  expect(getKqBedNutrientRoute(a,b)?.matter??[]).toEqual(state==="fragment"?[{id:"woodlice:7",kind:"woodlice"}]:[]);
  expect(getKqBedNutrientRoute(a,{...b,decayed:20})).toBeNull();
 }
 expect(getKqBedLitterActivity({...current("fragment"),mulch:{...bed.mulch!,code:"jute"}}).actors).toEqual([]);
});

it("illustre le brassage des épigés sans leur attribuer un effet des collemboles",()=>{
 const bed:KqLivingBed={...bare,mulch:{code:"leaves",active:true,since:"2026-01-02T00:00:00Z",until:"2026-01-15T00:00:00Z"},
  mulchNutrients:{layer:{decomposedPercent:40,released:{n:2,p:1,k:3},remaining:{n:4,p:2,k:4}},returned:{n:2,p:1,k:3}},
  colonies:{...bare.colonies!,worms:{points:3,capacity:4,status:"steady"},mulchFast:true,habitat:{...active,wormLife:{epigeic:{births:0,deaths:0,animals:[{id:2,age:40,health:70,layer:0,stage:"adult"}]}}}}};
 expect(page(bed)).toContain("Vers de surface : brassage illustré.");
 expect(getKqBedLitterActivity(bed).actors).toEqual([{id:"epigeic:2",kind:"worms"}]);
 expect(page({...bed,colonies:{...bed.colonies!,mulchFast:false}})).not.toContain("brassage illustré");
 const boostedBySpringtails={...bed,colonies:{...bed.colonies!,worms:{...bed.colonies!.worms,points:2},springtails:{...bed.colonies!.springtails,points:3}}};
 expect(getKqBedLitterActivity(boostedBySpringtails).actors).toEqual([]);
 expect(page(boostedBySpringtails)).not.toContain("brassage illustré");
 expect(page({...bed,mulchNutrients:{...bed.mulchNutrients!,layer:{...bed.mulchNutrients!.layer!,decomposedPercent:100}}})).toContain("Couvert transformé.");
});
