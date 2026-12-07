import { describe, expect, it } from "vitest";
import type { KqGameState } from "./kanab-quest-game";
import type { KqIncidentView } from "./kanab-quest-incident-run";
import { getKqPlacardResume } from "./kanab-quest-hub";
import { getKqVillageCultureActivity, parseKqVillageCultureActivity } from "./kanab-quest-village-activity";

const now = "2026-12-04T10:00:00Z";
const until = "2026-12-04T11:00:00Z";
const firstId = "11111111-1111-4111-8111-111111111111";
const secondId = "22222222-2222-4222-8222-222222222222";
const waiting = { phase: "prepare", stageIndex: 2, cultureCycle: { events: [{ status: "upcoming", opensAt: until }] } } as KqGameState;
const run = (state: KqGameState, runId = firstId) => ({ state, runId });
const sector = { zoneId: "zone", x: 1, y: 1 };
const incidentView = (stage: KqIncidentView["observations"][number]["stage"], pending = false) => ({
  observations: [{ stage, symptoms: ["Un signe public"], observedDay: pending ? 1 : undefined, awaitingEffect: pending, sector }],
  pendingSectors: pending ? [sector] : [],
} as KqIncidentView);
const snapshot = { activeRun: true, readyLotCount: 1, availableFlowerCount: 0 };
const storage = { serverNow: now, lots: [] };

describe("Village: reprendre la bonne activité", () => {
  it("chooses the most urgent living incident, without exporting a diagnosis or overriding the player's next action", () => {
    const activity = getKqVillageCultureActivity([run({ ...waiting, incidentView: incidentView("early") }), run({ ...waiting, incidentView: incidentView("lasting") }, secondId)], now);
    expect(activity).toEqual({ kind: "inspect", runId: secondId });
    const resume = getKqPlacardResume(snapshot, storage, undefined, { status: "unavailable" }, activity);
    expect(resume).toMatchObject({ kind: "inspection", tone: "attention", primary: { buttonLabel: "Examiner la culture", options: { runId: secondId, focusCare: true } } });
    expect(resume.factActions).toContainEqual(expect.objectContaining({ id: "ready-lots", destination: "market" }));
  });

  it("prefers an available sale to an actual future event, without losing the date or run", () => {
    const activity = getKqVillageCultureActivity([run(waiting)], now);
    expect(activity).toEqual({ kind: "waiting", runId: firstId, until, waitingFor: "dice" });
    const resume = getKqPlacardResume(snapshot, storage, undefined, undefined, activity);
    expect(resume).toMatchObject({ kind: "market", primary: { destination: "market" } });
    expect(resume.factActions).toContainEqual(expect.objectContaining({ id: "culture", options: { runId: firstId }, summary: expect.stringContaining("Prochain lancer") }));
    const onlyWait = getKqPlacardResume({ ...snapshot, readyLotCount: 0 }, storage, undefined, undefined, activity);
    expect(onlyWait).toMatchObject({ kind: "culture-waiting", tone: "waiting" });
    expect(onlyWait.factActions.map(item => item.destination)).toEqual(["missions", "school"]);
  });

  it("waits for the server to confirm the dice even after the planned time", () => {
    const stale = getKqVillageCultureActivity([run(waiting)], until);
    expect(stale).toEqual({ kind: "checking", runId: firstId, until, waitingFor: "dice" });
    expect(parseKqVillageCultureActivity(stale)).toEqual(stale);
    expect(getKqPlacardResume({ ...snapshot, readyLotCount: 0 }, storage, undefined, undefined, stale)).toMatchObject({
      kind: "culture-waiting", tone: "waiting", primary: { title: "La disponibilité des dés reste à confirmer", options: { runId: firstId } },
    });
    const confirmedState = { ...waiting, stageIndex: 0, cultureCycle: { events: [{ status: "available", opensAt: until }] } } as KqGameState;
    const ready = getKqVillageCultureActivity([run(confirmedState)], until);
    expect(ready).toEqual({ kind: "ready", runId: firstId, confirmedDice: true });
    expect(parseKqVillageCultureActivity(ready)).toEqual(ready);
  });

  it("keeps the normal first-time path, including when there is no culture snapshot", () => {
    expect(getKqPlacardResume({ ...snapshot, activeRun: false, readyLotCount: 0 }, storage).kind).toBe("new-culture");
    expect(getKqPlacardResume(snapshot, storage).kind).toBe("culture");
  });

  it("does not mistake healed incidents or an already inspected pending care for a fresh emergency", () => {
    for (const view of [incidentView("controlled"), incidentView("advanced", true)]) {
      expect(getKqVillageCultureActivity([run({ ...waiting, incidentView: view })], now)?.kind).toBe("waiting");
    }
    expect(getKqVillageCultureActivity([run({ ...waiting, incidentView: incidentView("early"), cultureDead: true })], now)).toBeNull();
  });

  it("does not announce waiting if there is another usable run or the clock is unconfirmed", () => {
    expect(getKqVillageCultureActivity([run(waiting), run({ ...waiting, phase: "rolled" }, secondId)], now)).toEqual({ kind: "ready", runId: secondId });
    expect(getKqVillageCultureActivity([run(waiting)], "not a clock")).toBeNull();
    expect(parseKqVillageCultureActivity({ kind: "inspect", runId: "?run=unsafe" })).toBeNull();
  });
});
