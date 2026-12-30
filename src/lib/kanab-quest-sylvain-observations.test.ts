import { describe, expect, it } from "vitest";
import type { KqLoicCycle } from "./kq-loic-cycle";
import { warehouseFirstStep } from "./kq-warehouse-first-step";
import { SYLVAIN_LESSONS } from "./kanab-quest-sylvain-guide";
import { getLoicHistoricalAchievements, readSylvainObservations } from "./kanab-quest-sylvain-observations";

function observedMarkup(matches: Record<string, Record<string, string>> = {}, cycle?: KqLoicCycle) {
  const root = {
    querySelectorAll(selector: string) {
      return Object.hasOwn(matches, selector) ? [{
        matches: () => false,
        contains: () => true,
        querySelector: (inner: string) => matches[selector][inner] === "yes" ? { matches: () => false, parentElement:null, ownerDocument:{ defaultView:null } } : null,
        querySelectorAll: (inner: string) => Object.hasOwn(matches, inner) ? [{
          matches: () => false, parentElement: null, ownerDocument: { defaultView: null },
        }] : [],
        parentElement: null,
        ownerDocument: { defaultView: null },
        textContent: matches[selector].textContent ?? null,
        getAttribute: (attribute: string) => matches[selector][attribute] ?? null,
      }] : [];
    },
  };
  return readSylvainObservations(root as unknown as ParentNode, cycle);
}

describe("Conseils de Loïc selon les commandes disponibles", () => {
  it.each([
    ["install", "Installer mon premier bac", "[data-warehouse-first-plan]"],
    ["fill", "Remplir mon bac", "[data-warehouse-campaign-action]"],
    ["check", "Vérifier mon bac", "[data-warehouse-campaign-action]"],
    ["ready", "Préparer le semis", "[data-warehouse-campaign-action]"],
  ])("pointe la prochaine action sans valider le semis : %s", (state, label, selector) => {
    const observed = observedMarkup({
      "[data-sylvain-warehouse-room=culture]": { "data-warehouse-first-step": state },
    });
    const advice = warehouseFirstStep(observed.firstStep);
    expect(advice?.label).toBe(label);
    expect(advice?.target).toContain(selector);
    expect(advice?.target).not.toContain("[data-warehouse-map]");
    expect(observed.achieved).not.toContain("prepare");
  });

  it("ne déduit pas de bac d’une étape absente ou inconnue", () => {
    expect(warehouseFirstStep(observedMarkup().firstStep)).toBeNull();
    expect(warehouseFirstStep("constructor")).toBeNull();
  });

  it("n’annonce les achats groupés que si la commande existe et suit le plan intégré", () => {
    const observe = (name: string) => observedMarkup({ [`[data-sylvain-target~="${name}"]:not(:disabled):not([aria-disabled=true])`]: {} }).hints.install;
    const entry = SYLVAIN_LESSONS.find(lesson => lesson.id === "install")!;
    expect(entry.body).not.toContain("Voir mes achats");
    expect(entry.targets).toEqual(expect.arrayContaining(["install-plan", "install-material", "install-first"]));
    expect(observe("install-plan")).toContain("Aménager");
    expect(observe("install-material")).toContain("Ajouter du matériel");
    expect(observe("install-first")).toContain("Voir le devis de départ");
    expect(observedMarkup().hints.install).toBeUndefined();
  });

  it("privilégie le pack à ouvrir et décrit le retour à la préparation", () => {
    const open = '[data-sylvain-target~="prepare-pack-open"]:not(:disabled):not([aria-disabled=true])';
    const welcome = '[data-sylvain-target~="prepare-pack-welcome"]:not(:disabled):not([aria-disabled=true])';
    const offered = observedMarkup({ [welcome]: {} });
    const ready = observedMarkup({ [welcome]: {}, [open]: {} });
    expect(offered.hints.prepare).toContain("Récupère ton pack de bienvenue offert");
    expect(ready.hints.prepare).toContain("choisis Terminer, puis reviens à ta préparation");
    expect(ready.achieved).not.toContain("prepare");
    const targets = SYLVAIN_LESSONS.find(lesson => lesson.id === "prepare")?.targets;
    expect(targets?.filter(target => target.startsWith("prepare-pack-"))).toEqual(["prepare-pack-open", "prepare-pack-welcome"]);
    expect(observedMarkup().hints.prepare).toBeUndefined();
  });

  it.each([["vacuum", "L’aspiration"], ["mop", "Le lavage"]])("permet de revenir à l’échéance du passage %s", (step, label) => {
    const observations = observedMarkup({
      "[data-sylvain-cleaning-pending]": { "data-sylvain-cleaning-pending": step },
      "[data-warehouse-clean-step]:enabled, [data-sylvain-cleaning-pending]": {},
      "[data-sylvain-cleaning-renew=true]": {},
    });
    expect(observations.hints.cleaning).toBe(`${label} est en cours. Tu peux quitter l’entrepôt et revenir à l’échéance affichée.`);
    expect(observations.relevant).toContain("cleaning");
    expect(observations.achieved).not.toContain("cleaning");
  });
});

describe("Loïc’s historical evidence", () => {
  it("recovers the initial work from a run confirmed by the game", () => {
    expect(getLoicHistoricalAchievements({
      activeRun: null,
      activeRuns: [{ runId: "run-1", state: { phase: "prepare" } }],
    })).toEqual(["install", "prepare", "launch"]);
  });

  it("uses a flower linked to its official culture when no run is active", () => {
    expect(getLoicHistoricalAchievements({
      activeRun: null,
      activeRuns: [],
      flowers: [{ id: "flower-1", runId: "finished-run-1", status: "burned" }],
    })).toEqual(["install", "prepare", "launch", "harvest"]);
  });

  it("ignores erroneous and incomplete responses", () => {
    expect(getLoicHistoricalAchievements(null)).toEqual([]);
    expect(getLoicHistoricalAchievements({ error: "Réessayer", flowers: [{ id: "flower-1", runId: "run-1" }] })).toEqual([]);
    expect(getLoicHistoricalAchievements({ activeRun: { runId: "run-1" }, flowers: [{ id: "flower-1" }] })).toEqual([]);
    expect(getLoicHistoricalAchievements({ activeRuns: [], activeRun: null, flowers: [] })).toEqual([]);
  });
});

describe("Découvertes : la consultation suffit, jamais le simple chargement", () => {
  const panel = "dialog[data-sowing-confirmation][open]";
  const stock = "[data-launch-supplies] details[data-sylvain-supplies-ready=true]";
  const supplies = "[data-launch-supplies]";
  const budget = "[data-sowing-budget]";

  it("attend le registre ET le coût du semis, sans obliger à déplier les détails", () => {
    for (const ready of [[], [budget], [stock], [budget, stock]]) {
      const current = observedMarkup(Object.fromEntries([panel, supplies, ...ready].map(key => [key, {}])));
      expect(current.achieved.includes("supplies")).toBe(ready.length === 2);
      expect(current.achieved).not.toContain("launch");
    }
  });

  it("ne fait pas revenir un semis déjà confirmé au registre", () => {
    const current = observedMarkup({ "[data-sylvain-run], [data-sylvain-active-run]": {}, [supplies]: {} });
    expect(current.achieved).toEqual(expect.arrayContaining(["install", "prepare", "launch"]));
    expect(current.achieved).not.toContain("supplies");
    expect(current.hints.supplies).toBeUndefined();
  });

  it("ignore les anciens marqueurs de vue et les panneaux seulement chargés", () => {
    const current = observedMarkup({
      "[data-sylvain-seen~=cards]": {}, "[data-sylvain-seen~=networks]": {},
      "[data-sylvain-seen~=commerce]": {}, "[data-sylvain-seen~=bank]": {},
      "[data-sylvain-seen~=missions] [data-mission-track]": {},
      "[data-village-season][data-village-phase]": {}, "[data-buddie-collection-detail]": {},
    });
    expect(current.achieved).toEqual([]);
    expect(current.relevant).toEqual(expect.arrayContaining(["missions", "quarter"]));
  });

  it.each([
    ["livingBed", "button[data-bed-ecosystem-open]:enabled", "[data-loic-inhabitant]"],
    ["mulch", "[data-mulch-nutrients] > summary", "[data-mulch-nutrients][open]"],
    ["arenaTable", "[data-arena-station=competition-table]:enabled", "[data-loic-arena-modes]"],
    ["arenaBoard", "[data-arena-station=competition-board]:enabled", "[data-loic-arena-board]"],
    ["generalPoints", "[data-kq-rank-trigger]:enabled, [data-loic-rank-details] > summary", "[data-loic-rank-details][open][data-loic-contributions=ready]"],
    ["bank", "[data-sylvain-seen~=bank] [data-bank-schedule-details]", "[data-sylvain-seen~=bank] [data-bank-schedule-details][open]"],
    ["cards", "[data-sylvain-seen~=cards] button[data-card-code]:enabled", "dialog[data-tutorial-card-detail][open]"],
  ])("distingue la cible et sa consultation : %s", (lesson, selector, evidence) => {
    expect(SYLVAIN_LESSONS.some(entry => entry.id === lesson)).toBe(true);
    const before = observedMarkup({ [selector]: {} });
    expect(before.relevant).toContain(lesson);
    expect(before.achieved).not.toContain(lesson);
    expect(observedMarkup({ [evidence]: {} }).achieved).toContain(lesson);
  });
});

describe("Soins, transfert et lots : garde-fous du guide", () => {
  it("n'annonce pas un soin à l'ouverture de Santé et reconnaît une lecture sans intervention", () => {
    const source = { "[data-plan-return-from-health] ~ [data-living-incidents]": {},
      "[data-incident-signs] summary[data-sylvain-target~=care-signs]": {},
      "[data-bed-incident-clue], [data-plan-inspect-crop]:enabled[data-alert=true], [data-sylvain-run] [data-culture-care][data-critical=true], [data-sylvain-run] [data-care-alert][data-alert=true], [data-incident-signs] summary[data-sylvain-target~=care-signs], [data-incident-pending]": {} };
    const clue = "[data-bed-incident-clue], [data-plan-inspect-crop]:enabled[data-alert=true], [data-sylvain-run] [data-culture-care][data-critical=true], [data-sylvain-run] [data-care-alert][data-alert=true], [data-incident-signs] summary[data-sylvain-target~=care-signs], [data-incident-pending]";
    expect(observedMarkup({ [clue]: {} }).achieved).not.toContain("care");
    const seen = observedMarkup(source);
    expect(seen.relevant).toContain("care");
    expect(seen.achieved).not.toContain("care");
    expect(seen.hints.care).toContain("n’engage aucun soin");
    expect(observedMarkup({ ...source, "[data-incident-signs][open] li, [data-incident-observation][data-incident-inspected=true], details[data-care-field-guide][open], [data-sylvain-run][data-sylvain-care-confirmed=true]": {} }).achieved).toContain("care");
  });
  it("affiche le refus avant une projection périmée et n'enregistre aucun transfert", () => {
    const before = observedMarkup({
      "[data-drying-selected][data-drying-balance]": {"data-drying-balance":"ready"},
      "[data-drying-transfer-row], [data-drying-transfer-check], [data-drying-transfer-confirmed]": {},
      "[data-drying-register] [role=alert]": { textContent: "Pas assez de place", "data-guide-flower-id": "lot-a" },
    }, { flowerId: "lot-a" });
    expect(before.hints.transfer).toBe("Pas assez de place");
    expect(before.achieved).not.toContain("transfer");
  });
  it("garde le passage vers le bon lot tant que seul le reçu du Séchoir est affiché", () => {
    const receipt = observedMarkup({ "[data-drying-transfer-confirmed]": {},
      "[data-drying-transfer-row], [data-drying-transfer-check], [data-drying-transfer-confirmed]": {} });
    expect(receipt.hints.transfer).toBeUndefined();
    expect(receipt.achieved).not.toContain("transfer");
    const identified = observedMarkup({ "[data-drying-transfer-confirmed]": { "data-guide-flower-id": "lot-a" } }, { flowerId: "lot-a" });
    expect(identified.hints.transfer).toContain("Voir ce lot au Stockage");
    expect(identified.achieved).toContain("transfer");
    const stored = { "[data-conservation-lot][data-selected=true]": { "data-guide-flower-id": "lot-a", "data-selected":"true", "[data-kq-storage-transfer-history]":"yes" } };
    expect(observedMarkup(stored, {flowerId:"lot-b"}).achieved).not.toContain("transfer");
    expect(observedMarkup(stored, {flowerId:"lot-a"}).achieved).toContain("transfer");
  });
  it("ne termine pas l'aide de Stockage avec le détail d'un autre lot", () => {
    const chosen = { "[data-conservation-lot][data-selected=true]": { "data-guide-storage-step": "curing", "data-guide-flower-id": "lot-a" } };
    expect(observedMarkup({ ...chosen,
      "[data-storage-summary-details][open], [data-conservation-lot] [data-lot-details][open]": {} }).achieved).not.toContain("storage");
    expect(observedMarkup(chosen, { flowerId: "lot-a" }).hints.storage).toContain("pendant ton absence");
  });
});

it("garde l’aide sur la capacité lorsqu’un autre lot occupe le Stockage", () => {
  const view = observedMarkup({
    "[data-storage-for-dryer]": {},
    "[data-conservation-lot][data-selected=true]": { "data-guide-storage-step": "curing" },
    "[data-conservation-lot]": {},
    "[data-storage-summary-details][open], [data-conservation-lot] [data-lot-details][open]": {},
  });
  expect(view.hints.storage).toMatch(/capacité libre/);
  expect(view.hints.storage).toMatch(/toujours au Séchoir/);
  expect(view.achieved).not.toContain("storage");
});


it("ne présente pas un Séchoir vide ou non lu comme un parcours de lot", () => {
  const empty = observedMarkup({"[data-loic-dryer-status]":{"data-loic-dryer-status":"empty"}, "[data-drying-register]":{}});
  expect(empty.hints.room).toContain("Aucun lot");
  expect(empty.relevant).not.toContain("drying");
  const unavailable = observedMarkup({"[data-loic-dryer-status]":{"data-loic-dryer-status":"unavailable"}});
  expect(unavailable.hints.room).toContain("à confirmer");
  expect(unavailable.hints.room).not.toContain("Aucun lot");
});

it("ouvre le Général sans valider une contribution indisponible", () => {
  const current = observedMarkup({"[data-loic-rank-details][open][data-loic-contributions=unavailable]":{}});
  expect(current.achieved).not.toContain("generalPoints");
  expect(current.hints.generalPoints).toContain("n’est pas disponible");
});

it("une vente confirmée appartient au bon lot et ne se confond pas avec l’offre", () => {
  const seen = {"[data-guide-sale-confirmed=true]":{"data-guide-sale-confirmed":"true","data-guide-flower-id":"lot-a"}};
  expect(observedMarkup(seen, {flowerId:"lot-b"}).achieved).not.toContain("sale");
  expect(observedMarkup(seen, {flowerId:"lot-a"}).achieved).toContain("sale");
  expect(observedMarkup({"[data-commerce-lot]:not([data-warehouse-extracts])":{"data-commerce-flower":"lot-a","[data-commerce-preparation] [data-preparation-details][open], [data-sale-conditions][open]":"yes"}},{flowerId:"lot-a"}).achieved).toEqual(["commerce"]);
});

it("never credits a jury receipt from another lot in the same cycle",()=>{
 const cycle={flowerId:"lot-a",runId:"run-a"};
 const foreign=observedMarkup({"[data-individual-jury-receipt], [data-loic-jury-history]":{"data-individual-jury-receipt":"lot-b"}},cycle);
 expect(foreign.achieved).not.toContain("individualJury");
 const selected=observedMarkup({"[data-individual-jury-receipt], [data-loic-jury-history]":{"data-individual-jury-receipt":"lot-a"}},cycle);
 expect(selected.achieved).toContain("individualJury");
 const history=observedMarkup({"[data-individual-jury-receipt], [data-loic-jury-history]":{"data-loic-jury-history":"lot-a"}},cycle);
 expect(history.achieved).toContain("individualJury");
 const pending=observedMarkup({"[data-open-individual-jury]:enabled, [data-confirm-individual-jury]:enabled":{"data-open-individual-jury":"lot-a"}},cycle);
 expect(pending.relevant).toContain("individualJury");expect(pending.achieved).not.toContain("individualJury");
});
