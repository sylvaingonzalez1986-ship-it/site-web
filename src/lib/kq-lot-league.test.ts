import { describe, expect, it } from "vitest";
import { resolveLotLeaguePair, type LotLeaguePair } from "./kq-lot-league";

function lot(id: string, value: number): LotLeaguePair["a"] {
  return { id, variety: "Brume du Large", rulesVersion: 3, stats: {
    appearance: value, aroma: value, vigor: value, mastery: value, regularity: value, cannabinoids: value,
  } };
}

describe("season round-robin scoring", () => {
  it("uses the same three-round barème irrespective of processing order, without mutating lots", () => {
    const a=lot("a",80), b=lot("b",60);
    const before=JSON.stringify({a,b});
    const result=resolveLotLeaguePair({a,b,season:"S1"});
    expect(result).toEqual(resolveLotLeaguePair({a:b,b:a,season:"S1"}));
    expect(result.winner).toBe("a");
    expect(result.rounds).toHaveLength(3);
    expect(result.rounds.every(round=>round.winner==="player")).toBe(true);
    expect(JSON.stringify({a,b})).toBe(before);
    expect(result).not.toHaveProperty("burnedAt");
    expect(result).not.toHaveProperty("playerFlower");
  });
  it("never creates a self-match", () => {
    const a=lot("a",80);
    expect(()=>resolveLotLeaguePair({a,b:a,season:"S1"})).toThrow("invalid_lot_league_pair");
  });
});

it("v2 changes only tied votes, independently of argument order and without a first-ID skew", () => {
  let ties = 0, first = 0, wins = 0, winsAfterSwap = 0;
  const n = 10000;
  for (let i = 0; i < n; i++) {
    const a = { ...lot("a" + i, 80), variety: "Brume" };
    const b = { ...lot("b" + i, 80), variety: "Écume" };
    const season = "S1";
    const pair = { a, b, season, tieVersion: 2 as const };
    const result = resolveLotLeaguePair(pair);
    // Keep identities, stats and arguments in place, swap ID assignment
    // only: same canonical seed, opposite identity in the player slot.
    const swapped = { ...pair, a: { ...a, id: b.id }, b: { ...b, id: a.id } };
    const reversed = resolveLotLeaguePair(swapped);
    if (reversed.winner === swapped.a.id) winsAfterSwap++;
    if (i < 100) {
      expect(result.winner === a.id).not.toBe(reversed.winner === swapped.a.id);
      expect(result).toEqual(resolveLotLeaguePair({ ...pair, a: b, b: a }));
      const legacy = resolveLotLeaguePair({ a, b, season });
      expect(legacy).toEqual(resolveLotLeaguePair({ a, b, season, tieVersion: 1 }));
      result.rounds.forEach((round, j) => {
        expect({ ...round, winner: round.tieBreak ? legacy.rounds[j].winner : round.winner }).toEqual(legacy.rounds[j]);
      });
    }
    if (result.winner === a.id) wins++;
    for (const round of result.rounds) if (round.tieBreak) {
      ties++;
      if (round.winner === "player") first++;
    }
  }
  expect(wins + winsAfterSwap).toBe(n);
  expect(Math.abs(winsAfterSwap / n - .5)).toBeLessThan(.02);
  expect(ties).toBeGreaterThan(3000);
  expect(Math.abs(first / ties - .5)).toBeLessThan(.025);
  expect(Math.abs(wins / n - .5)).toBeLessThan(.02);
}, 20000);
