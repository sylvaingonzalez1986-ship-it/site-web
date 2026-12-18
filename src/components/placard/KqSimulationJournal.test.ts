import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import {KqSimulationAlerts,KqSimulationJournal} from "./KqSimulationJournal";
import {assessFarmStage} from "@/lib/kq-farm-stage-assessment";
import {createKqIncidentState,seedKqIncident,inspectKqIncident} from "@/lib/kanab-quest-incidents";
import {projectKqBedIncidentNotices} from "@/lib/kq-bed-pbi-reading";
import type {KqGameState} from "@/lib/kanab-quest-game";

describe("suivi de la simulation sans scénarios d’Arène",()=>{
 const record=seedKqIncident(seedKqIncident(createKqIncidentState(3),
  {id:"current",zoneId:"bac",cause:"SCIARIDS",day:3}),{id:"neighbour",zoneId:"other",cause:"MITES",day:3});
 const state={warehouse:{zoneId:"bac"},history:[
  {stage:"Floraison",situation:"Contrôle DDTM",dice:[1,6,6],xpGain:8,outcome:"critical"},
  {stage:"Récolte",observation:assessFarmStage({vitality:74,waterPercent:42,appliedYieldLossPercent:2})},
 ],incidentView:{observations:record.incidents.map(inspectKqIncident)}} as unknown as KqGameState;
 it("affiche uniquement les jalons et les mesures réellement enregistrées",()=>{
  const html=renderToStaticMarkup(createElement(KqSimulationJournal,{state}));
  expect(html).toMatch(/Floraison.*Pas de mesures détaillées enregistrées/);
  expect(html).toContain("Santé : 74/100");
  expect(html).toContain("Réserve d’eau : 42 %");
  expect(html).toContain("Pertes constatées : 2 %");
  expect(html).not.toMatch(/Contrôle DDTM|1,6,6|XP|Étincelle/);
 });
 it("affiche une vraie carence sans masquer un foyer de ravageurs ni répéter un tirage",()=>{
  const reading={at:"2026-12-16T12:00:00Z",demand:8,availableBefore:0,credited:0,taken:0,remaining:0,
   status:"deficient",shortStreak:2,deficiencyActive:true};
  const crop={...state,stageIndex:0,cultureCycle:{events:[{kind:"flowering",rootNitrogen:reading}]}} as unknown as KqGameState;
  const html=renderToStaticMarkup(createElement(KqSimulationAlerts,{state:crop}));
  expect(html).toContain("Carence d’azote simulée");
  expect(html).toContain(projectKqBedIncidentNotices("bac",record)[0].sign);
  const history=renderToStaticMarkup(createElement(KqSimulationJournal,{state:crop}));
  expect(history).toContain("0/8 points de jeu");
  expect(history).not.toContain("Contrôle DDTM");
 });
 it("conserve le signe issu de la simulation dans la culture et le bac, sans exposer de cause cachée",()=>{
  const html=renderToStaticMarkup(createElement(KqSimulationAlerts,{state}));
  const projected=projectKqBedIncidentNotices("bac",record);
  expect(projected).toHaveLength(1);
  expect(html).toContain(projected[0].sign);
  expect(html).not.toContain(inspectKqIncident(record.incidents[1]).symptoms[0]);
  expect(JSON.stringify(projected)).not.toMatch(/SCIARIDS|neighbour|seedKey/);
  expect(projectKqBedIncidentNotices("bac",null)).toEqual([]);
 });
});
