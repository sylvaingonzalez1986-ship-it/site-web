export type LotLeagueResult = { outcome: "win" | "loss"; at: string };
export type LotLeagueRow = {
  rank: number; lot: string; variety: string; mine: boolean;
  played: number; wins: number; losses: number; pending: number;
  closedDay?: string | null;
  lastResult?: LotLeagueResult | null;
};
export type LotLeagueBoard = {
  season: string | null;
  status: "active" | "closed" | null;
  lots: number;
  pending: number;
  seasons: { code: string; status: "active" | "closed" }[];
  upcoming?: { day: string; lot: string; variety: string; due: boolean }[];
  rows: LotLeagueRow[];
};

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const isCode = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,60}$/.test(value);
const isStatus = (value: unknown): value is "active" | "closed" => value === "active" || value === "closed";

const isDay = (day: unknown): day is string => typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)
  && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;

export function parseKqLotLeagueBoard(value: unknown): LotLeagueBoard | null {
  if (!isRecord(value) || !isCount(value.lots) || !isCount(value.pending)
    || !Array.isArray(value.seasons) || !Array.isArray(value.rows)) return null;
  const { season, status } = value;
  if (season === null ? status !== null || value.lots !== 0 || value.pending !== 0 || value.rows.length !== 0 : !isCode(season) || !isStatus(status)) return null;
  const seasons: LotLeagueBoard["seasons"] = [];
  for (const choice of value.seasons) {
    if (!isRecord(choice) || !isCode(choice.code) || !isStatus(choice.status)) return null;
    seasons.push({ code: choice.code, status: choice.status });
  }
  if (value.rows.length > value.lots) return null;
  const upcoming: NonNullable<LotLeagueBoard["upcoming"]> = [];
  if (Array.isArray(value.upcoming) && season !== null) {
    for (const item of value.upcoming) {
      if (isRecord(item) && isDay(item.day) && typeof item.due === "boolean"
        && typeof item.lot === "string" && /^[0-9a-f]{8}$/i.test(item.lot)
        && typeof item.variety === "string" && item.variety.trim()) {
        upcoming.push({ day: item.day, due: item.due, lot: item.lot, variety: item.variety });
      }
    }
  }
  const rows: LotLeagueRow[] = [];
  for (const row of value.rows) {
    if (!isRecord(row) || !isCount(row.rank) || row.rank === 0 || row.rank > value.lots || typeof row.lot !== "string"
      || !/^[0-9a-f]{8}$/i.test(row.lot) || typeof row.variety !== "string" || !row.variety.trim()
      || typeof row.mine !== "boolean" || !isCount(row.played) || !isCount(row.wins) || !isCount(row.losses)
      || !isCount(row.pending) || row.wins + row.losses !== row.played || row.played + row.pending >= value.lots) return null;
    const candidate = row.lastResult;
    const lastResult = row.mine && row.played > 0 && isRecord(candidate)
      && ((candidate.outcome === "win" && row.wins > 0) || (candidate.outcome === "loss" && row.losses > 0))
      && typeof candidate.at === "string" && Number.isFinite(Date.parse(candidate.at))
      ? { outcome: candidate.outcome, at: candidate.at } as LotLeagueResult : null;
    rows.push({ rank: row.rank, lot: row.lot, variety: row.variety, mine: row.mine, played: row.played,
      wins: row.wins, losses: row.losses, pending: row.pending, closedDay: row.mine && isDay(row.closedDay) ? row.closedDay : null, lastResult });
  }
  return { season: season as LotLeagueBoard["season"], status: status as LotLeagueBoard["status"],
    lots: value.lots, pending: value.pending, seasons, upcoming, rows };
}

export function getKqLeagueBoardSections(board: LotLeagueBoard) {
  const personal = board.rows.filter(row => row.mine);
  const classified = board.rows.filter(row => row.played > 0);
  const personalRank = personal.reduce<number | null>((best, row) =>
    row.played > 0 && (best === null || row.rank < best) ? row.rank : best, null);
  return { personal, leaders: classified.slice(0, 3), other: classified.slice(3), personalRank,
    provisional: board.status === "active" || board.pending > 0 || !!board.upcoming?.length };
}
