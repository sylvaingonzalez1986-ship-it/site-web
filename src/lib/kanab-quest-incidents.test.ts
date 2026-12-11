import { describe, expect, it } from "vitest";
import { getKqRoomIncidentTreatment } from "./kanab-quest-incident-run";
import {
  advanceKqIncidents as advance, createKqIncidentState as create,
  getKqIncidentZoneImpact as impact, inspectKqIncident as view, isKqIncidentState, KQ_INCIDENT_BALANCE,
  queueKqIncidentIntervention as apply, queueKqUnfocusedIntervention, seedKqIncident as seed,
  type KqIncidentCause, type KqIncidentState,
} from "./kanab-quest-incidents";

const edges = [{ from: "east", to: "west" }, { from: "west", to: "far" }];
const start = (cause: KqIncidentCause = "MITES", day = 0) => seed(create(day), { id: "original", zoneId: "east", cause, day });
const east = (s: KqIncidentState) => s.incidents[0];
const treatment = { id: "dose-1", incidentId: "original", action: "CARE-PHYTOSEIULUS", roll: "critical" as const };
const gameSummary = (s: KqIncidentState) => ({ day: s.day, zones: s.incidents.map(i => i.zoneId), east: impact(s, "east") });

describe("horloge des enquêtes", () => {
  it("offre un délai d’observation et ne change rien en relisant un écran", () => {
    const s = start();
    expect(view(east(s))).toMatchObject({ stage: "early", trend: "new", symptoms: ["Une feuille présente de très fines ponctuations claires."] });
    expect(advance(s, 0, edges)).toBe(s);
    expect(advance(s, -1, edges)).toBe(s);
    expect(advance(s, 3, edges).incidents.map(i => i.zoneId)).toEqual(["east"]);
    expect(advance(s, 4, edges).incidents.map(i => i.zoneId)).toEqual(["east", "west"]);
  });

  it("rejoue chaque jour d’absence une seule fois après sérialisation", () => {
    const initial = apply(start(), treatment);
    const saved: KqIncidentState = JSON.parse(JSON.stringify(advance(initial, 1, edges)));
    const resumed = advance(saved, 12, edges);
    expect(resumed).toStrictEqual(advance(initial, 12, edges));
    expect(advance(resumed, 12, edges)).toBe(resumed);
    expect(advance(resumed, 11, edges)).toBe(resumed);
    expect(apply(resumed, treatment)).toBe(resumed);
  });

  it("ne place pas rétroactivement de foyer et refuse des jours invalides", () => {
    const current = create(20);
    expect(seed(current, { id: "older", zoneId: "east", cause: "MITES", day: 18 })).toBe(current);
    expect(seed(current, { id: "future", zoneId: "east", cause: "MITES", day: 21 })).toBe(current);
    expect(advance(current, Number.NaN, edges)).toBe(current);
    expect(() => advance(current, 21 + KQ_INCIDENT_BALANCE.maxCatchupDays, edges)).toThrow();
  });
});

describe("exposition dans le jeu", () => {
  it("ne transforme ni l’absence de voisinage ni une carence en transmission", () => {
    expect(advance(start(), 12, []).incidents).toHaveLength(1);
    expect(advance(start("IRON"), 12, edges).incidents).toHaveLength(1);
    expect(advance(start("MITES"), 12, [{ from: "east", to: "west", route: "tools" }]).incidents).toHaveLength(1);
    expect(advance(start("VIRUS"), 12, [{ from: "east", to: "west", route: "tools" }]).incidents).toHaveLength(2);
  });

  it("ne double pas un foyer si plusieurs arêtes donnent sur la même zone", () => {
    const multi = seed(start(), { id: "other", zoneId: "south", cause: "MITES", day: 0 });
    const overlap = [{ from: "east", to: "west" }, { from: "east", to: "west" }, { from: "south", to: "west" }];
    expect(advance(multi, 12, overlap).incidents.filter(i => i.zoneId === "west")).toHaveLength(1);
    expect(advance(multi, 12, [...overlap].reverse())).toStrictEqual(advance(multi, 12, overlap));
  });

  it("ne propage pas une chaîne entière dès la première exposition", () => {
    expect(advance(start(), 4, edges).incidents.map(i => i.zoneId)).toEqual(["east", "west"]);
    expect(advance(start(), 8, edges).incidents.map(i => i.zoneId)).toEqual(["east", "west", "far"]);
  });

  it("une intervention tardive peut éviter une seconde propagation sans restaurer la récolte", () => {
    const current = advance(start(), 5, edges);
    const extension = [{ from: "east", to: "later" }];
    const leftAlone = advance(current, 7, extension);
    const acted = advance(apply(current, treatment), 7, extension);
    expect(leftAlone.incidents.some(i => i.zoneId === "later")).toBe(true);
    expect(acted.incidents.some(i => i.zoneId === "later")).toBe(false);
    expect(impact(acted, "east").yieldLoss).toBeGreaterThan(0);
    expect(impact(acted, "east").yieldLoss).toBeGreaterThanOrEqual(impact(current, "east").yieldLoss);
  });

  it("une mesure d’isolement empêche un passage sans supprimer le foyer", () => {
    const prior = advance(start(), 3, edges);
    const isolated = apply(prior, { id: "iso-1", incidentId: "original", action: "isolate" });
    const next = advance(isolated, 6, edges);
    expect(next.incidents).toHaveLength(1);
    expect(east(next).pressure).toBeGreaterThan(east(prior).pressure);
    expect(apply(isolated, { id: "duplicate", incidentId: "original", action: "isolate" })).toBe(isolated);
  });
});

describe("foyer des sciarides à la surface du bac", () => {
  const localLink = [{ from: "east", to: "west", route: "nearby" as const }];
  it("distingue moucherons, larves et dégâts, sans publier la cause", () => {
    const first = start("SCIARIDS");
    expect(view(east(first)).symptoms).toEqual(["De petits moucherons sombres restent près du substrat."]);
    const inspected = apply(first, { id: "inspect-gnat", incidentId: "original", action: "inspect" });
    expect(view(east(inspected)).symptoms.join(" ")).toContain("larves");
    expect(view(east(inspected))).not.toHaveProperty("cause");
    expect(impact(inspected, "east")).toEqual(impact(first, "east"));
  });
  it("compare les mêmes bacs, avec et sans isolement, au même jour", () => {
    const first = advance(start("SCIARIDS"), 3, localLink);
    const isolated = apply(first, { id: "isolate-gnat", incidentId: "original", action: "isolate" });
    const control = advance(first, 4, localLink), protectedNeighbor = advance(isolated, 4, localLink);
    expect(control.incidents.map(i=>i.zoneId)).toEqual(["east","west"]);
    expect(protectedNeighbor.incidents.map(i=>i.zoneId)).toEqual(["east"]);
    expect(east(control).pressure).toBe(east(protectedNeighbor).pressure);
    expect(impact(protectedNeighbor,"east")).toEqual(impact(control,"east"));
    expect(impact(control,"east").yieldLoss).toBeGreaterThan(0);
    expect(advance(protectedNeighbor,7,localLink).incidents.map(i=>i.zoneId)).toEqual(["east"]);
    expect(advance(protectedNeighbor,10,localLink).incidents.map(i=>i.zoneId)).toEqual(["east","west"]);
  });
  it("n’invente pas de traitement ni d’autre voie de propagation", () => {
    const first = start("SCIARIDS");
    const wrong = apply(first, { id:"wrong-gnat", incidentId:"original", action:"CARE-BLUE-TRAPS" });
    const done = advance(wrong,4,localLink);
    expect(done.interventions[0].effect).toBe("unmatched");
    expect(done.incidents).toEqual(advance(first,4,localLink).incidents);
    expect(advance(first,6,[{from:"east",to:"west",route:"tools"}]).incidents).toHaveLength(1);
    expect(isKqIncidentState(JSON.parse(JSON.stringify(done)))).toBe(true);
  });
});

describe("interventions et conséquences", () => {
  it("même foyer, même soin et même jet : agir tôt préserve plus que réagir au milieu ou tard", () => {
    const scenarios = [0, 3, 5].map(day => advance(apply(advance(start(), day, edges), treatment), 9, edges));
    const [early, mid, late] = scenarios.map(s => gameSummary(s));
    expect(early.east.yieldLoss).toBe(0);
    expect(mid.east.yieldLoss).toBeGreaterThan(early.east.yieldLoss);
    expect(late.east.yieldLoss).toBeGreaterThan(mid.east.yieldLoss);
    expect(early.zones).toEqual(["east"]);
    expect(late.zones).toEqual(["east", "west", "far"]);
    expect(early.east.cbdLoss).toBe(late.east.cbdLoss);
    expect(early.east.terpeneLoss).toBe(late.east.terpeneLoss);
  });

  it("l’action inadaptée ne change pas l’évolution, même à la réussite parfaite", () => {
    const s = start();
    const wrong = apply(s, { ...treatment, action: "CARE-IRON" });
    expect(wrong.interventions).toHaveLength(1);
    expect(wrong.interventions[0].effect).toBe("pending");
    expect(apply(wrong, treatment)).toBe(wrong);
    const evaluated = advance(wrong, 6, edges);
    const untreated = advance(s, 6, edges);
    expect(evaluated.interventions[0].effect).toBe("unmatched");
    expect(evaluated.incidents).toStrictEqual(untreated.incidents);
    expect(apply(evaluated, treatment)).toBe(evaluated);
  });

  it("enregistre un geste sur une case sans foyer, sans traiter un incident apparu entre-temps", () => {
    const empty = create(14);
    const command = {id:"same-charge",target:{zoneId:"east",x:0,y:0},action:"CARE-PHYTOSEIULUS"};
    const paid = queueKqUnfocusedIntervention(empty, command);
    expect(paid.unfocusedInterventions?.[0]).toMatchObject({ day:14,dueDay:16,effect:"pending" });
    expect(queueKqUnfocusedIntervention(paid, command)).toBe(paid);
    const grow = (s: KqIncidentState) => advance(seed(advance(s,15,edges),
      {id:"new-arrival",zoneId:"east",cause:"MITES",day:15}),17,edges);
    const done = grow(paid);
    expect(done.unfocusedInterventions?.[0].effect).toBe("unmatched");
    expect(done.incidents).toEqual(grow(empty).incidents);
    expect(isKqIncidentState(JSON.parse(JSON.stringify(paid)))).toBe(true);
    expect(isKqIncidentState(JSON.parse(JSON.stringify(done)))).toBe(true);
  });

  it("le dé ne supprime pas le délai et n’annule jamais les pertes irréversibles", () => {
    const s = advance(start(), 6, edges);
    const perfect = apply(s, treatment);
    const failure = apply(s, { ...treatment, roll: "failure" });
    expect(east(perfect).pressure).toBe(east(s).pressure);
    expect(east(advance(perfect, 7, edges)).pressure).toBe(east(advance(failure, 7, edges)).pressure);
    const best = advance(perfect, 8, edges);
    const worst = advance(failure, 8, edges);
    expect(east(best).pressure).toBeLessThan(east(worst).pressure);
    expect(impact(best, "east").qualityLoss).toBeGreaterThanOrEqual(impact(s, "east").qualityLoss);
    expect(apply(best, { ...treatment, roll: "failure" })).toBe(best);
  });

  it("un foyer tardif peut être maîtrisé mais le bilan ne retrouve pas zéro", () => {
    let current = advance(start(), 5, []);
    const permanent = impact(current, "east").yieldLoss;
    for (let n = 0; n < 20 && east(current).pressure; n++) {
      current = advance(apply(current, { ...treatment, id: "followup-" + n }), current.day + 2, []);
    }
    expect(view(east(current)).stage).toBe("controlled");
    expect(impact(current, "east").yieldLoss).toBeGreaterThanOrEqual(permanent);
    const stable = advance(current, current.day + 30, []);
    expect(impact(stable, "east").yieldLoss).toBe(impact(current, "east").yieldLoss);
    expect(impact(stable, "east").recoverableStress).toBe(0);
  });

  it("l’état d’observation n’expose pas les causes, ni ne déclenche de dommage", () => {
    const s = start();
    const observed = apply(s, { id: "inspect-1", incidentId: "original", action: "inspect" });
    expect(view(east(observed)).symptoms).toHaveLength(2);
    expect(view(east(observed))).not.toHaveProperty("cause");
    expect(view(east(observed))).not.toHaveProperty("sourceId");
    expect(impact(observed, "east")).toEqual(impact(s, "east"));
  });

  it("borne le bilan pour une longue absence et ne change pas toutes les dimensions", () => {
    const s = advance(start("MILDEW"), 100, []);
    expect(impact(s, "east")).toEqual({ yieldLoss: 32, qualityLoss: 32, cbdLoss: 0, terpeneLoss: 32, recoverableStress: 8 });
    expect(impact(s, "west")).toEqual({ yieldLoss: 0, qualityLoss: 0, cbdLoss: 0, terpeneLoss: 0, recoverableStress: 0 });
  });
});

describe("validation des sauvegardes techniques", () => {
  it("accepte des sauvegardes rechargées avec observations, effets à venir et foyers liés", () => {
    const s = advance(start(), 5, edges);
    const observed = apply(s, { id: "inspect-1", incidentId: "original", action: "inspect" });
    const withCare = apply(observed, treatment);
    expect(isKqIncidentState(JSON.parse(JSON.stringify(withCare)))).toBe(true);
    expect(isKqIncidentState(JSON.parse(JSON.stringify(advance(withCare, 9, edges))))).toBe(true);
    expect(isKqIncidentState(create(100000))).toBe(true);
  });

  it("refuse les faux reçus, événements dupliqués, dégâts impossibles et relations invalides", () => {
    const s = apply(start(), treatment);
    expect(isKqIncidentState({ ...s, day: -1 })).toBe(false);
    expect(isKqIncidentState({ ...s, incidents: [s.incidents[0], s.incidents[0]] })).toBe(false);
    expect(isKqIncidentState({ ...s, incidents: [{ ...s.incidents[0], pressure: 101 }] })).toBe(false);
    expect(isKqIncidentState({ ...s, incidents: [{ ...s.incidents[0], permanent: { yieldLoss: -4 } }] })).toBe(false);
    expect(isKqIncidentState({ ...s, interventions: [s.interventions[0], s.interventions[0]] })).toBe(false);
    expect(isKqIncidentState({ ...s, interventions: [{ ...s.interventions[0], incidentId: "outside" }] })).toBe(false);
    expect(isKqIncidentState({ ...s, interventions: [{ ...s.interventions[0], dueDay: 0 }] })).toBe(false);
    expect(isKqIncidentState({ ...s, interventions: [{ ...s.interventions[0], action: "invented" }] })).toBe(false);
  });

  it("suit le bon complément sans toucher aux autres causes", () => {
    const supplement = { id: "s1", incidentId: "original", action: "nutrition-supplement" };
    const acted = (cause: KqIncidentCause) => advance(apply(start(cause), supplement), 1, []);
    expect(east(acted("CALCIUM")).pressure).toBe(0);
    expect(east(acted("MAGNESIUM")).pressure).toBe(0);
    expect(acted("IRON").interventions[0].effect).toBe("unmatched");
  });

  it("l’entretien ne guérit pas mais peut retarder la progression vers une autre zone", () => {
    const before = advance(start(), 3, edges);
    const maintained = advance(apply(before, { id: "entretien", incidentId: "original", action: "maintain" }), 5, edges);
    expect(maintained.incidents).toHaveLength(1);
    expect(east(maintained)).toMatchObject({ pressure: 99, permanent: { yieldLoss: 12 } });
    expect(maintained.interventions[0].effect).toBe("contained");
  });
});

describe("readout des soins sur le plan", () => {
  const bed = (id: string) => ({ id, width: 2, height: 2 });
  it("affiche uniquement le soin enregistré du bon bac, sans exposer de cause", () => {
    const initial = start("THRIPS");
    for (const action of ["inspect", "isolate", "water"]) {
      expect(getKqRoomIncidentTreatment(apply(initial, { id: action, action, incidentId: "original" }), bed("east"))).toBeUndefined();
    }
    const saved = apply(initial, { id: "one", action: "CARE-ORIUS", incidentId: "original" });
    expect(getKqRoomIncidentTreatment(saved, bed("east"))).toEqual({ code: "CARE-ORIUS", status: "pending", daysToReview: 2 });
    expect(getKqRoomIncidentTreatment(saved, bed("west"))).toBeUndefined();
    expect(getKqRoomIncidentTreatment(advance(saved, 2, []), bed("east"))).toEqual({ code: "CARE-ORIUS", status: "effective" });
    expect(getKqRoomIncidentTreatment(advance(saved, 5, []), bed("east"))).toBeUndefined();
  });
});

describe.each(["CARE-ESSAI-LARVES", "CARE-STRATIOLAELAPS"])("auxiliaire du sol %s", action => {
  const localEdges = [{ from: "east", to: "west", route: "nearby" as const }];
  const aid = { id: "soil-care", incidentId: "original", action };
  const isolation = { id: "isolation", incidentId: "original", action: "isolate" };
  it("sépare la protection immédiate du voisin et la baisse différée du foyer", () => {
    const before = advance(start("SCIARIDS", 9), 12, localEdges);
    const queued = apply(before, aid);
    expect(isKqIncidentState(JSON.parse(JSON.stringify(queued)))).toBe(true);
    expect(queued.interventions[0]).toMatchObject({ dueDay: 14, effect: "pending" });
    const [control, isolate, treat, both] = [before, apply(before, isolation), queued, apply(queued, isolation)];
    const adjacent = (s: KqIncidentState) => s.incidents.some(i => i.zoneId === "west");
    const day13 = [control, isolate, treat, both].map(s => advance(s, 13, localEdges));
    expect(day13.map(adjacent)).toEqual([true, false, true, false]);
    const day14 = day13.map(s => advance(s, 14, localEdges));
    expect(day14.map(s => east(s).pressure)).toEqual([64, 64, 18, 18]);
    expect(day14.map(s => east(s).permanent.yieldLoss)).toEqual([4, 4, 2, 2]);
    expect(advance(day14[3], 14, localEdges)).toBe(day14[3]);
  });
  it("agit plus tôt sans récupérer les pertes tardives, et ne traite pas un autre foyer", () => {
    const early = advance(apply(start("SCIARIDS", 9), aid), 14, localEdges);
    const lateInitial = advance(start("SCIARIDS", 9), 15, localEdges);
    const late = advance(apply(lateInitial, aid), 17, localEdges);
    const wrong = advance(apply(start("THRIPS", 9), aid), 11, []);
    expect(east(early).pressure).toBe(0);
    expect(east(late).pressure).toBeGreaterThan(0);
    expect(east(late).permanent.yieldLoss).toBeGreaterThanOrEqual(east(lateInitial).permanent.yieldLoss);
    expect(late.incidents.some(i => i.zoneId === "west")).toBe(true);
    expect(wrong.interventions[0].effect).toBe("unmatched");
  });
});
