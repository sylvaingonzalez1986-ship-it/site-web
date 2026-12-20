import {describe,expect,it} from "vitest";
import {compareKqBedTimelineCheckpoint,describeKqBedTimelineEvent,getKqBedTimelineEvents,getKqBedWaterPassage} from "./kq-bed-timeline-reading";

describe("Journal du bac : faits datés et différences observées",()=>{
 it("affiche les derniers événements fiables, sans créer d’histoire locale",()=>{
  const events=Array.from({length:20},(_,i)=>({kind:"water" as const,at:new Date(Date.UTC(2026,11,i+1)).toISOString(),water:i}));
  expect(getKqBedTimelineEvents({events:[...events,{kind:"sow",at:"inconnue"}]})).toHaveLength(16);
  expect(getKqBedTimelineEvents({events})[0].water).toBe(19);
  expect(getKqBedTimelineEvents(undefined)).toEqual([]);
  expect(describeKqBedTimelineEvent({kind:"mulch",at:events[0].at,detail:"leaves"})).toContain("Feuilles");
  const topUp={kind:"mulch-topup" as const,at:events[0].at,detail:"leaves"};
  expect(getKqBedTimelineEvents({events:[topUp]})).toEqual([topUp]);
  expect(describeKqBedTimelineEvent(topUp)).toBe("Paillage complété · Feuilles mortes");
 });
 it("ne transforme pas un reçu de prévention en diagnostic d’espèce",()=>{
  const text=describeKqBedTimelineEvent({kind:"basil-arrival-blocked",at:"2026-12-15T12:00:00Z"});
  expect(text).toContain("installation de pucerons");
  expect(text).not.toMatch(/pêcher|Myzus|Phorodon/i);
 });
 it("ne confond pas déplacement individuel, décès et correction d’indice",()=>{
  const at="2026-12-14T07:15:00Z";
  expect(describeKqBedTimelineEvent({kind:"relocate",at,detail:"woodlice:12"})).toBe("Cloporte nº 12 déplacé hors du bac");
  expect(describeKqBedTimelineEvent({kind:"relocate",at})).toBe("Excédent de population réduit");
  expect(describeKqBedTimelineEvent({kind:"relocate",at,detail:"pbi"})).toBe("Lâcher PBI retiré du bac");
 });
 it("distingue variation et disparition, sans déduire une mort ni effacer les zéros",()=>{
  const at="2026-12-14T07:15:00Z";
  expect(compareKqBedTimelineCheckpoint({at,water:66,worms:2,woodlice:0},{water:41,worms:1,woodlice:1,springtails:3}))
   .toEqual(["Eau moyenne : 66 → 41/100","Vers observés : 2 → 1","Cloportes observés : 0 → 1"]);
  expect(compareKqBedTimelineCheckpoint({at,water:66,worms:2},{water:64})).toEqual([]);
 });
});


it("montre le mouvement entre couches même si la moyenne reste à 50",()=>{
 const at="2026-12-15T12:00:00Z";
 const measured={kind:"water",detail:"crop",at,water:50,count:2,waterLayers:{before:[30,50,70],after:[40,50,60]}} as const;
 const event:import("./kq-medium-recipes").KqBedTimelineEvent={...measured,waterLayers:{before:[30,50,70],after:[40,50,60]}};
 expect(getKqBedWaterPassage([event])).toEqual({at,rows:[
  {name:"Surface",before:30,after:40},{name:"Milieu",before:50,after:50},{name:"Fond",before:70,after:60},
 ]});
 expect(getKqBedWaterPassage([{kind:"water",detail:"rest",at,water:52},event])).toBeNull();
 expect(getKqBedWaterPassage([{...event,waterLayers:{before:[20,50,70],after:[-2,50,80]}}])).toBeNull();
});
