import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { KqIncidentView } from "@/lib/kanab-quest-incident-run";
import { KqIncidentOutcome,KqLivingIncidentPanel } from "./KqLivingIncidentPanel";

const damage = { yieldLoss: 10, qualityLoss: 0, cbdLoss: 0, terpeneLoss: 0 };
const before = {
  day: 12,
  recent: [{ day: 5, dueDay: 7, status: "effective" }],
  observations: [{
    id: "fixture-1", zoneId: "bac-fictif", observedDay: 3, isolationUntil: undefined, stage: "advanced", trend: "worsening",
    symptoms: ["Un signe reste visible."], appearedDay: 3, sector: null,
    permanent: damage, recoverableStress: 2,
  }],
  impact: { ...damage, recoverableStress: 2 },
  pendingSectors: [],
} satisfies KqIncidentView;

const render = (view: KqIncidentView) => renderToStaticMarkup(createElement(KqIncidentOutcome, { view }));
describe("Bilan du soin", () => {
  it("distingue l’effet passé de l’aggravation actuelle et des pertes persistantes", () => {
    const html = render(before);
    expect(html).toContain("Le soin a freiné le problème");
    expect(html).toContain("Des signes restent actifs");
    expect(html).toContain("Observe-les avant d’intervenir à nouveau");
    expect(html).toContain("rendement −10 %");
    expect(html).toContain("Non récupérables");
    expect(html).not.toContain("est maîtrisé");
  });
  it("dit maîtrisé seulement lorsque les signes connus le sont, sans effacer les pertes", () => {
    const html = render({ ...before, observations: before.observations.map(o => ({ ...o, stage: "controlled", trend: "controlled" })) });
    expect(html).toContain("Aucun signe actif");
    expect(html).toContain("Le problème est maîtrisé");
    expect(html).toContain("rendement −10 %");
    expect(render({ ...before, observations: [] })).not.toContain("est maîtrisé");
  });
  it("ne présente pas un soin encore en attente comme efficace", () => {
    const html = render({ ...before, recent: [{ day: 12, dueDay: 14, status: "pending" }] });
    expect(html).toContain("Bilan dans 2 jours de jeu");
    expect(html).not.toContain("a freiné");
    expect(html).not.toContain("est maîtrisé");
  });
});

describe("Prochaine lecture à l’échelle du bac", () => {
  it("conserve l’échéance la plus proche même après une mesure d’isolement", () => {
    const html = render({ ...before, observations: before.observations.map(o => ({...o,awaitingEffect:true,effectDueDay:13})),
      recent: [{day:12,status:"contained"},{day:11,status:"pending",dueDay:14}] });
    expect(html).toContain("Mesure de protection enregistrée");
    expect(html).toContain("Bilan dans 1 jour de jeu");
    expect(html).not.toContain("Bilan dans 2 jours");
  });
  it("ne promet ni délai ni maîtrise si l’effet n’est pas confirmé", () => {
    const data: KqIncidentView = { ...before, observations: before.observations.map(o => ({ ...o,
      stage:"controlled",trend:"controlled",awaitingEffect:true })) };
    const html = render(data);
    expect(html).toContain("Échéance du soin à vérifier");
    expect(html).not.toContain("est maîtrisé");
    for (const dueDay of [11,12]) {
      const current = render({...data,recent:[{day:10,status:"pending",dueDay}]});
      expect(current).toContain("Bilan à actualiser");
      expect(current).not.toContain("Bilan dans");
    }
  });
});

describe("Alerte de reprise",()=>{
 it("signale un foyer actif même si le dernier lâcher a disparu de l’historique court",()=>{
  const entry = before.observations[0];
  const view: KqIncidentView={...before, recent:[],observations:[{...entry,afterRelease:"rising"}]};
  expect(render(view)).toContain("Le foyer progresse après le lâcher");
  expect(render({...view,observations:[{...entry,afterRelease:"watch",trend:"improving"}]})).toContain("prochain jour de jeu");
  expect(render({...view,observations:[{...entry,stage:"controlled",afterRelease:"watch"}]})).not.toContain("data-release-watch");
 });
});

it("affiche seulement l'intensité qualitative du foyer observé pour le pilote",()=>{
 const panel=(view:KqIncidentView)=>renderToStaticMarkup(createElement(KqLivingIncidentPanel,{
  view,canAct:false,busy:false,onAct:async()=>{throw new Error("No mutation");},labelSector:()=> "Bac témoin",labelZone:"Bac témoin",
 }));
 const marked={...before,observations:[{...before.observations[0],intensity:"marked" as const}]};
 expect(panel(marked)).toContain('data-incident-intensity="marked"');
 expect(panel(marked)).toContain("Signal marqué");
 expect(panel(before)).not.toContain("data-incident-intensity");
});
