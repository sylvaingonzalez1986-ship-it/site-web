import type { KqOfficialBattle, KqOfficialFlower } from "./kanab-quest-api";
import type { KqFlowerStat } from "./kanab-quest-battle";
import { getKqJuryAnalysis } from "./kanab-quest-jury-analysis";
import { getKqJuryReadiness } from "./kanab-quest-jury-readiness";

export const revengeLabels: Record<KqFlowerStat, string> = {
  regularity: "Régularité", mastery: "Maîtrise", appearance: "Apparence",
  aroma: "Arômes", vigor: "Vigueur", cannabinoids: "Potentiel cannabinoïde",
};
const metrics = Object.keys(revengeLabels) as KqFlowerStat[];
export type RevengeLot = {
  id: string; variety: string; rules: number; created: number;
  stats: Partial<Record<KqFlowerStat, number>>;
  source: "solo" | "verdict";
};
export type RevengeGoal = { lot: RevengeLot; stat: KqFlowerStat; round?: string };
export type RevengeBook = { pin?: RevengeGoal; earned?: {goal: RevengeGoal; result: RevengeLot} };

function score(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 35 && value <= 99;
}
function validLot(lot?: RevengeLot): lot is RevengeLot {
  return !!lot && typeof lot.id === "string" && !!lot.id.trim() && typeof lot.variety === "string"
    && !!lot.variety.trim() && Number.isInteger(lot.rules) && lot.rules > 0 && Number.isFinite(lot.created)
    && (lot.source === "solo" || lot.source === "verdict") && !!lot.stats && metrics.some(key => score(lot.stats[key]));
}
function validGoal(goal?: RevengeGoal): goal is RevengeGoal {
  return !!goal && validLot(goal.lot) && metrics.includes(goal.stat) && score(goal.lot.stats[goal.stat])
    && goal.lot.stats[goal.stat]! < 99 && (goal.round === undefined || typeof goal.round === "string");
}
export function readRevenge(raw: string | null): RevengeBook {
  try {
    const data: RevengeBook = JSON.parse(raw || "{}");
    const earned = data.earned;
    return {
      pin: validGoal(data.pin) ? data.pin : undefined,
      earned: earned && validGoal(earned.goal) && validLot(earned.result)
        && compareRevenge(earned.goal, earned.result)?.complete ? earned : undefined,
    };
  } catch { return {}; }
}

// Battles carry variety names, not catalog IDs. Require the exact stored name
// in both sources. A verdict date is NOT evidence of a new harvest.
function verdictLot(battle: KqOfficialBattle): RevengeLot | undefined {
  if (battle.status !== "verdict" || !battle.winner) return;
  const flower = battle.playerFlower as KqOfficialBattle["playerFlower"] & { createdAt?: string };
  const lot = { id: flower.id, variety: flower.variety, stats: flower.stats, rules: flower.rulesVersion!,
    created: Date.parse(flower.createdAt ?? ""), source: "verdict" as const };
  if (validLot(lot)) return lot;
}
export function revengeLots(flowers: readonly KqOfficialFlower[], battles: readonly KqOfficialBattle[]) {
  const lots = new Map<string, RevengeLot>();
  for (const flower of flowers) {
    if (!getKqJuryReadiness(flower).ready) continue;
    const lot = { id: flower.id, variety: flower.varietyName, stats: flower.stats, rules: flower.rulesVersion!,
      created: Date.parse(flower.createdAt), source: "solo" as const };
    if (validLot(lot)) lots.set(lot.id, lot);
  }
  for (const battle of battles) {
    const lot = verdictLot(battle);
    if (lot) lots.set(lot.id, lot);
  }
  return [...lots.values()].sort((a,b) => b.created - a.created);
}

export function revengeProposal(battle: KqOfficialBattle): RevengeGoal | undefined {
  const lot = verdictLot(battle);
  if (!lot || !battle.rounds.some(round => round.winner === "opponent")) return;
  const analysis = getKqJuryAnalysis({ rounds: battle.rounds, playerStats: lot.stats, opponentStats: battle.opponentFlower.stats });
  if (!analysis) return;
  const criterion = [...analysis.focus.criteria].filter(c => score(c.playerValue) && c.playerValue < 99)
    .sort((a,b) => (a.weightedGap ?? 0) - (b.weightedGap ?? 0))[0];
  return criterion ? { lot, stat: criterion.stat, round: analysis.focus.label } : undefined;
}

export function soloGoals(lots: readonly RevengeLot[]): RevengeGoal[] {
  return lots.flatMap(lot => metrics.filter(stat => {
    const value = lot.stats[stat];
    if (!score(value) || value === 99) return false;
    return !lots.some(other => other.variety === lot.variety && other.rules === lot.rules &&
      score(other.stats[stat]) && (other.stats[stat]! > value ||
        (other.stats[stat] === value && other.created > lot.created)));
  }).map(stat => ({ lot, stat })));
}

export function compareRevenge(goal: RevengeGoal, next: RevengeLot) {
  const { lot, stat } = goal;
  if (!validGoal(goal) || !validLot(next) || lot.id === next.id || lot.variety !== next.variety
    || lot.rules !== next.rules || next.created <= lot.created) return null;
  const before = lot.stats[stat]!, after = next.stats[stat];
  if (!score(after)) return null;
  const target = revengeTarget(before);
  const changes = metrics.flatMap(key => {
    const a = lot.stats[key], b = next.stats[key];
    return key !== stat && score(a) && score(b) && a !== b ? [{ label: revengeLabels[key], delta: tenth(b-a) }] : [];
  });
  return { before, after, target, delta: tenth(after-before), remaining: Math.max(tenth(target-after),0), complete: after >= target, changes };
}
export function revengeProgress(goal: RevengeGoal, lots: readonly RevengeLot[]) {
  const comparisons = lots.flatMap(result => {
    const progress = compareRevenge(goal, result);
    return progress ? [{result, progress}] : [];
  }).sort((a,b) => a.result.created - b.result.created);
  return comparisons.find(entry => entry.progress.complete) ?? comparisons.at(-1);
}
const tenth = (n: number) => Math.round(n * 10) / 10;
export const revengeTarget = (before: number) => Math.min(tenth(before + 4), 99);
