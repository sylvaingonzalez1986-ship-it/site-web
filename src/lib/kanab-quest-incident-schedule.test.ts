import { describe, expect, it } from "vitest";
import { getKqHarvestBreakdown, advanceKqStage, startKqGame, getKqRunProjection, resolveKqStage, rollKqDice } from "./kanab-quest-game";
import { publicKqIncidentRun, kqDay, kqIncidentSector } from "./kanab-quest-incident-run";
import { KQ_LIVE_INCIDENT_CAUSES, kqSettledIncidentRuns, type KqLiveIncidentRun } from "./kanab-quest-incident-schedule";
import { bindKqIncidentDecisionRoll, closeKqIncidentsAtHarvest, createKqIncidentState, getKqIncidentZoneImpact, seedKqIncident, queueKqIncidentIntervention, queueKqUnfocusedIntervention } from "./kanab-quest-incidents";
import { createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import { encodeKqSave, parseKqGameSave } from "./kanab-quest-persistence";
import { getKqCannabinoidReport, getKqCareProduct, getKqTerpeneReport } from "./kanab-quest-care";
import { getKqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { isKqRunSector } from "./kanab-quest-care-spatial";

function fixture(blocked = false) {
  const base = createKqWarehouseStarter();
  const zones = ["A", "B", "C"].map((id, i) => ({ ...base.zones[0], id, name: id, width: 1, height: 1, x: i * 2 + 1, y: 1 }));
  const plan = getKqWarehouseQuote({ ...base, zones }).nextState;
  if (blocked) plan.partitions = [{ id: "wall", axis: "y", x: 2, y: 0, length: 3 }];
  return zones.map(({ id }): KqLiveIncidentRun => {
    const state = startKqGame(500, { warehouse: getKqWarehouseRunSnapshot(plan, 0, id), careInvestigations: true });
    const simulation = id === "A" ? seedKqIncident(createKqIncidentState(1), { id: "a1", zoneId: "A", cause: "MITES", day: 1 })
      : createKqIncidentState(1);
    return { state: { ...state, incidentVersion: 1, incidentSimulation: simulation },
      id, updatedAt: "unchanged", plantedDay: 1, simulation };
  });
}
const slices = (runs: KqLiveIncidentRun[], day: number) => kqSettledIncidentRuns(runs, day);
describe("incidents des cultures indépendantes", () => {
  it("rattrape et conserve les cohortes uniquement dans leur bac, y compris si les deux horloges diffèrent", () => {
    const runs=fixture();
    const [a,b]=runs;
    const planted=queueKqIncidentIntervention(a.simulation,{id:"72000000-0000-4000-8000-000000000033:a1",
      incidentId:"a1",action:"CARE-PHYTOSEIULUS"});
    const available={...a,simulation:planted};
    const early=slices([available,b],4)[0];
    const direct=slices([available,b],7);
    const staggered=slices([{...available,simulation:early.simulation},b],7);
    expect(staggered[0].simulation.pbiCohorts).toEqual(direct[0].simulation.pbiCohorts);
    expect(staggered[0].simulation.pbiCohorts).toMatchObject([{zoneId:"A",code:"CARE-PHYTOSEIULUS"}]);
    expect(staggered[1].simulation.pbiCohorts).toBeUndefined();
    const restored=parseKqGameSave(encodeKqSave({...a.state,incidentSimulation:staggered[0].simulation}));
    expect(restored?.incidentSimulation?.pbiCohorts).toEqual(staggered[0].simulation.pbiCohorts);
  });
  it("ne rejoue pas le tirage J3 d’un bac restauré à J3 ou J8 quand ses voisins reviennent de J1", () => {
    const runs = fixture().map(r => ({ ...r, simulation: { ...createKqIncidentState(1), seedKey: r.id === "A" ? 84 : 0,
      extendedSchedule: true as const, soilSchedule: true as const } }));
    const expected = slices(runs.slice(0, 1), 9)[0].simulation.incidents;
    expect(expected.map(i => i.id)).toEqual(["A-3"]);
    for (const day of [3, 8]) {
      const current = slices(runs, day)[0].simulation;
      const mixed = [{ ...runs[0], simulation: current }, ...runs.slice(1)];
      expect(slices(mixed, day - 1)).toEqual([]);
      const recovered = slices(mixed, 9);
      expect(recovered[0].simulation.incidents).toEqual(expected);
      recovered.forEach(({ simulation }, i) => {
        expect(parseKqGameSave(encodeKqSave({ ...runs[i].state, incidentSimulation: simulation }))?.incidentSimulation).toEqual(simulation);
      });
      expect(slices(mixed.map((r, i) => ({ ...r, simulation: recovered[i].simulation })), 9)).toEqual([]);
      const prevented = { ...mixed[0], simulation: { ...current, incidents: [] } };
      expect(slices([prevented, ...mixed.slice(1)], 9)[0].simulation.incidents).toEqual([]);
    }
  });
  it("reconstruit une seule fois les mêmes journées à la reconnexion, sans toucher les zones non exposées", () => {
    const runs = fixture();
    const jumped = slices(runs, 6);
    expect(jumped.map(r => r.simulation.incidents.length)).toEqual([1, 1, 0]);
    const partial = slices(runs, 4);
    const replay = runs.map((r, i) => ({ ...r, simulation: partial[i].simulation }));
    const steps = slices(replay, 6);
    expect(steps.map(r => [r.simulation.day, r.simulation.incidents, r.simulation.interventions]))
      .toEqual(jumped.map(r => [r.simulation.day, r.simulation.incidents, r.simulation.interventions]));
    expect(jumped[1].simulation.recapFrom).toBe(1);
    expect(slices(replay, 4)).toEqual([]);
  });
  it("une cloison bloque la propagation et un semis tardif n’est pas ciblé rétroactivement", () => {
    const runs = fixture(true);
    expect(slices(runs, 6).map(r => r.simulation.incidents.length)).toEqual([1, 0, 0]);
    const plain = fixture();
    plain[1] = { ...plain[1], plantedDay: 6, simulation: createKqIncidentState(6) };
    expect(slices(plain, 6).map(r => r.simulation.incidents.length)).toEqual([1, 0, 0]);
  });
  it("restitue le résultat d’une case vide uniquement dans sa culture", () => {
    const runs = fixture();
    const b=runs[1];
    const target={zoneId:"B",x:0,y:0};
    b.simulation=queueKqUnfocusedIntervention(b.simulation,{id:"empty-cell",target,action:"CARE-PHYTOSEIULUS"});
    const recover = (index: number, day: number) => publicKqIncidentRun({
      ...runs[index].state, incidentSimulation:slices(runs,day)[index].simulation,
    }).incidentView;
    expect(recover(1,2)?.pendingSectors).toEqual([target]);
    expect(recover(1,3)?.recent).toEqual([{day:1,dueDay:3,status:"unmatched",sector:target}]);
    expect(recover(1,3)?.pendingSectors).toEqual([]);
    expect(recover(0,3)?.recent).toEqual([]);
  });
  it("ne transmet jamais la cause, sa source ou la simulation brute au joueur", () => {
    const runs = fixture();
    const updated = { ...runs[1].state, incidentSimulation: slices(runs, 6)[1].simulation };
    const publicState = publicKqIncidentRun(updated);
    expect(JSON.stringify(publicState)).not.toContain("incidentSimulation");
    expect(JSON.stringify(publicState.incidentView)).not.toMatch(/MITES|sourceId|cause/);
    expect(publicState.incidentView?.observations).toHaveLength(1);
    const cell = kqIncidentSector(updated, "a1");
    if (!cell) throw new Error("La zone de recette doit avoir une case d’incident.");
    expect(isKqRunSector(updated, cell)).toBe(true);
    expect(parseKqGameSave(encodeKqSave(updated))?.incidentSimulation).toEqual(updated.incidentSimulation);
  });
  it("ajoute les sciarides uniquement au nouveau tirage, sans transformer les anciennes sauvegardes", () => {
    const [base] = fixture();
    const simulation = { ...createKqIncidentState(1), seedKey: 84, extendedSchedule: true as const };
    const previous = slices([{...base,simulation}],6)[0].simulation;
    const updated = slices([{...base,simulation:{...simulation,soilSchedule:true}}],6)[0].simulation;
    expect(previous.incidents[0].cause).toBe("MITES");
    expect(updated.incidents[0].cause).toBe("SCIARIDS");
    expect(updated.soilSchedule).toBe(true);
    expect(publicKqIncidentRun({...base.state,incidentSimulation:updated}).incidentSimulation).toBeUndefined();
  });
  it("ne tire plus de carences sans relevé pour les nouveaux semis, sans redistribuer les autres tirages", () => {
    const [base] = fixture();
    const seen = new Set<string>();
    const skipped = new Set(["NITROGEN", "MAGNESIUM", "IRON", "CALCIUM", "PHOSPHORUS", "POTASSIUM"]);
    for (let seedKey = 0; seedKey < 182; seedKey++) {
      const plan = { ...createKqIncidentState(1), seedKey, extendedSchedule: true as const, soilSchedule: true as const };
      const previous = slices([{...base, simulation: plan}], 8)[0].simulation;
      const updated = slices([{...base, simulation: {...plan, nutritionNeedsEvidence:true}}], 8)[0].simulation;
      expect(updated.nutritionNeedsEvidence).toBe(true);
      const cause = previous.incidents[0]?.cause;
      if(cause) seen.add(cause);
      expect(updated.incidents).toEqual(cause && skipped.has(cause) ? [] : previous.incidents);
    }
    expect([...skipped].every(cause=>seen.has(cause))).toBe(true);
    expect([...seen]).toEqual(expect.arrayContaining(["THRIPS","APHIDS","MITES","SCIARIDS","MILDEW","ROOTS","HEAT"]));
  });

  it("ne transforme ni l’historique ni une carence déjà enregistrée à la reprise", () => {
    const [base] = fixture();
    const initial = {...createKqIncidentState(1),seedKey:21,extendedSchedule:true as const,soilSchedule:true as const};
    const historical = slices([{...base,simulation:initial}],8)[0].simulation;
    expect(historical.incidents[0]?.cause).toBe("NITROGEN");
    expect(historical.nutritionNeedsEvidence).toBeUndefined();
    const initialNew = {...initial,nutritionNeedsEvidence:true as const};
    const started = seedKqIncident(initialNew, {id:"examen-a",zoneId:"A",cause:"NITROGEN",day:1});
    const direct = slices([{...base,simulation:started}],8)[0].simulation;
    const early = slices([{...base,simulation:started}],3)[0].simulation;
    const restored = parseKqGameSave(encodeKqSave({...base.state,incidentSimulation:early}));
    expect(restored?.incidentSimulation).toEqual(early);
    const later = slices([{...base,simulation:restored!.incidentSimulation!}],8)[0].simulation;
    expect(later.incidents).toEqual(direct.incidents);
    expect(later.incidents.map(i=>i.id)).toEqual(["examen-a"]);
    expect(publicKqIncidentRun({...base.state,incidentSimulation:later}).incidentSimulation).toBeUndefined();
    expect(slices([{...base,simulation:later}],8)).toEqual([]);
  });

  it("conserve l’âge existant au changement d’horloge, puis tourne trois fois plus vite", () => {
    const origin = "2026-12-01T00:00:00Z";
    const cutover = Date.parse("2026-12-02T00:00:00Z");
    expect(kqDay(origin, cutover, cutover)).toBe(kqDay(origin, cutover));
    expect(kqDay(origin, cutover + 80 * 60_000 - 1, cutover)).toBe(7);
    expect(kqDay(origin, cutover + 80 * 60_000, cutover)).toBe(8);
    expect(kqDay(origin, cutover + 4 * 3_600_000, cutover)).toBe(10);
    expect(kqDay(origin, cutover + 4 * 3_600_000)).toBe(8);
  });
  it("conserve les tirages des anciennes parties et couvre douze causes pour les nouveaux semis", () => {
    const [base] = fixture();
    const simulated = (draw: number, extended: boolean) => {
      const simulation = { ...createKqIncidentState(1), seedKey: draw, ...(extended ? {extendedSchedule: true as const} : {}) };
      return slices([{...base, simulation}], 6)[0].simulation;
    };
    const seeded = Array.from({length: 84}, (_, draw) => simulated(draw, true));
    expect(new Set(seeded.flatMap(s => s.incidents.map(i => i.cause)))).toEqual(new Set(KQ_LIVE_INCIDENT_CAUSES));
    expect(simulated(56, false).incidents[0].cause).toBe("MITES");
    expect(simulated(56, true).incidents[0].cause).toBe("PHOSPHORUS");
    expect(simulated(56, true).extendedSchedule).toBe(true);
  });
  it("garde les mêmes reçus si la base renvoie les cultures dans un autre ordre", () => {
    const [a,b,c] = fixture();
    c.simulation = seedKqIncident(c.simulation,{ id:"c1", zoneId:"C", cause:"MITES", day:1 });
    const serialize = (runs: KqLiveIncidentRun[]) => slices(runs, 6).sort((x,y)=>x.id.localeCompare(y.id));
    expect(serialize([a,b,c])).toEqual(serialize([c,b,a]));
    expect(serialize([a,b,c])[1].simulation.incidents).toHaveLength(1);
  });
  it("une prévention installée influence la propagation sans déplacer les cultures", () => {
    const runs = fixture();
    const b = runs[1];
    // Use the real preparation ledger. A screened entrance plus routine checks
    // produces 87.5% protection for this fixture; the deterministic draw chooses a blocked attempt.
    b.simulation = { ...b.simulation, extendedSchedule:true };
    b.state = { ...b.state, warehousePreparations: { B: {
      used: { "WAREHOUSE-PBI":3, "WAREHOUSE-MAINTENANCE":2 }, vacuum:true, mop:true, hygieneM2:1, irrigatedM2:0,
      entranceAirlock:true,
    } } };
    expect(slices(runs, 5)[1].simulation.incidents).toEqual([]);
    b.simulation = { ...b.simulation, extendedSchedule:undefined };
    expect(slices(runs, 5)[1].simulation.incidents).toHaveLength(1);
  });
  it("ne reporte jamais le dé d’une autre opération; un effet non arrivé est figé au passage au séchoir", () => {
    const [run] = fixture();
    const queued = queueKqIncidentIntervention(run.simulation, {id:"test-dose", incidentId:"a1", action:"CARE-PHYTOSEIULUS", decisionStage:4});
    expect(bindKqIncidentDecisionRoll(queued,3,"critical")).toBe(queued);
    const rolled = bindKqIncidentDecisionRoll(queued,4,"fragile");
    expect(bindKqIncidentDecisionRoll(rolled,4,"critical")).toBe(rolled);
    expect(rolled.interventions[0].roll).toBe("fragile");
    let prepared = run.state;
    for (let stage = 0; stage <= 4; stage++) {
      prepared = resolveKqStage(rollKqDice(prepared));
      if (stage < 4) prepared = advanceKqStage(prepared);
    }
    prepared = { ...prepared, incidentSimulation:rolled };
    expect(publicKqIncidentRun(prepared).incidentView?.observations[0].effectDueDay).toBe(3);
    const dried = advanceKqStage(prepared);
    expect(dried.stageIndex).toBe(5);
    expect(dried.incidentSimulation?.interventions[0].effect).toBe("cut_short");
    const view = publicKqIncidentRun(dried).incidentView;
    expect(view?.recent[0]).toMatchObject({ day:1,dueDay:3,status:"cut_short",sector:{zoneId:"A",x:0,y:0} });
    expect(view?.pendingSectors).toEqual([]);
    expect(parseKqGameSave(encodeKqSave(dried))?.incidentSimulation).toEqual(dried.incidentSimulation);
  });
  it("compare cinq décisions au même jour, puis vérifie la récolte persistée", () => {
    const runs = fixture();
    const compare = (label: string, wait: number, action?: string) => {
      const atDecision = wait > 1 ? slices(runs, wait) : runs;
      const treated = action ? queueKqIncidentIntervention(atDecision[0].simulation, {
        id: "00000000-0000-4000-8000-000000000221:a1", incidentId: "a1", action, roll: "critical",
      }) : atDecision[0].simulation;
      const fromCare = atDecision.map((r, i) => ({
        ...runs[i], simulation: i === 0 ? treated : r.simulation,
      }));
      const base = fromCare[0];
      const atHarvest = slices(fromCare, 9);
      const last = atHarvest[0].simulation;
      // Resolve the same six stages with the same seed. The save parser
      // requires a genuine stage history, even on a synthetic harvest.
      let prepared = base.state;
      for (let stage = 0; stage <= 5; stage++) {
        prepared = resolveKqStage(rollKqDice(prepared));
        if (stage < 5) prepared = advanceKqStage(prepared, undefined, undefined, { completeAllStages:true });
      }
      const state = { ...prepared, incidentSimulation: closeKqIncidentsAtHarvest(last), quality: 20,
        cultivationProfile: getKqBuddieCultivationProfile(base.state.varietyCode, 2) };
      const estimate = getKqRunProjection(state);
      const done = advanceKqStage(state, undefined, undefined, { completeAllStages:true });
      const restored = parseKqGameSave(encodeKqSave(done));
      expect(restored?.incidentSimulation).toEqual(done.incidentSimulation);
      if (action === "CARE-PHYTOSEIULUS") {
        expect(restored?.incidentSimulation?.pbiCohorts).toHaveLength(1);
        const prior = last.pbiCohorts?.[0];
        expect(prior?.version).toBe(2);
        expect(restored?.incidentSimulation?.pbiCohorts?.[0]).toMatchObject({
          version:2, endedDay:prior?.endedDay ?? 9, endReason:prior?.endReason ?? "harvest",
        });
      }
      const breakdown = getKqHarvestBreakdown(publicKqIncidentRun(restored!));
      expect(breakdown.finalHarvestGrams).toBe(estimate.harvestGrams);
      expect(breakdown.finalQuality).toBe(estimate.projectedQuality);
      return {
        label, decisionDay: action ? wait : null, commonDay: last.day,
        usedCharges: last.interventions.length,
        catalogCostCents: action ? getKqCareProduct(action)!.priceCents : 0,
        activePressure: last.incidents[0].pressure,
        ...getKqIncidentZoneImpact(last,"A"),
        harvestGrams: breakdown.finalHarvestGrams, quality: breakdown.finalQuality,
        zones: atHarvest.filter(r => r.simulation.incidents.length).map(r=>r.id),
        intervention: last.interventions[0]?.effect ?? null,
        cbdTotalPercent: getKqCannabinoidReport(done).totals.cbd,
        terpeneTotalPercent: getKqTerpeneReport(done)?.totalPercent,
      };
    };
    const early = compare("A",1,"CARE-PHYTOSEIULUS"), mid = compare("B",3,"CARE-PHYTOSEIULUS"),
      late = compare("C",6,"CARE-PHYTOSEIULUS"), wrong = compare("D",1,"CARE-IRON"), nothing = compare("E",1);
    if (process.env.KQ_INCIDENT_REVIEW) console.log("KQ_INCIDENT_COMPARISON", JSON.stringify({ fixture:"3 zones A-B-C",cause:"MITES",seed:500,
      initialDay:1,initialPressure:19,roll:"Réussite parfaite", commonDay:9, rows:[early,mid,late,wrong,nothing] }));
    expect(early.zones).toEqual(["A"]);
    expect(late.zones.length).toBeGreaterThan(early.zones.length);
    expect(early.harvestGrams).toBeGreaterThan(late.harvestGrams);
    expect(early.quality).toBeGreaterThan(late.quality);
    expect(early.activePressure).toBeLessThan(late.activePressure);
    expect(late.yieldLoss).toBeGreaterThan(0);
    expect(late.activePressure).toBeLessThan(nothing.activePressure);
    expect(wrong).toMatchObject({ ...nothing, label:"D",decisionDay:1,intervention:"unmatched",
      usedCharges:1,catalogCostCents:getKqCareProduct("CARE-IRON")!.priceCents });
    expect([early,mid,late].map(r=>r.usedCharges)).toEqual([1,1,1]);
    expect(early.catalogCostCents).toBeGreaterThan(0);
    expect(mid.catalogCostCents).toBe(early.catalogCostCents);
    expect(late.catalogCostCents).toBe(early.catalogCostCents);
    expect(wrong.catalogCostCents).toBeGreaterThan(0);
    expect(early.yieldLoss).toBeLessThan(mid.yieldLoss);
    expect(mid.yieldLoss).toBeLessThan(late.yieldLoss);
    expect(mid.harvestGrams).toBeGreaterThan(late.harvestGrams);
    expect(early.harvestGrams).toBeGreaterThan(mid.harvestGrams);
    expect([early,mid,late,wrong,nothing].map(r=>r.commonDay)).toEqual([9,9,9,9,9]);
    expect(nothing.cbdTotalPercent).toBe(early.cbdTotalPercent);
    expect(nothing.terpeneTotalPercent).toBe(early.terpeneTotalPercent);
  });
});

describe("Arrivée ciblée liée au basilic",()=>{
 it("a une seule décision datée, sans modifier une infestation installée",()=>{
  const [base]=fixture();
  const id="fac15d1d-6108-4fd8-afa5-212c2fd18103", plantedDay=10;
  const simulation={...createKqIncidentState(10),seedKey:14,extendedSchedule:true as const,soilSchedule:true as const,
    basilArrival:{day:14,at:"2026-12-15T12:00:00Z"}};
  const run={...base,id,plantedDay,simulation};
  const companion={...run,basilEvidence:{day:14,eligible:true}};
  expect(slices([run],14)[0].simulation.incidents).toEqual([
   expect.objectContaining({id:id+"-14",pestSpecies:"myzus-persicae",cause:"APHIDS",pressure:19})
  ]);
  expect(slices([{...run,basilEvidence:{day:15,eligible:true}}],14)[0].simulation.incidents).toHaveLength(1);
  const settled=slices([companion],18)[0].simulation;
  expect(settled.incidents).toHaveLength(0);
  expect(settled.basilArrival?.blocked).toBe(true);
  let progress:KqLiveIncidentRun["simulation"]=companion.simulation;
  for(const day of [11,12,13,14,18]) progress=slices([{...companion,simulation:progress}],day)[0].simulation;
  const one={...settled},two={...progress};
  delete one.recapFrom;
  delete two.recapFrom;
  expect(two).toEqual(one);
  const first=slices([run],14)[0].simulation;
  expect(slices([{...companion,simulation:first}],18)[0].simulation)
    .toEqual(slices([{...run,simulation:first}],18)[0].simulation);
  const legacy:KqLiveIncidentRun["simulation"]={...simulation};
  delete legacy.basilArrival;
  const unidentified=slices([{...companion,simulation:legacy}],14)[0].simulation;
  expect(unidentified).toEqual(slices([{...run,simulation:legacy}],14)[0].simulation);
  expect(unidentified.incidents).toEqual([expect.objectContaining({cause:"APHIDS",pressure:19})]);
  expect(unidentified.incidents[0].pestSpecies).toBeUndefined();
  // A pre-existing focus or other cause never receives this protection.
  const mites={...companion,simulation:{...simulation,seedKey:84,basilArrival:{...simulation.basilArrival,day:12}},basilEvidence:{day:12,eligible:true}};
  expect(slices([mites],14)[0].simulation.incidents[0].cause).toBe("SCIARIDS");
  expect(publicKqIncidentRun({...run.state,incidentSimulation:settled})).not.toHaveProperty("incidentSimulation");
 });
});
