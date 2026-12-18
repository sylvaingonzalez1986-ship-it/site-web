import {describe,expect,it} from "vitest";
import {advanceKqIncidents,createKqIncidentState} from "./kanab-quest-incidents";
import {kqQueueRunCare} from "./kanab-quest-incident-treatment";
import {projectKqBedPbi} from "./kq-bed-pbi-reading";
import type {KqGameState} from "./kanab-quest-game";
import {isKqPbiPlacement,kqPbiMedium,kqPbiPlacementSector} from "./kq-pbi-placement";

describe("placement PBI dans la coupe",()=>{
 it("déduit le secteur de façade sans toucher au bac voisin ni réutiliser les axes du sol vivant",()=>{
  const front=[{zoneId:"A",x:0,y:0},{zoneId:"A",x:1,y:0},{zoneId:"A",x:0,y:1},{zoneId:"B",x:0,y:0}];
  expect(kqPbiPlacementSector(front,"A",{medium:"soil",x:740,y:186})).toEqual(front[1]);
  expect(kqPbiPlacementSector(front,"A",{medium:"canopy",x:411,y:-129})).toEqual(front[0]);
  expect(kqPbiPlacementSector(front,"C",{medium:"soil",x:740,y:186})).toBeUndefined();
  expect(isKqPbiPlacement({medium:"soil",x:1000,y:186})).toBe(false);
  expect(isKqPbiPlacement({medium:"canopy",x:450,y:200})).toBe(false);
  expect(kqPbiMedium("CARE-STRATIOLAELAPS")).toBe("soil");
  expect(kqPbiMedium("CARE-ORIUS")).toBe("canopy");
 });
 it("enregistre et conserve le placement exact d'un lâcher sans foyer, sans inventer d'effet",()=>{
  const state={incidentSimulation:createKqIncidentState(9),stageIndex:1} as KqGameState;
  const target={zoneId:"A",x:1,y:0};
  const key="73000000-0000-4000-8000-000000000033";
  const origin={medium:"soil" as const,x:746,y:181,at:"2026-12-16T19:00:00Z"};
  const result=kqQueueRunCare(state,"CARE-STRATIOLAELAPS",key,target,undefined,origin)!;
  const replay=kqQueueRunCare({...state,incidentSimulation:result},"CARE-STRATIOLAELAPS",key,target,undefined,{...origin,x:747})!;
  expect(replay).toEqual(result);
  expect(result.pbiCohorts).toHaveLength(1);
  expect(projectKqBedPbi("run","B",result)).toEqual({status:"current",releases:[]});
  expect(projectKqBedPbi("run","A",advanceKqIncidents(JSON.parse(JSON.stringify(result)),11,[])))
   .toMatchObject({releases:[{origin,effect:"unmatched"}]});
 });
});
