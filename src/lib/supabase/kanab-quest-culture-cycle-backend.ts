import "server-only";

import { getKqCultureCycleBoundary, migrateKqCultureCycle } from "@/lib/kanab-quest-culture-cycle-engine";
import { encodeKqSave, parseKqGameSave } from "@/lib/kanab-quest-persistence";
import { createSupabaseServiceClient } from "./admin";

type PendingRun = { id: string; state: unknown; startedAt: string; updatedAt: string };
type CycleClock = { cutoverAt?: string | null; serverNow: string; businessStartedAt: string | null; pending: PendingRun[] };

export async function readKqGameClockCutover() {
  const result = await createSupabaseServiceClient().rpc("rpc_kq_game_clock_cutover");
  if (result.error) {
    if (result.error.code === "PGRST202" || result.error.code === "42883") return undefined;
    throw new Error(`[supabase:kq-game-clock] ${result.error.message}`);
  }
  const at = Date.parse(typeof result.data === "string" ? result.data : "");
  return Number.isFinite(at) ? at : undefined;
}

export async function settleKqCultureCycles(ownerId: string): Promise<Omit<CycleClock, "pending">> {
  const supabase = createSupabaseServiceClient();
  for (let retry = 0; retry < 4; retry++) {
    const result = await supabase.rpc("rpc_kq_culture_cycle_clock", { p_user_id: ownerId });
    if (result.error) {
      // Old local fixtures and rolling migrations can still read legacy saves.
      if (result.error.code === "PGRST202" || result.error.code === "42883") {
        return { serverNow: new Date().toISOString(), businessStartedAt: null };
      }
      throw new Error(`[supabase:kq-culture-clock] ${result.error.message}`);
    }
    if (!result.data) return { serverNow: new Date().toISOString(), businessStartedAt: null };
    const { pending, ...clock } = result.data as CycleClock;
    const now = Date.parse(clock.serverNow);
    const runs = new Map(pending.map(run => [run.id, run]));
    let stale = false;
    while (runs.size > 0) {
      const due = [...runs.values()].flatMap(run => {
        const state = parseKqGameSave(encodeKqSave(run.state));
        if (!state) throw new Error("[supabase:kq-culture-clock] État de culture invalide.");
        const next = !state.cultureCycle && clock.businessStartedAt
          ? migrateKqCultureCycle(state, clock.businessStartedAt, run.startedAt, now, clock.cutoverAt ? Date.parse(clock.cutoverAt) : undefined) : state;
        const retime = state.cultureCycle && !state.cultureCycle.spedUpAt && clock.cutoverAt && Date.parse(clock.cutoverAt) <= now;
        const boundary = retime ? { kind: "retime", at: clock.cutoverAt!, index: 0, state }
          : next !== state ? { kind: "initialize", at: clock.serverNow, index: 0, state: next }
          : getKqCultureCycleBoundary(state, now);
        if (!boundary) { runs.delete(run.id); return []; }
        return [{ run, boundary }];
      }).sort((left, right) => Date.parse(left.boundary.at) - Date.parse(right.boundary.at)
        || Number(right.boundary.kind === "initialize") - Number(left.boundary.kind === "initialize"));
      if (!due.length) break;
      const { run, boundary } = due[0];
      const committed = await supabase.rpc("rpc_kq_settle_culture_cycle", {
        p_user_id: ownerId, p_run_id: run.id, p_expected_updated_at: run.updatedAt,
        p_step: boundary.kind, p_index: boundary.index, p_at: boundary.at, p_next_state: boundary.state,
      });
      if (committed.error) throw new Error(`[supabase:kq-culture-clock] ${committed.error.message}`);
      if (!committed.data) { stale = true; break; }
      runs.set(run.id, committed.data as PendingRun);
    }
    if (!stale) return clock;
  }
  throw new Error("Les cultures évoluent. Actualise dans un instant.");
}
