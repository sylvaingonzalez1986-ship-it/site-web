import { describe, expect, it } from "vitest";
import { getKqLeagueBoardSections, parseKqLotLeagueBoard, type LotLeagueBoard, type LotLeagueRow } from "./kq-lot-league-board";

const seed: LotLeagueRow = { rank: 1, lot: "0123abcd", variety: "Brume du large", mine: true, played: 0, wins: 0, losses: 0, pending: 0 };
const last = { at: "2026-12-06T15:15:00Z", outcome: "win" } as const;
const board = (rows: LotLeagueRow[], status: LotLeagueBoard["status"] = "active", pending = 0): LotLeagueBoard => ({
  season: "S1", status, lots: 5, pending, seasons: [{ code: "S1", status: status === "closed" ? "closed" : "active" }], rows,
});

describe("ligue des lots : comptes et bilan personnel", () => {
  it("does not grant a provisional first place to lots that have never played", () => {
    const empty = board([seed, { ...seed, lot: "00000002", pending: 1 }], "active", 1);
    expect(getKqLeagueBoardSections(parseKqLotLeagueBoard(empty)!)).toMatchObject({
      personal: expect.arrayContaining([expect.objectContaining({ pending: 1 })]), leaders: [], personalRank: null, provisional: true,
    });
  });
  it("shows a real played rank and only marks a settled closed season as final", () => {
    const data = board([{ ...seed, rank: 2, played: 3, wins: 2, losses: 1, lastResult: last }], "closed");
    expect(getKqLeagueBoardSections(parseKqLotLeagueBoard(data)!)).toMatchObject({ personalRank: 2, provisional: false });
    expect(getKqLeagueBoardSections(board(data.rows, "closed", 1)).provisional).toBe(true);
    expect(getKqLeagueBoardSections(board(data.rows)).provisional).toBe(true);
  });
  it("counts wins, losses and pending as separate values, and suppresses other players’ last result", () => {
    const own = { ...seed, played: 2, wins: 1, losses: 1, pending: 2, lastResult: last };
    const data = parseKqLotLeagueBoard(board([own, { ...own, lot: "00000002", mine: false }]))!;
    expect(data.rows[0]).toMatchObject({ played: 2, wins: 1, pending: 2, lastResult: last });
    expect(data.rows[1]?.lastResult).toBeNull();
    expect(parseKqLotLeagueBoard(board([{ ...own, wins: 3 }]))).toBeNull();
  });
  it("supports older responses without making up a last duel and discards malformed results", () => {
    expect(parseKqLotLeagueBoard(board([{ ...seed, played: 1, wins: 1 }]))?.rows[0]?.lastResult).toBeNull();
    expect(parseKqLotLeagueBoard(board([{ ...seed, played: 1, wins: 1, lastResult: { ...last, at: "x" } }]))?.rows[0]?.lastResult).toBeNull();
    expect(parseKqLotLeagueBoard({ season: null, status: null, lots: 0, pending: 0, rows: [], seasons: [] })?.season).toBeNull();
    expect(parseKqLotLeagueBoard(board([seed], null))).toBeNull();
  });
});
