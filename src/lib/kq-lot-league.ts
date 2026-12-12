import { createHash } from "node:crypto";
import { lockKqBattle, resolveKqBattle, type KqFlowerCard } from "@/lib/kanab-quest-battle";

type LotSnapshot = {
  id: string;
  variety: string;
  stats: KqFlowerCard["stats"];
  rulesVersion: 2 | 3;
};

export type LotLeaguePair = { season: string; tieVersion?: 1 | 2; a: LotSnapshot; b: LotSnapshot };

export function resolveLotLeaguePair(pair: LotLeaguePair) {
  const { season } = pair;
  const [a, b] = pair.a.id < pair.b.id ? [pair.a, pair.b] : [pair.b, pair.a];
  if (!season || a.id === b.id) throw new Error("invalid_lot_league_pair");
  const tieVersion = pair.tieVersion ?? 1;
  if (tieVersion !== 1 && tieVersion !== 2) throw new Error("invalid_lot_league_version");
  const seed = createHash("sha256").update(JSON.stringify(["lot-league-v1", season, a.id, b.id])).digest().readUInt32BE(0);
  const card = (x: LotSnapshot): KqFlowerCard => ({
    ...x, ownerName: "", tier: "", status: "available", createdAt: "", integrityCode: "", traits: [],
  });
  // The legacy resolver also returns transient "burned" cards.
  // Never persist those cards: the league records only rounds and the winning lot.
  const result = resolveKqBattle(lockKqBattle(card(a), card(b), seed), seed, new Date(0));
  // Keep the program and scores identical. Independent digest bits replace
  // the old 4-vs-3 vote only on exact ties of newly queued league matches.
  const bits = tieVersion === 2 ? createHash("sha256")
    .update(JSON.stringify(["lot-league-ties-v2", season, a.id, b.id])).digest()[0] : null;
  const rounds = result.rounds.map((round, index) => {
    if (!round.tieBreak || bits === null) return round;
    return { ...round, winner: bits & (1 << index) ? "player" as const : "opponent" as const };
  });
  const winner = rounds.filter(round => round.winner === "player").length >= 2 ? a.id : b.id;
  return { season, tieVersion, a: a.id, b: b.id, winner, rounds };
}
