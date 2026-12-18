import type { CompetitionRound } from "./kq-competition-contract";

// Receipts are in the canonical A/B order. Never regenerate missing jury data.
export function competitionRounds(receipt: unknown, wasA: boolean): CompetitionRound[] {
  if (!Array.isArray(receipt)) return [];
  return receipt.map((value, index) => {
    const round: Record<string, unknown> = value && typeof value === "object" ? value : {};
    const ownScore = wasA ? round.playerScore : round.opponentScore;
    const opponentScore = wasA ? round.opponentScore : round.playerScore;
    return {
      label: typeof round.label === "string" ? round.label : `Manche ${index + 1}`,
      won: round.winner === "player" || round.winner === "opponent"
        ? round.winner === (wasA ? "player" : "opponent") : undefined,
      tieBreak: round.tieBreak === true,
      ...(typeof round.explanation === "string" ? { explanation: round.explanation } : {}),
      ...(typeof ownScore === "number" && Number.isFinite(ownScore) ? { ownScore } : {}),
      ...(typeof opponentScore === "number" && Number.isFinite(opponentScore) ? { opponentScore } : {}),
    };
  });
}
