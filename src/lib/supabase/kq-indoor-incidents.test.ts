import { describe, expect, it, vi } from "vitest";
import { startKqGame } from "../kanab-quest-game";
import { KQ_FAST_GAME_DAY_MS, KQ_LEGACY_GAME_DAY_MS } from "../kanab-quest-game-clock";
import { kqDay, publicKqIncidentRun } from "../kanab-quest-incident-run";
import { createKqIncidentState, type KqIncidentState } from "../kanab-quest-incidents";
import { encodeKqSave, parseKqGameSave } from "../kanab-quest-persistence";
import { createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseRunSnapshot } from "../kanab-quest-warehouse";
import { createKqIndoorIncidents } from "./kq-indoor-incidents";
import { settleKqIncidents } from "./kanab-quest-incidents-backend";

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), care: vi.fn() }));
vi.mock("./admin", () => ({ createSupabaseServiceClient: () => mocks }));
vi.mock("./kanab-quest-warehouse-care-backend", () => ({ getKqWarehouseCare: mocks.care }));

const origin = "2026-07-01T00:00:00.000Z";
const start = Date.parse(origin);
const planted = start + 9 * KQ_FAST_GAME_DAY_MS;
const owner = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const id = "fac15d1d-6108-4fd8-afa5-212c2fd18103";

function fixture(simulation: KqIncidentState) {
  const base = createKqWarehouseStarter();
  const zone = { ...base.zones[0], id: "bac", name: "Bac", x: 1, y: 1, width: 1, height: 1 };
  const plan = getKqWarehouseQuote({ ...base, zones: [zone] }).nextState;
  const state = startKqGame(500, { warehouse: getKqWarehouseRunSnapshot(plan, 0, zone.id), careInvestigations: true });
  return { ...state, incidentVersion: 1 as const, incidentSimulation: simulation };
}

describe("Basilic des nouveaux semis intérieurs", () => {
  it("réserve les seules arrivées de pucerons du calendrier existant sur une période complète", () => {
    const ages = [0, 0, 0, 0];
    for (let seed = 0; seed < 7 * 13 * 5 * 4; seed++) {
      const plan = createKqIndoorIncidents(origin, planted, start, seed);
      if (Math.floor(seed / 7) % 13 !== 2 || seed % 5 === 0) {
        expect(plan.basilArrival).toBeUndefined();
        continue;
      }
      expect(plan.basilArrival?.day).toBe(10 + 2 + seed % 4);
      ages[seed % 4]++;
    }
    expect(ages).toEqual([28, 28, 28, 28]);
  });

  it.each([undefined, start - 1, start + 4 * KQ_LEGACY_GAME_DAY_MS + 1])(
    "date le début du jour même après un semis en cours de journée et une bascule à %s", cutover => {
      const at = start + 2.5 * KQ_LEGACY_GAME_DAY_MS;
      const simulation = createKqIndoorIncidents(origin, at, cutover, 14);
      const plan = simulation.basilArrival!;
      expect(plan.day).toBe(kqDay(origin, at, cutover) + 4);
      expect(kqDay(origin, Date.parse(plan.at) - 1, cutover)).toBe(plan.day - 1);
      expect(kqDay(origin, Date.parse(plan.at), cutover)).toBe(plan.day);
    });

  it("préserve le plan privé au rechargement sans révéler le futur", () => {
    const state = fixture(createKqIndoorIncidents(origin, planted, start, 14));
    const restored = parseKqGameSave(encodeKqSave(state));
    expect(restored?.incidentSimulation).toEqual(state.incidentSimulation);
    const visible = publicKqIncidentRun(state);
    expect(visible).not.toHaveProperty("incidentSimulation");
    expect(JSON.stringify(visible)).not.toMatch(/basilArrival|seedKey|myzus-persicae/);
  });

  it.each(["preuve", "trop tôt", "absente", "autre bac", "ancien semis"])(
    "ne crédite que le bon reçu à la bonne date lors du rattrapage serveur (%s)", async mode => {
      vi.clearAllMocks();
      const modern = createKqIndoorIncidents(origin, planted, start, 14);
      const legacy = { ...createKqIncidentState(10), seedKey: 14, extendedSchedule: true as const,
        soilSchedule: true as const, nutritionNeedsEvidence: true as const };
      const state = fixture(mode === "ancien semis" ? legacy : modern);
      const row = { id, state, started_at: new Date(planted).toISOString(), updated_at: origin };
      const query = { select: () => query, eq: () => query, is: () => query, limit: () => ({ data: [row] }) };
      mocks.from.mockReturnValue(query);
      mocks.rpc.mockImplementation(async (name: string) => {
        if (name === "rpc_kq_incident_clock_cutover") return { data: origin };
        if (name === "rpc_kq_basil_arrival_evidence") return mode === "absente" ? { error: { code: "PGRST202" } }
          : { data: [{ runId: mode === "autre bac" ? owner : id, day: 14, eligible: true }] };
        if (name === "rpc_kq_settle_incidents") return { data: true };
        throw new Error(name);
      });
      const now = Date.parse(modern.basilArrival!.at) - (mode === "trop tôt" ? 1 : 0);
      await settleKqIncidents(owner, { serverNow: new Date(now).toISOString(), businessStartedAt: origin });
      const expectsReceipt = mode !== "trop tôt" && mode !== "ancien semis";
      expect(mocks.care).toHaveBeenCalledTimes(expectsReceipt ? 1 : 0);
      expect(mocks.rpc.mock.calls.filter(([name]) => name === "rpc_kq_basil_arrival_evidence"))
        .toHaveLength(expectsReceipt ? 1 : 0);
      const batch = mocks.rpc.mock.calls.find(([name]) => name === "rpc_kq_settle_incidents")![1];
      const result: KqIncidentState = batch.p_runs[0].simulation;
      expect(result.basilArrival?.blocked).toBe(mode === "preuve" ? true : undefined);
      if (mode === "preuve" || mode === "trop tôt") expect(result.incidents).toEqual([]);
      else {
        expect(result.incidents[0].cause).toBe("APHIDS");
        expect(result.incidents[0].pestSpecies).toBe(mode === "ancien semis" ? undefined : "myzus-persicae");
      }
    });
});
