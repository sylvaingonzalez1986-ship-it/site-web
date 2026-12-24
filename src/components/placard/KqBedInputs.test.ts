import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import type {KqBedMixProfile,KqLivingBed,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import {KqBedMixResults} from "./KqBedMixComparison";
import {KqBedTopdressPanel} from "./KqBedTopdressPanel";

const profile:KqBedMixProfile={
 holding:51,air:49,dryRate:99,rootStress:0,reserve:3,excess:0,scores:{fast:62,balanced:97,wet:49}
};
it("prévisualise les stocks du devis et ne les invente pas sur l’ancien format",()=>{
 const render=(p:KqBedMixProfile)=>renderToStaticMarkup(createElement(KqBedMixResults,{profile:p}));
 expect(render(profile)).not.toContain("Disponibles au départ");
 const html=render({...profile,minerals:{available:{n:21,p:10,k:17,mg:7},slow:{n:26,p:13,k:22,mg:9}}});
 expect(html).toMatch(/Disponibles au départ.*N 21 · P 10.*K 17 · Mg 7/);
 expect(html).toMatch(/Libération lente.*N 26 · P 13.*K 22 · Mg 9/);
 expect(html).toMatch(/Entretien du bac.*3\/4/);
});

const bed:KqLivingBed={area:1,volumeMl:250000,revision:1,cycles:0,covered:false,springtails:false,careDue:false,
 feedReadyAt:null,reserve:2};
const options={
 "garden-greens":{days:8,releaseShape:.65,priceCents:null,collectMinutes:45,matter:1,slow:6,food:2,nutrients:{n:5,p:2,k:6}},
 "kitchen-compost":{days:14,releaseShape:.9,priceCents:650,collectMinutes:60,matter:3,slow:7,food:2,nutrients:{n:8,p:6,k:7}},
};
const living:NonNullable<KqMediumSnapshot["livingSoil"]>={
 mlPerM2:250000,springtailPriceCents:450,compostFree:0,beds:{bac:bed},mulchWorkMinutes:720,topdressAvailable:true,
 mulchOptions:options as NonNullable<KqMediumSnapshot["livingSoil"]>["mulchOptions"],
};
const colony={points:0,capacity:3,status:"absent"} as const;
const measured:KqLivingBed={...bed,colonies:{worms:colony,springtails:colony,recycleSteady:false,
 fastCompost:false,canRelocate:false,habitat:{active:true,pressure:"none",dry:0,air:0,balanced:0,samples:1,
 water:65,airIndex:50,structure:50,dryNow:false,airNow:false,
 pockets:{water:[65,65,65],worms:[0,0,0],springtails:[0,0,0],woodlice:[0,0,0]}}}};
const render=(daysToReading?:number|null,b=measured)=>renderToStaticMarkup(createElement(KqBedTopdressPanel,{
 bed:b,living,zoneId:"bac",cash:2000,blocked:false,next:"surface",focus:{mineral:"p",missing:2},
 daysToReading,choose:()=>{},
}));
it("différencie l’apport avant bilan du total futur et retire la recommandation sans prochaine échéance",()=>{
 expect(render(33)).toMatch(/Au bilan · N 2 · P 2 · K 3 au mieux.*Total · N 8 · P 6 · K 7.*Emplacement occupé 84 j min.*data-bed-topdress-recommended/);
 for(const d of [null,undefined,0])expect(render(d)).not.toContain("data-bed-topdress-recommended");
 expect(render(null)).toContain("prochain cycle");
 expect(render()).toContain("inconnue");
});
it("sépare la part libérée du reste et empêche un second dépôt tant qu’il reste une couche",()=>{
 const html=render(33,{...bed,topdress:{code:"kitchen-compost",since:"2026-07-01T00:00:00Z",
  layer:{decomposedPercent:40,released:{n:2,p:2,k:3},remaining:{n:6,p:4,k:4}}}});
 expect(html).toMatch(/Libérés · N 2 · P 2 · K 3.*Encore à libérer · N 6 · P 4 · K 4/);
 expect(html).not.toContain("data-bed-topdress-action");
});
it("annonce la projection prudente sans mesure de surface",()=>{
 const html=render(33,bed);
 expect(html).toContain("Surface non mesurée");
 expect(html).toContain("Aucun point N/P/K prévu à ce rythme.");
 expect(html).not.toContain("data-bed-topdress-recommended");
});
