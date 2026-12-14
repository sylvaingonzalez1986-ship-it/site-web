import {describe,expect,it} from "vitest";
import {compareKqBedTimelineCheckpoint,describeKqBedTimelineEvent,getKqBedTimelineEvents} from "./kq-bed-timeline-reading";

describe("Journal du bac : faits datés et différences observées",()=>{
 it("affiche les derniers événements fiables, sans créer d’histoire locale",()=>{
  const events=Array.from({length:20},(_,i)=>({kind:"water" as const,at:new Date(Date.UTC(2026,11,i+1)).toISOString(),water:i}));
  expect(getKqBedTimelineEvents({events:[...events,{kind:"sow",at:"inconnue"}]})).toHaveLength(16);
  expect(getKqBedTimelineEvents({events})[0].water).toBe(19);
  expect(getKqBedTimelineEvents(undefined)).toEqual([]);
  expect(describeKqBedTimelineEvent({kind:"mulch",at:events[0].at,detail:"leaves"})).toContain("Feuilles");
 });
 it("distingue variation et disparition, sans déduire une mort ni effacer les zéros",()=>{
  const at="2026-12-14T07:15:00Z";
  expect(compareKqBedTimelineCheckpoint({at,water:66,worms:2,woodlice:0},{water:41,worms:1,woodlice:1,springtails:3}))
   .toEqual(["Eau moyenne : 66 → 41/100","Vers observés : 2 → 1","Cloportes observés : 0 → 1"]);
  expect(compareKqBedTimelineCheckpoint({at,water:66,worms:2},{water:64})).toEqual([]);
 });
});
