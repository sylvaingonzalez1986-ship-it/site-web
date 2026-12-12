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
  it("ne promet pas les bénéfices d’un paillage expiré",()=>{
    const label=read({...bare,mulch:{code:"straw",active:false,since:"2026-01-01",until:"2026-01-10"}});
    expect(label).toContain("Protection terminée");
    expect(label).not.toContain("Freine le plus");
  });
});
