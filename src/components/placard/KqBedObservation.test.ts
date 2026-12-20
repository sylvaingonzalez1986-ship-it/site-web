import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe, expect, it} from "vitest";
import type {KqLivingBed,KqBedHabitat} from "@/lib/kq-medium-recipes";
import {KqBedAquarium} from "./KqBedAquarium";

const bare = {area:1, volumeMl:250000, revision:1, cycles:1, covered:false, springtails:false, careDue:false, feedReadyAt:null, reserve:2};
const colony = {points:3,capacity:4,status:"steady"} as const;
const habitat:KqBedHabitat={active:true,pressure:"none",dry:0,air:0,balanced:0,samples:1,water:55,airIndex:58,structure:35,dryNow:false,airNow:false};
const observed=(values:Partial<KqBedHabitat>):KqLivingBed=>({...bare,colonies:{
  worms:colony,springtails:{points:0,capacity:1,status:"absent"},canRelocate:false,fastCompost:false,recycleSteady:false,
  habitat:{...habitat,...values},
}});
const read=(bed:KqLivingBed,running=true)=>renderToStaticMarkup(createElement(KqBedAquarium,{bed,running,stage:"Croissance"})).split("<figcaption")[1];

describe("Lecture de la coupe",()=>{
  it("n’ajoute pas le bonus une seconde fois, même au plafond",()=>{
    const label=read(observed({airIndex:100,wormAirBonus:6}));
    expect(label).toContain("100/100");
    expect(label).toContain("+6 pts");
    expect(label).not.toContain("106/100");
    expect(read(observed({wormAirBonus:0}))).toContain("pas de bonus");
  });
  it("distingue l’absence de relevé d’un bonus nul et ignore l’ancien cycle",()=>{
    expect(read(observed({}))).not.toContain("bonus");
    const last=read(observed({active:false,wormAirBonus:3}),false);
    expect(last).not.toContain("58/100");
    expect(last).not.toContain("+3 pts");
    expect(read(bare)).not.toContain("Air aux racines");
    expect(read({...bare,careDue:true})).not.toContain("introduire des vers");
  });
  it("dessine uniquement les couches enregistrées, même sans ver visible",()=>{
    const bed=observed({galleries:{top:8,mid:5,deep:0}});
    bed.colonies!.worms={...colony,points:0,status:"absent"};
    const svg=renderToStaticMarkup(createElement(KqBedAquarium,{bed,running:true}));
    expect(svg).toContain('data-gallery-layer="top" data-gallery-depth="8"');
    expect(svg).toContain('data-gallery-layer="mid" data-gallery-depth="5"');
    expect(svg).not.toContain('data-gallery-layer="deep"');
  });
  it("montre moins de fragments quand le vrai bilan du paillage avance",()=>{
    const fragments=(decomposedPercent:number,reactive=true,addedPercent=0)=> {
      const bed=observed({});
      bed.mulch={code:"leaves",active:true,since:"2026-01-01",until:"2026-01-10"};
      bed.mulchNutrients={returned:{n:0,p:0,k:0},layer:{reactive,decomposedPercent,
        released:{n:0,p:0,k:0},remaining:{n:1,p:1,k:1}}};
      if(addedPercent)bed.mulchTopUp={remainingPercent:100,addedPercent,reason:"full"};
      return (renderToStaticMarkup(createElement(KqBedAquarium,{bed,running:true})).match(/data-mulch-fragment/g)??[]).length;
    };
    expect(fragments(0)).toBe(117);
    expect(fragments(50)).toBeLessThan(117);
    expect(fragments(50,true,50)).toBe(117);
    expect(fragments(100)).toBe(0);
    expect(fragments(100,false)).toBe(117);
  });
  it("ne promet pas les bénéfices d’un paillage expiré",()=>{
    const label=read({...bare,mulch:{code:"straw",active:false,since:"2026-01-01",until:"2026-01-10"}});
    expect(label).toContain("Protection terminée");
    expect(label).not.toContain("Freine le plus");
  });
});

it("place les cloportes et collemboles dans la couche calculée et masque une colonie retirée",()=>{
 const svg=(top:boolean,removed=false)=>{
  const points=[3,0,0] as const, lower=[0,0,3] as const;
  const bed=observed({pockets:{water:[72,58,50],worms:lower,
   springtails:top?points:lower,woodlice:top?points:lower}});
  bed.colonies!.springtails=colony;
  bed.colonies!.woodlice=removed?{...colony,points:0,status:"absent"}:colony;
  return renderToStaticMarkup(createElement(KqBedAquarium,{bed,running:true}));
 };
 expect(svg(true)).toContain('data-pocket-water="72,58,50"');
 expect(svg(true)).toMatch(/data-live-woodlice[^>]*><g data-fauna-layer="0"/);
 expect(svg(false)).toMatch(/data-live-woodlice[^>]*><g data-fauna-layer="2"/);
 expect(svg(true,true)).not.toContain("data-live-woodlice");
});

it("rend les trois catégories de vers issues du relevé par couche",()=>{
 const bed=observed({galleries:{top:8,mid:5,deep:3},pockets:{water:[72,63,60],worms:[3,3,3],
  springtails:[0,0,0],woodlice:[0,0,0],wormLayers:{epigeic:[3,0,0],endogeic:[0,3,0],anecic:[0,0,3]}}});
 bed.colonies!.wormGuilds={epigeic:true,endogeic:true,anecic:true};
 const svg=renderToStaticMarkup(createElement(KqBedAquarium,{bed,running:true}));
 expect(svg).toContain('data-worm-guild="epigeic" data-fauna-layer="0"');
 expect(svg).toContain('data-worm-guild="endogeic" data-fauna-layer="1"');
 expect(svg).toContain('data-worm-guild="anecic" data-fauna-layer="2"');
});

it("rend une cible distincte par individu vivant et ne redessine pas une colonie éteinte",()=>{
 const bed=observed({wormLife:{
  epigeic:{animals:[{id:7,age:3,health:68,layer:0,stage:"juvenile"}],births:5,deaths:6},
  endogeic:{animals:[],births:0,deaths:2},
 }});
 const svg=renderToStaticMarkup(createElement(KqBedAquarium,{bed,running:true}));
 expect(svg).toMatch(/role="button" tabindex="0" aria-label="Épigés, ver 7" aria-pressed="false" data-worm-id="7"/);
 expect(svg).not.toContain('data-worm-guild="endogeic"');
 expect(svg).not.toContain('data-live-cocoon');
});

it("rend les individus du relevé et non d’anciens points agrégés",()=>{
 const bed=observed({arthropodLife:{
  springtails:{animals:[{id:12,age:3,health:68,layer:1,stage:"juvenile",activity:"refuge"}],births:10,deaths:11},
  woodlice:{animals:[],births:0,deaths:2},
 }});
 bed.colonies!.woodlice=colony;
 const svg=renderToStaticMarkup(createElement(KqBedAquarium,{bed,running:true}));
 expect(svg).toMatch(/data-fauna-layer="1"[^>]*data-arthropod-id="12" role="button" tabindex="0" aria-pressed="false" aria-label="Collembole nº 12"/);
 expect(svg).not.toContain("data-live-woodlice");
});

it("dessine le réseau de mycélium seulement dans les couches colonisées",()=>{
 const bed=observed({mycelium:[12,5,0]});
 const svg=renderToStaticMarkup(createElement(KqBedAquarium,{bed,running:true}));
 expect(svg).toContain('data-mycelium-layer="0" data-mycelium-colonized="12"');
 expect(svg).toContain('data-mycelium-layer="1" data-mycelium-colonized="5"');
 expect(svg).not.toContain('data-mycelium-layer="2"');
 expect(renderToStaticMarkup(createElement(KqBedAquarium,{bed:observed({mycelium:[0,0,0]}),running:true}))).not.toContain('data-mycelium-layer');
});
