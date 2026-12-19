import type { CompetitionAttempt, CompetitionBoard } from "@/lib/kq-competition-contract";
import { KQ_BUDDIES, KQ_STAGES, type KqGameState } from "@/lib/kanab-quest-game";
import { getKqCompetitionCardAction, KQ_COMPETITION_CARD_CATALOG, validateKqCompetitionDeck } from "@/lib/kq-competition-cards";
import { applyCompetitionMove, competitionResult, competitionSituation, competitionStabilize, startCompetition } from "@/lib/kq-competition-play";

const hands = {
  0: [],
  2: ["BOTTE-006", "BOTTE-032"],
  6: ["BOTTE-006", "BOTTE-032", "BOTTE-017", "BOTTE-038", "BOTTE-021", "BOTTE-042"],
} as const;
export type TrialSize = keyof typeof hands;
const phases = ["roll", "resolve", "next"] as const;
export type LoicDiceExample = { id: string; startedAt: string; size: TrialSize; moves: string[]; state: KqGameState };

// The original dice-only exercise keeps its seed and save slot. Both trial
// hands share a second scenario with a legal window for each of the six cards.
export function startLoicDiceExample(id: string, startedAt: string, size: TrialSize = 0): LoicDiceExample {
  const buddy = KQ_BUDDIES.find(item => item.advantageLevel === 0) ?? KQ_BUDDIES[0];
  const cards = hands[size];
  const deck = validateKqCompetitionDeck(cards, Object.fromEntries(cards.map(code => [code, 1])));
  const state = startCompetition(size ? 7 : 167, buddy.code, deck, startedAt);
  return { id: `loic-example:${id}`, startedAt, size, moves: [], state };
}

export function stepLoicDiceExample(example: LoicDiceExample, move: string): LoicDiceExample {
  const s = example.state;
  if (s.phase === "complete") return example;
  let next: KqGameState;
  if (move === "roll" || move === "resolve" || move === "next") {
    next = applyCompetitionMove(s, { action: move });
  } else if (example.size && move === "stabilize") {
    next = applyCompetitionMove(s, { action: "stabilize" });
  } else if (example.size && s.deckCodes.includes(move) && getKqCompetitionCardAction(s, move).allowed) {
    next = applyCompetitionMove(s, { action: "card", code: move });
  } else return example;
  if (next === s) return example;
  return { ...example, moves: [...example.moves, move],
    state: next.phase === "complete" ? { ...next, completedAt: example.startedAt } : next };
}

// Save only the replay inputs, never a trusted gameplay state from storage.
export function serializeLoicDiceExample(example: LoicDiceExample): string {
  const identity = { scoring: example.state.competitionScoringVersion, id: example.id.slice("loic-example:".length), startedAt: example.startedAt };
  return JSON.stringify(example.size
    ? { ...identity, version: 2, size: example.size, moves: example.moves }
    : { ...identity, version: 1, steps: example.moves.length });
}

export function canReplaceLoicDiceExample(raw: string | null, size: TrialSize = 0): boolean {
  if (!raw) return true;
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || !("version" in data)) return true;
    return size ? data.version === 2 && data.size === size && data.scoring === 2
      : data.version === 1 && (!("scoring" in data) || data.scoring === 2);
  } catch {
    return true;
  }
}

export function restoreLoicDiceExample(raw: string | null): LoicDiceExample | null {
  if (!raw || raw.length > 2048) return null;
  try {
    const record = JSON.parse(raw) as Record<string, unknown>;
    const { version, id, startedAt, steps, size, moves } = record;
    if (typeof id !== "string" || !/^[a-z0-9-]{1,60}$/i.test(id)
      || typeof startedAt !== "string" || startedAt.length > 35 || !Number.isFinite(Date.parse(startedAt))) return null;
    if (version === 2) {
      // Each of six stages permits at most one preparation, roll, reaction, resolution and advance.
      if ((size !== 2 && size !== 6) || record.scoring !== 2 || !Array.isArray(moves) || moves.length > KQ_STAGES.length * 5) return null;
      let trial = startLoicDiceExample(id, startedAt, size);
      for (const move of moves) {
        if (typeof move !== "string") return null;
        const next = stepLoicDiceExample(trial, move);
        if (next === trial) return null;
        trial = next;
      }
      return trial;
    }
    if (version !== 1 || typeof steps !== "number" || !Number.isInteger(steps) || steps < 0 || steps > KQ_STAGES.length * 3) return null;
    let example = startLoicDiceExample(id, startedAt);
    if (record.scoring === undefined) delete example.state.competitionScoringVersion;
    else if (record.scoring !== 2) return null;
    for (let i = 0; i < steps; i++) example = stepLoicDiceExample(example, phases[i % 3]);
    return example.moves.length === steps ? example : null;
  } catch {
    return null;
  }
}

export function readLoicDiceExample(example: LoicDiceExample, board: Pick<CompetitionBoard, "day" | "closesAt">): CompetitionAttempt {
  const s = example.state;
  return {
    ...board, id: example.id, revision: example.moves.length, mode: "practice", phase: s.phase, stageIndex: s.stageIndex, stage: KQ_STAGES[s.stageIndex],
    buddieCode: s.varietyCode, buddieName: "Buddie prêté pour l’essai", buddieAdvantage: 0,
    xp: s.xp, quality: s.quality, pressure: s.pressure, dice: s.dice, history: s.history,
    cards: KQ_COMPETITION_CARD_CATALOG.filter(c => s.deckCodes.includes(c.code)).map(c => ({
      code: c.code, name: c.name, rarity: c.rarityLabel, description: c.description, timing: c.window,
      stages: c.stages, xp: c.xpCost, used: s.usedCards.includes(c.code), ...getKqCompetitionCardAction(s, c.code),
    })),
    stabilize: example.size ? competitionStabilize(s) : { allowed: false, reason: "Pas de stabilisation dans l’exemple." },
    notices: (s.effectNotices ?? []).filter(notice => !notice.startsWith("Récolte estimée :")),
    result: competitionResult(s), submitted: false, expired: false, situation: competitionSituation(s),
  };
}
