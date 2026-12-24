import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import type {KqBedHabitat,KqLivingBed,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import {getKqBedLitterActivity} from "@/lib/kq-bed-litter-activity";
import {projectBedSpatial} from "@/lib/kq-bed-spatial";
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
const page=(bed:KqLivingBed,startLive=true,minutes=720,options=mulchOptions,leaves=0,cash=9000)=>{
 const living:NonNullable<KqMediumSnapshot["livingSoil"]>={mlPerM2:250000,springtailPriceCents:450,compostFree:0,beds:{bac:bed},
  mulchOptions:options,mulchDuringCulture:startLive,mulchWorkMinutes:minutes,mulchStock:{leaves}};
 return renderToStaticMarkup(createElement(KqBedMulchPanel,{bed,living,zoneId:"bac",running:true,cash,busy:false,choose:()=>{},refresh:()=>{}}));
};

const leaves:KqLivingBed={...bare,mulch:{code:"leaves",active:true,since:"2026-12-10T12:00:00Z",until:"2026-12-20T12:00:00Z"},
 mulchNutrients:{layer:{reactive:true,decomposedPercent:19,released:{n:0,p:0,k:3},remaining:{n:6,p:3,k:4}},returned:{n:0,p:0,k:3}},
 mulchTopUp:{remainingPercent:81,addedPercent:0,percent:19,quantity:.19,units:1,
  offers:{buy:{cents:500,minutes:30},collect:{cents:0,minutes:150},stock:{cents:0,minutes:30}}}};

it("affiche le reliquat des feuilles puis l’ajout, les devis du serveur et le retrait distinct",()=>{
 const html=page(leaves).replace(/\s+/g," ");
 expect(html).toMatch(/role="meter" aria-label="Feuilles mortes".*aria-valuenow="81".*81 % restants.*Compléter le paillage.*19 % d’une couche.*0,19 m².*Acheter 1 m².*5\s€ · 30 min.*0,81 m² à garder en réserve.*0\s€ · 2 h 30.*Retirer le paillage.*Actualiser le bac/);
 expect(html).toContain("Même matière uniquement");
 expect(html).toContain("Aucun nutriment immédiat");
 expect(html).not.toMatch(/Un seul dépôt|Retire l’ancien|Choisir la matière/);
 expect(html).toMatch(/data-mulch-topup-origin="stock"[^>]*disabled.*Stock insuffisant/);
 expect(html).not.toMatch(/data-mulch-topup-origin="buy"[^>]*disabled/);
 const limited=page(leaves,true,30,mulchOptions,.19,499).replace(/\s+/g," ");
 expect(limited).toMatch(/data-mulch-topup-origin="stock".*0,19 m² en réserve.*data-mulch-topup-origin="buy"[^>]*disabled.*Budget insuffisant.*data-mulch-topup-origin="collect"[^>]*disabled.*Temps insuffisant/);
 expect(limited).not.toMatch(/data-mulch-topup-origin="stock"[^>]*disabled/);
});

it("dessine la couverture complétée en conservant la décomposition de la couche initiale",()=>{
 const full:KqLivingBed={...leaves,mulchTopUp:{remainingPercent:100,addedPercent:19,reason:"full"}};
 expect(projectBedSpatial(leaves).decay).toBe(.19);
 expect(projectBedSpatial(full)).toMatchObject({decay:0,remainingPercent:100});
 const html=page(full);
 expect(html).toContain("100 % restants");
 expect(html).toContain("Décomposition de la couche initiale · 19 %");
 expect(html).toContain("Déjà ajouté · 19 %");
 expect(html).toContain("Attends que la décomposition libère de la place");
 expect(html).not.toContain("data-mulch-topup-origin");
 expect(html).toContain("data-mulch-remove");
});

it("explique chaque refus, y compris les anciens relevés et la jute, sans inventer de devis",()=>{
 for(const [bed,label] of [
  [{...leaves,careDue:true},"Remets d’abord le bac"],
  [{...leaves,mulchTopUp:{reason:"limit",remainingPercent:52,addedPercent:100}},"limite pour cette pose"],
  [{...leaves,mulchTopUp:undefined},"Actualise le bac"],
  [{...leaves,mulchTopUp:undefined,mulchNutrients:undefined},"couvert ancien"],
  [{...leaves,mulch:{...leaves.mulch!,active:false}},"La protection est terminée"],
  [{...leaves,mulch:{...leaves.mulch!,code:"jute"},mulchTopUp:null,mulchNutrients:undefined},"toile de jute ne se décompose pas"]
 ] as const){
  const html=page(bed);
  expect(html).toMatch(/data-mulch-topup="true"[^>]*disabled[^>]*aria-describedby/);
  expect(html).toContain(label);
  expect(html).not.toContain("data-mulch-topup-origin");
 }
 expect(page(leaves,false)).toContain("entre deux cultures");
 expect(page({...leaves,mulchTopUp:null,mulchNutrients:undefined})).not.toContain('role="meter"');
});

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

it("affiche les jours de culture sur les offres et conserve la date réelle des poses",()=>{
 expect(page(bare)).toContain("Protection jusqu’à 60 jours de culture");
 expect(page({...bare,colonies:{...bare.colonies!,mulchFast:true}})).toContain("Protection jusqu’à 48 jours de culture");
 const installed=page({...leaves,colonies:{...bare.colonies!,mulchFast:true}});
 expect(installed).toContain("Protection jusqu’au 20");
 expect(installed).not.toContain("48 jours de culture");
});

it("avertit de la rétention avant de couvrir un bac humide ou peu aéré",()=>{
 const preview=(water:number,airIndex:number)=>page({...bare,colonies:{...bare.colonies!,habitat:{...active,water,airIndex}}});
 expect(preview(88,27)).toContain("Air insuffisant.");
 expect(preview(90,31)).toContain("Excès d’eau.");
 expect(preview(89,30)).not.toContain("data-mulch-caution");
 expect(page(leaves)).not.toContain("data-mulch-caution");
});

it("précise qu’un bac au repos ne montre que le dernier relevé",()=>{
 const bed={...bare,colonies:{...bare.colonies!,habitat:{...active,active:false,water:88,airIndex:27}}};
 const living:NonNullable<KqMediumSnapshot["livingSoil"]>={mlPerM2:250000,springtailPriceCents:450,compostFree:0,beds:{bac:bed},
  mulchOptions,mulchDuringCulture:true,mulchWorkMinutes:720};
 const html=renderToStaticMarkup(createElement(KqBedMulchPanel,{bed,living,zoneId:"bac",running:false,cash:9000,busy:false,choose:()=>{},refresh:()=>{}}));
 expect(html).toMatch(/data-mulch-caution.*Dernier relevé.*Air insuffisant/);
});
