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
