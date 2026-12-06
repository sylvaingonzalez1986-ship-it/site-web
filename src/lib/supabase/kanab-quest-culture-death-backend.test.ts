import { beforeEach, describe, expect, it, vi } from "vitest";
// This suite exercises run/commerce operations after the culture clock has settled.
vi.mock("./kanab-quest-culture-cycle-backend", () => ({
  settleKqCultureCycles: vi.fn(async () => ({
    serverNow: "2026-10-13T12:00:00.000Z",
    businessStartedAt: null,
  })),
}));
vi.mock("./kanab-quest-staff-backend", () => ({ settleKqStaffIfAvailable: vi.fn().mockResolvedValue(undefined) }));

const mocks = vi.hoisted(() => ({ client: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient: mocks.client }));

import { applyKqPlayerRunAction } from "./kanab-quest-backend";
import { advanceKqStage, resolveKqStage, startKqGame, type KqGameState } from "../kanab-quest-game";

const userId = "11000000-0000-4000-8000-000000000001";
const runId = "11000000-0000-4000-8000-000000000002";
const updatedAt = "2026-09-22T10:00:00.000Z";

function database(state: KqGameState, status = "active") {
  const rpc = vi.fn().mockImplementation((_name: string, args: { p_next_state: KqGameState; p_flower: unknown }) => Promise.resolve({
    error: null,
    data: { state: args.p_next_state, flower: args.p_flower ? { id: "flower-1", status: "available", created_at: updatedAt } : null },
  }));
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => ({ data: { state, status, updated_at: updatedAt }, error: null }),
  };
  mocks.client.mockReturnValue({ from: (table: string) => table === "kq_flowers" ? { ...query, select: () => ({ eq: () => ({ in: async () => ({ data: [], error: null }) }) }) } : query, rpc });
  return rpc;
}

function afterStage(state: KqGameState, dice: [number, number, number]) {
  return resolveKqStage({ ...state, phase: "rolled", dice });
}

describe("server culture death persistence", () => {
  beforeEach(() => vi.clearAllMocks());

  it("persists the second zero-success stage immediately without a flower", async () => {
    const firstFailure = afterStage(startKqGame(42, { rulesVersion: 2, deckCodes: [] }), [1, 2, 3]);
    const state: KqGameState = { ...advanceKqStage(firstFailure), phase: "rolled", dice: [2, 2, 3] };
    const rpc = database(state);

    const result = await applyKqPlayerRunAction(userId, runId, "resolve");

    expect(result.state).toMatchObject({ phase: "complete", cultureDead: true, harvestGrams: 0, stageIndex: 1 });
    expect(result.state.history.map((stage) => stage.total)).toEqual([0, 0]);
    expect(result.persistedFlower).toBeNull();
    expect(rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_update_run_state", {
      p_user_id: userId,
      p_run_id: runId,
      p_expected_updated_at: updatedAt,
      p_action: "resolve",
      p_next_state: result.state,
      p_flower: null,
    });
  });

  it("also ends a culture when its zero-success stages are separated by a success", async () => {
    const firstFailure = afterStage(startKqGame(42, { rulesVersion: 2, deckCodes: [] }), [1, 2, 3]);
    const successfulStage = afterStage(advanceKqStage(firstFailure), [4, 4, 4]);
    const state: KqGameState = { ...advanceKqStage(successfulStage), phase: "rolled", dice: [2, 2, 3] };
    database(state);

    const result = await applyKqPlayerRunAction(userId, runId, "resolve");

    expect(result.state).toMatchObject({ phase: "complete", cultureDead: true, harvestGrams: 0, stageIndex: 2 });
    expect(result.state.history.map((stage) => stage.total)).toEqual([0, 3, 0]);
    expect(result.persistedFlower).toBeNull();
  });

  it("does not persist or award a second terminal result when a dead culture is replayed", async () => {
    const firstFailure = afterStage(startKqGame(42, { rulesVersion: 2, deckCodes: [] }), [1, 2, 3]);
    const dead = afterStage(advanceKqStage(firstFailure), [2, 2, 3]);
    const rpc = database(dead, "abandoned");

    expect(await applyKqPlayerRunAction(userId, runId, "resolve")).toMatchObject({ state: { phase: "complete", cultureDead: true, harvestGrams: 0, history: dead.history }, persistedFlower: null, replayed: true });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("still persists a flower after a surviving culture completes all stages", async () => {
    let state = startKqGame(42, { deckCodes: [] });
    for (let stage = 0; stage < 6; stage += 1) {
      state = afterStage(state, stage === 0 ? [1, 2, 3] : [4, 4, 4]);
      if (stage < 5) state = advanceKqStage(state);
    }
    const rpc = database(state);

    const result = await applyKqPlayerRunAction(userId, runId, "advance");

    expect(result.state.phase).toBe("complete");
    expect(result.state.cultureDead).not.toBe(true);
    expect(result.state.harvestGrams).toBeGreaterThan(0);
    expect(result.persistedFlower).toMatchObject({ id: "flower-1", status: "available" });
    expect(rpc).toHaveBeenCalledWith("rpc_kq_update_run_state", expect.objectContaining({
      p_flower: expect.objectContaining({ varietyCode: state.varietyCode }),
    }));
  });

  it("persists an exhausted v3 culture immediately without creating a flower", async () => {
    const initial = startKqGame(42, { deckCodes: [] });
    const state: KqGameState = { ...initial, care: { ...initial.care!, vitality: 1 }, phase: "rolled", dice: [1, 2, 3] };
    const rpc = database(state);

    const result = await applyKqPlayerRunAction(userId, runId, "resolve");

    expect(result.state).toMatchObject({ rulesVersion: 3, phase: "complete", cultureDead: true, harvestGrams: 0, stageIndex: 0, care: { vitality: 0 } });
    expect(result.state.history).toHaveLength(1);
    expect(result.persistedFlower).toBeNull();
    expect(rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_update_run_state", expect.objectContaining({ p_next_state: result.state, p_flower: null }));
  });

  it("keeps a v3 culture active after two zero-success stages when vitality remains", async () => {
    const firstFailure = afterStage(startKqGame(42, { deckCodes: [] }), [1, 2, 3]);
    const state: KqGameState = { ...advanceKqStage(firstFailure), phase: "rolled", dice: [2, 2, 3] };
    const rpc = database(state);

    const result = await applyKqPlayerRunAction(userId, runId, "resolve");

    expect(result.state).toMatchObject({ rulesVersion: 3, phase: "resolved", stageIndex: 1 });
    expect(result.state.cultureDead).not.toBe(true);
    expect(result.state.care!.vitality).toBeGreaterThan(0);
    expect(result.state.history.map(stage => stage.total)).toEqual([0, 0]);
    expect(result.persistedFlower).toBeNull();
    expect(rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_update_run_state", expect.objectContaining({ p_next_state: result.state, p_flower: null }));
  });
});
