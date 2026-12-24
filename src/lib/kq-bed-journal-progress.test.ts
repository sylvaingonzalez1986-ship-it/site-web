import {describe,it,expect} from "vitest";
import {kqBedJournalCost,kqBedJournalProgress} from "./kq-bed-journal-progress";
import type {KqBedTimelineEvent} from "./kq-medium-recipes";
const at="2026-12-24T08:00:00Z";
describe("Journal de progression (faits du jeu, sans causalité inventée)",()=>{
 it("distingue coût enregistré zéro, coût historique absent et données invalides",()=>{
  const base:KqBedTimelineEvent={kind:"mulch",at,detail:"leaves"};
  expect(kqBedJournalCost(base)).toBeNull();
  expect(kqBedJournalCost({...base,cost:{cents:0,minutes:30}})).toEqual({cents:0,minutes:30});
  for(const cost of [{cents:-1,minutes:30},{cents:1.2,minutes:30},{cents:500,minutes:721},{cents:500,minutes:NaN}])expect(kqBedJournalCost({...base,cost})).toBeNull();
  expect(kqBedJournalCost({...base,kind:"water",cost:{cents:500,minutes:30}})).toBeNull();
 });
 it("conserve l'ordre et les valeurs nulles et ne transforme pas un événement en résultat",()=>{
  const first:KqBedTimelineEvent={kind:"sow",at,water:0,worms:0};
  const second:KqBedTimelineEvent={kind:"mulch",at:"2026-12-24T08:30:00Z",cost:{cents:500,minutes:30}};
  const progress=kqBedJournalProgress({events:[first,second]});
  expect(progress[0]).toMatchObject({event:second,observed:false,water:null,cost:{cents:500,minutes:30}});
  expect(progress[1]).toMatchObject({event:first,observed:true,water:0,worms:0,cost:null,springtails:null,woodlice:null});
  expect(kqBedJournalProgress({events:[{kind:"sow",at:"invalid"}]})).toEqual([]);
 });
 it("montre seulement la paire d'eau enregistrée pour le geste exact",()=>{
  const event:KqBedTimelineEvent={kind:"water",at,waterLayers:{before:[20,50,80],after:[30,50,70]}};
  expect(kqBedJournalProgress({events:[event]})[0]).toMatchObject({observed:true,water:null,passage:{at,rows:[{name:"Surface",before:20,after:30},{name:"Milieu",before:50,after:50},{name:"Fond",before:80,after:70}]}});
 });
});
