import {describe,expect,it} from "vitest";
import {getKqBedJournalCounts,describeKqMulchActivity,getKqBedPopulationSummary,getKqBedWormGroupCount,getKqBedWormReadings} from "./kq-bed-observed-population";
import type {KqBedColonies,KqBedHabitat} from "./kq-medium-recipes";

const colony={points:4,capacity:4,status:"steady"} as const;
const population:KqBedColonies={worms:colony,springtails:colony,woodlice:colony,recycleSteady:false,fastCompost:false,canRelocate:false};
const rest:KqBedHabitat={active:false,pressure:"none",dry:0,air:0,balanced:0,samples:0,restSamples:3,water:66,airIndex:73,structure:70,dryNow:false,airNow:false};

describe("Bac vivant — les relevés priment sur les indices",()=>{
 it("ne présente pas des indices résiduels comme des colonies vivantes",()=>{
  expect(getKqBedPopulationSummary({...population,observation:{epigeic:"extinct",endogeic:"extinct",anecic:"extinct",springtails:"extinct",woodlice:"extinct"}},true)).toBe("Colonies éteintes");
  expect(getKqBedPopulationSummary({...population,observation:{woodlice:"unknown"}},true)).toBe("Faune à observer");
  expect(getKqBedPopulationSummary({...population,observation:{woodlice:"extinct",endogeic:"tracked"}},true)).toBe("Faune présente");
 });
 it("distingue la guilde installée des colonies éteintes et suit les anciens bacs",()=>{
  const base={...population,wormGuilds:{epigeic:true,endogeic:true,anecic:true}};
  const waiting={...base,observation:{epigeic:"extinct",endogeic:"introduced",anecic:"absent"} as const};
  expect(getKqBedWormGroupCount(waiting)).toBe(1);
  expect(getKqBedPopulationSummary(waiting,false)).toBe("Premier relevé en attente");
  expect(getKqBedWormGroupCount(base)).toBe(3);
  expect(getKqBedPopulationSummary(base,true)).toBe("En équilibre");
 });
 it("ne promet ni arrêt du paillage sans culture ni activité sans relevé",()=>{
  expect(describeKqMulchActivity(rest,34)).toContain("continuer au repos");
  expect(describeKqMulchActivity({...rest,dryNow:true},34)).toContain("Sol sec");
  expect(describeKqMulchActivity({...rest,airNow:true},34)).toContain("ralentit");
  expect(describeKqMulchActivity(undefined,0)).toContain("Pas de relevé");
  expect(describeKqMulchActivity(undefined,100)).toBe("Décomposition terminée.");
 });
});

it("compte les vers suivis, pas les points, et distingue absence, attente et extinction", () => {
 const animal = {id:1,age:10,health:70,layer:0,stage:"juvenile"} as const;
 const life = {animals:[animal,{...animal,id:2}],births:2,deaths:0};
 const habitat = {...rest,wormLife:{epigeic:life,endogeic:life,anecic:life}};
 const observed = getKqBedWormReadings({...population,habitat,observation:{epigeic:"tracked",endogeic:"unknown",anecic:"extinct"}});
 expect(observed.map(x=>x.count)).toEqual([2,null,0]);
 expect(observed.map(x=>x.label)).toEqual(["2 suivis","Aucun relevé","0 · Colonie éteinte"]);
 const incomplete = getKqBedWormReadings({...population,observation:{epigeic:"tracked",endogeic:"introduced",anecic:"absent"}});
 expect(incomplete.map(x=>x.count)).toEqual([null,null,null]);
 expect(incomplete.map(x=>x.label)).toEqual(["Aucun relevé","Relevé en attente","Absents"]);
});

it("ne transforme pas un déplacement volontaire en extinction",()=>{
 const settled:KqBedColonies={...population,observation:{epigeic:"vacated",woodlice:"vacated"}};
 expect(getKqBedPopulationSummary(settled,true)).toBe("Habitants déplacés");
 expect(getKqBedWormGroupCount(settled)).toBe(0);
 expect(getKqBedWormReadings(settled)[0]).toMatchObject({guild:"epigeic",count:0,label:"0 · Déplacés hors du bac"});
});

it("ne compare que les comptages confirmés dans le journal, y compris les zéros connus",()=>{
 const animal={id:1,age:10,health:70,layer:0,stage:"juvenile",activity:"refuge"} as const;
 const life={animals:[animal],births:1,deaths:0};
 const habitat={...rest,wormLife:{epigeic:life,endogeic:life,anecic:life},
  arthropodLife:{springtails:life,woodlice:life}};
 const base={...population,habitat};
 expect(getKqBedJournalCounts(base)).toEqual({worms:3,springtails:1,woodlice:1});
 expect(getKqBedJournalCounts({...base,observation:{endogeic:"unknown",springtails:"introduced",woodlice:"absent"}}))
  .toStrictEqual({worms:undefined,springtails:undefined,woodlice:undefined});
 expect(getKqBedJournalCounts({...base,observation:{endogeic:"vacated",springtails:"extinct",woodlice:"tracked"}}))
  .toEqual({worms:2,springtails:0,woodlice:1});
});
