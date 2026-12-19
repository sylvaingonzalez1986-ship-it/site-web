import { getKqSituationArtwork } from "./kanab-quest-situation-artwork";
import { getKqOutcomeArtwork } from "./kanab-quest-outcome-artwork";
import { createKqFlower } from "./kanab-quest-battle";
import { getKqJuryScoreFromStats } from "./kanab-quest-market";
import { advanceKqStage, getKqSituation, getKqStageTarget, KQ_BUDDIES, KQ_STAGES, playKqCard, previewKqResolution, resolveKqStage, rollKqDice, startKqGame, type KqGameState } from "./kanab-quest-game";
import type { CompetitionResult } from "./kq-competition-contract";

const completeAllStages = { completeAllStages: true } as const;

export function startCompetition(seed: number, buddieCode: string, deck: string[], at: string): KqGameState {
  if (!KQ_BUDDIES.some(buddy => buddy.code === buddieCode)) throw new Error("Buddie inconnu.");
  return { competitionScoringVersion: 2, ...startKqGame(seed, { varietyCode: buddieCode, deckCodes: deck, collectionCodes: deck,
    rulesVersion: 2, startingXp: 1, startedAt: at }) };
}

export function competitionStabilize(state: KqGameState) {
  if (state.phase !== "prepare" || state.preparationPlayed) return { allowed: false, reason: "Une préparation par étape, avant les dés." };
  if (state.pressure === 0) return { allowed: false, reason: "La pression est déjà à zéro." };
  if (state.xp < 2) return { allowed: false, reason: "Il faut 2 XP." };
  return { allowed: true, reason: "Pression −1, mais aucune carte de préparation à cette étape." };
}

// Shared action rules. Only the local, unranked lesson uses deterministic game dice.
// Real attempts always go through stepCompetition on the server.
export type CompetitionMove = { action: "card"; code: string } | { action: "roll" | "resolve" | "next" | "stabilize" | "submit" };

export function applyCompetitionMove(
  state: KqGameState,
  command: CompetitionMove,
  draw?: () => number,
): KqGameState {
  switch (command.action) {
    case "stabilize": return !competitionStabilize(state).allowed ? state : {
      ...state, xp: state.xp - 2, pressure: state.pressure - 1, preparationPlayed: true,
      effectNotices: [...(state.effectNotices ?? []), "Stabilisation : −2 XP et −1 Pression."],
    };
    case "card": return playKqCard(state, command.code, draw);
    case "roll": return rollKqDice(state, draw);
    case "resolve": return resolveKqStage(state, undefined, completeAllStages);
    case "next": return advanceKqStage(state, undefined, undefined, completeAllStages);
    default: return state;
  }
}

export function competitionResult(state: KqGameState): CompetitionResult | null {
  if (state.phase !== "complete" || state.history.length !== KQ_STAGES.length) return null;
  const { stats } = createKqFlower(state);
  return { score: getKqJuryScoreFromStats(stats), stats };
}

export function competitionSituation(state: KqGameState) {
  if (state.phase === "complete") return null;
  const situation = getKqSituation(state);
  if (!situation) return null;
  const preview = state.phase === "rolled" ? previewKqResolution(state) : null;
  const verdict = state.history.at(-1);
  const reaction = state.phase === "resolved" ? getKqOutcomeArtwork(state) : null;
  const artwork = getKqSituationArtwork(situation.code, Boolean(state.powerOutage));
  return {
    code: situation.code, name: situation.name, target: verdict && state.phase === "resolved" ? verdict.target : getKqStageTarget(state),
    story: situation.incident === "crop-theft" ? "Quelqu’un tente de voler une caisse. La perte simulée dépend du lancer et de ta protection." : situation.story,
    ...(preview ? { preview } : {}),
    ...(artwork ? { artwork: { src: artwork.src, alt: artwork.alt } } : {}),
    ...(reaction && verdict ? { verdict: { label: reaction.name, trait: verdict.trait,
      artwork: { src: reaction.src, alt: reaction.alt } } } : {}),
  };
}
