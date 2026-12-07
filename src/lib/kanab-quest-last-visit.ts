import { parseKqVillageCultureActivity, type KqVillageCultureActivity } from "./kanab-quest-village-activity";
import type { KqStorageSnapshot } from "./kanab-quest-api";

type VisitLotState = "curing" | "ready";
type VisitProgress = { culture: KqVillageCultureActivity | null; lots: Record<string, VisitLotState> };
export type KqVisit = { at: string; cashCents: number; readyLotCount: number; progress?: VisitProgress };
export type KqVisitChange =
  | { kind: "culture"; runId: string }
  | { kind: "affinage"; flowerId: string; varietyName: string }
  | { kind: "caisse"; deltaCents: number };

const LOT_ID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const MAX_LOTS = 48;
type Lots = KqStorageSnapshot["lots"];

function visitLotState(lot: Lots[number], at: string): VisitLotState | null {
  if (lot.flowerStatus !== "available" || !LOT_ID.test(lot.flowerId)) return null;
  const now = Date.parse(at), readyAt = Date.parse(lot.projection.readyAt);
  if (!Number.isFinite(readyAt) || !Number.isFinite(now)) return null;
  if (lot.projection.stage === "ready" && readyAt <= now) return "ready";
  return lot.projection.stage === "curing" && readyAt > now ? "curing" : null;
}

export function projectKqVisitProgress(at: string, culture: KqVillageCultureActivity | null, lots: Lots): VisitProgress {
  const relevant = lots.flatMap(lot => {
    const stage = visitLotState(lot, at);
    return stage ? [{ id: lot.flowerId, stage, readyAt: Date.parse(lot.projection.readyAt) }] : [];
  }).sort((a, b) => Number(a.stage !== "curing") - Number(b.stage !== "curing") || a.readyAt - b.readyAt || a.id.localeCompare(b.id));
  return { culture, lots: Object.fromEntries(relevant.slice(0, MAX_LOTS).map(lot => [lot.id, lot.stage])) };
}

export function readKqVisitCheckpoint(raw: string | null): KqVisit | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Partial<KqVisit> | null;
    if (!saved || typeof saved.at !== "string" || !Number.isSafeInteger(saved.cashCents) ||
      !Number.isSafeInteger(saved.readyLotCount) || saved.readyLotCount! < 0) return null;
    if (!Number.isFinite(Date.parse(saved.at))) return null;
    const previous: KqVisit = { at: saved.at, cashCents: saved.cashCents!, readyLotCount: saved.readyLotCount! };
    if (saved.progress && saved.progress.lots && typeof saved.progress.lots === "object" && !Array.isArray(saved.progress.lots)) {
      const lots = Object.entries(saved.progress.lots).filter(([id, stage]) => LOT_ID.test(id) && (stage === "curing" || stage === "ready"));
      previous.progress = { culture: parseKqVillageCultureActivity(saved.progress.culture), lots: Object.fromEntries(lots.slice(0, MAX_LOTS)) };
    }
    return previous;
  } catch { return null; }
}

export function readKqEarlierVisit(raw: string | null, now: Pick<KqVisit, "at">): KqVisit | null {
  const saved = readKqVisitCheckpoint(raw);
  if (!saved) return null;
  const elapsed = Date.parse(now.at) - Date.parse(saved.at);
  return Number.isFinite(elapsed) && elapsed >= 4 * 3600000 ? saved : null;
}

export function getKqVisitChange(previous: KqVisit | null, current: KqVisit, lots: Lots): KqVisitChange | null {
  if (!previous) return null;
  const before = previous.progress?.culture;
  const after = current.progress?.culture;
  if (before && (before.kind === "waiting" || before.kind === "checking") && before.waitingFor === "dice"
    && after?.kind === "ready" && after.confirmedDice && after.runId === before.runId) {
    return { kind: "culture", runId: after.runId };
  }
  const ripe = lots.filter(lot => typeof lot.varietyName === "string" && lot.varietyName.trim() &&
    previous.progress?.lots[lot.flowerId] === "curing" && visitLotState(lot, current.at) === "ready")
    .sort((a, b) => Date.parse(b.projection.readyAt) - Date.parse(a.projection.readyAt) || a.flowerId.localeCompare(b.flowerId))[0];
  if (ripe) return { kind: "affinage", flowerId: ripe.flowerId, varietyName: ripe.varietyName };
  const deltaCents = current.cashCents - previous.cashCents;
  return Number.isSafeInteger(deltaCents) && deltaCents !== 0 ? { kind: "caisse", deltaCents } : null;
}
