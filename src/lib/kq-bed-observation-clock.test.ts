import {describe,expect,it} from "vitest";
import {kqBedDisplayAge,kqBedObservationSeconds,kqBedRecentWater} from "./kq-bed-observation-clock";

describe("L’horloge observée du bac",()=>{
 it("affiche un pas existant comme 36 heures calendaires sans changer l’âge stocké",()=>{
  expect([0,1,2,9].map(kqBedDisplayAge)).toEqual(["0 j de jeu","1 j 12 h de jeu","3 j de jeu","13 j 12 h de jeu"]);
 });
 it("retrouve la phase visuelle d’une même date sans état d’animation à sauvegarder",()=>{
  const instant=Date.UTC(2026,11,15,12);
  expect(kqBedObservationSeconds(instant+500)-kqBedObservationSeconds(instant)).toBe(.5);
 });
 it("ne ranime pas les arrosages anciens ou futurs ; un nouveau paillage n’est pas une preuve d’arrosage",()=>{
  const at="2026-12-15T12:00:00Z",t=Date.parse(at);
  const timeline={events:[{kind:"water",at},{kind:"mulch",at:"2026-12-15T12:00:01Z"}]};
  expect(kqBedRecentWater(timeline,t+5000)).toBe(at);
  expect(kqBedRecentWater(timeline,t+30_001)).toBeUndefined();
  expect(kqBedRecentWater(timeline,t-1)).toBeUndefined();
  expect(kqBedRecentWater({events:timeline.events.slice(1)},t+5000)).toBeUndefined();
 });
});
