import { createHash, randomInt } from "node:crypto";
import type { KqGameState } from "./kanab-quest-game";
import type { CompetitionAction } from "./kq-competition-contract";
import { applyCompetitionMove } from "./kq-competition-play";

export { startCompetition, competitionResult, competitionSituation, competitionStabilize } from "./kq-competition-play";

// All gameplay dice (including relaunches) are sampled on the verified server,
// independently of the visible situations/cards and of other attempts.
export function stepCompetition(
  state: KqGameState,
  command: Extract<CompetitionAction, { attemptId: string }>,
  draw = () => randomInt(1, 7),
): KqGameState {
  return applyCompetitionMove(state, command, draw);
}

// Only a common daily seed for situations, never for card/dice submissions.
export function competitionScenarioSeed(day: string) {
  return createHash("sha256").update("kq-competition-situation-v1:" + day).digest().readUInt32BE(0);
}
