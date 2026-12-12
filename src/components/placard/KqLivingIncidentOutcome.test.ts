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
