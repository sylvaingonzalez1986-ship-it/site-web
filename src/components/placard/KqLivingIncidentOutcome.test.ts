import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { KqIncidentView } from "@/lib/kanab-quest-incident-run";
import { KqIncidentOutcome } from "./KqLivingIncidentPanel";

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
