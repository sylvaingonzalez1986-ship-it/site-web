import { createKqFlower } from "@/lib/kanab-quest-battle";
import type { CompetitionAttempt, CompetitionBoard } from "@/lib/kq-competition-contract";
import {
  advanceKqStage, getKqSituation, getKqStageTarget, KQ_BUDDIES, KQ_STAGES, previewKqResolution,
  resolveKqStage, rollKqDice, startKqGame, type KqGameState,
} from "@/lib/kanab-quest-game";
import { getKqJuryScoreFromStats } from "@/lib/kanab-quest-market";
import { getKqSituationArtwork } from "@/lib/kanab-quest-situation-artwork";
import { getKqOutcomeArtwork } from "@/lib/kanab-quest-outcome-artwork";

export type LoicDiceExample = { id: string; startedAt: string; steps: number; state: KqGameState };
const completeAllStages = { completeAllStages: true };

// Fixed local scenario for a player who has no Buddie. It does not create an
// owned Buddie, a server attempt, a collection item or a ranking entry.
export function startLoicDiceExample(id: string, startedAt: string): LoicDiceExample {
  const buddy = KQ_BUDDIES.find(item => item.advantageLevel === 0) ?? KQ_BUDDIES[0];
  return { id:`loic-example:${id}`, startedAt, steps:0, state:{ competitionScoringVersion: 2, ...startKqGame(167, { varietyCode:buddy.code,
    deckCodes:[], collectionCodes:[], rulesVersion:2, startingXp:1, startedAt }) } };
}

export function stepLoicDiceExample(example: LoicDiceExample, action: "roll" | "resolve" | "next"): LoicDiceExample {
  const s = example.state;
  if (action === "roll" && s.phase === "prepare") return {...example,steps:example.steps+1,state:rollKqDice(s)};
  if (action === "resolve" && s.phase === "rolled") return {...example,steps:example.steps+1,state:resolveKqStage(s, undefined, completeAllStages)};
  if (action === "next" && s.phase === "resolved") {
    const next = advanceKqStage(s, undefined, undefined, completeAllStages);
    // The sample's calendar is fixed; a reload must not change its result.
    return {...example,steps:example.steps+1,state:next.phase === "complete" ? {...next,completedAt:example.startedAt} : next};
  }
  return example;
}

// Save only the replay inputs, never a trusted gameplay state from storage.
export function serializeLoicDiceExample(example: LoicDiceExample): string {
  return JSON.stringify({ version:1, scoring:example.state.competitionScoringVersion, id:example.id.slice("loic-example:".length), startedAt:example.startedAt, steps:example.steps });
}

export function canReplaceLoicDiceExample(raw: string | null): boolean {
  if (!raw) return true;
  try {
    const data: unknown = JSON.parse(raw);
    return !data || typeof data !== "object" || !("version" in data)
      || (data.version === 1 && (!("scoring" in data) || data.scoring === 2));
  } catch {
    return true;
  }
}

export function restoreLoicDiceExample(raw: string | null): LoicDiceExample | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    const record = data as Record<string, unknown>;
    const {version,id,startedAt,steps} = record;
    if (version !== 1 || typeof id !== "string" || !/^[a-z0-9-]{1,60}$/i.test(id)
      || typeof startedAt !== "string" || startedAt.length > 35 || !Number.isFinite(Date.parse(startedAt))
      || typeof steps !== "number" || !Number.isInteger(steps) || steps < 0 || steps > KQ_STAGES.length*3) return null;
    const actions = ["roll","resolve","next"] as const;
    let example = startLoicDiceExample(id,startedAt);
    if (record.scoring === undefined) delete example.state.competitionScoringVersion;
    else if (record.scoring !== 2) return null;
    for (let i=0; i<steps; i++) example = stepLoicDiceExample(example,actions[i%3]);
    return example.steps === steps ? example : null;
  } catch {
    return null;
  }
}

export function readLoicDiceExample(example:LoicDiceExample, board:Pick<CompetitionBoard,"day"|"closesAt">):CompetitionAttempt {
  const s = example.state;
  const situation = s.phase === "complete" ? null : getKqSituation(s);
  const reaction = s.phase === "resolved" ? getKqOutcomeArtwork(s) : null;
  const preview = s.phase === "rolled" ? previewKqResolution(s) : null;
  const verdict = s.history.at(-1);
  const art = situation && getKqSituationArtwork(situation.code,Boolean(s.powerOutage));
  const stats = s.phase === "complete" && s.history.length === KQ_STAGES.length ? createKqFlower(s).stats : null;
  return {
    ...board, id:example.id, revision:0, mode:"practice", phase:s.phase, stageIndex:s.stageIndex, stage:KQ_STAGES[s.stageIndex],
    buddieCode:s.varietyCode, buddieName:"Buddie prêté pour l’essai", buddieAdvantage:0,
    xp:s.xp, quality:s.quality, pressure:s.pressure, dice:s.dice, history:s.history, cards:[],
    stabilize:{ allowed:false, reason:"Pas de stabilisation dans l’exemple." }, notices:[],
    result:stats ? {stats,score:getKqJuryScoreFromStats(stats)} : null,
    submitted:false, expired:false,
    situation:situation ? {
      code:situation.code, name:situation.name, story:situation.story, target:getKqStageTarget(s),
      ...(preview ? {preview} : {}),
      ...(art ? {artwork:{src:art.src,alt:art.alt}} : {}),
      ...(reaction && verdict ? {verdict:{label:reaction.name,trait:verdict.trait,artwork:{src:reaction.src,alt:reaction.alt}}} : {}),
    } : null,
  };
}
