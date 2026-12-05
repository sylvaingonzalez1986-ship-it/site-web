"use client";
import { useEffect, useState } from "react";
import { KqChapterHeading } from "./KqChapterHeading";
import styles from "./KqLotLeague.module.css";

type LeagueRow = { rank: number; lot: string; variety: string; mine: boolean; played: number; wins: number; losses: number; pending: number };
export type LotLeagueBoard = {
  season: string | null;
  status: "active" | "closed" | null;
  lots: number;
  pending: number;
  seasons: { code: string; status: "active" | "closed" }[];
  rows: LeagueRow[];
};

export function KqLotLeagueBoard({ board }: { board: LotLeagueBoard }) {
  if (!board.season) return <p>Aucune saison ouverte pour le moment.</p>;
  const top = board.rows.filter((row, i) => row.mine || i < 3);
  const line = (r: LeagueRow) => <li key={r.lot} className={styles.row}>
    <strong className={styles.rank}>#{r.rank}</strong>
    <div><strong>{r.variety}</strong><small>Lot {r.lot.toUpperCase()}{r.mine ? " · Ton lot" : ""}</small></div>
    <div className={styles.record}><b>{r.wins} V · {r.losses} D</b><small>{r.played} {r.played > 1 ? "duels" : "duel"}{r.pending ? ` · ${r.pending} à jouer` : ""}</small></div>
  </li>;
  return <>
    <p>{board.status === "closed" ? "Saison clôturée" : "Saison en cours"} · {board.lots} {board.lots > 1 ? "lots inscrits" : "lot inscrit"}.{board.pending ? ` ${board.pending} duels à calculer.` : ""}</p>
    {!board.rows.length ? <p>Les lots s’inscrivent après l’affinage et le trim. Le premier duel démarre dès que deux joueurs ont un lot prêt.</p> :
      <ol className={styles.list} aria-label="Premiers et mes lots">{top.map(line)}</ol>}
    {board.rows.length > top.length && <details><summary>Voir les autres lots classés</summary><ol className={styles.list}>{board.rows.filter(r => !top.includes(r)).map(line)}</ol></details>}
  </>;
}

export function KqLotLeague() {
  const [board, setBoard] = useState<LotLeagueBoard | null>(null);
  const [season, setSeason] = useState("");
  const [err, setErr] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const signal = new AbortController();
    fetch(`/api/arena/placard/lot-league${season ? `?saison=${encodeURIComponent(season)}` : ""}`, { signal: signal.signal, cache: "no-store" })
      .then(async r => {
        if (r.status === 404 || r.status === 401) return;
        if (!r.ok) throw new Error("league_unavailable");
        const next=await r.json() as LotLeagueBoard;
        if (!signal.signal.aborted) { setBoard(next); setErr(false); }
      }).catch(() => { if (!signal.signal.aborted) setErr(true); });
    return () => signal.abort();
  }, [season, refresh]);
  useEffect(() => {
    if (!board || (board.status !== "active" && !board.pending)) return;
    const timer=setInterval(() => { if (!document.hidden) setRefresh(x=>x+1); },60_000);
    return () => clearInterval(timer);
  }, [board]);
  if (!board && !err) return null;
  return <section className={styles.panel} aria-labelledby="lot-league">
    <KqChapterHeading title="Ligue des lots" titleId="lot-league" compact>
      <p>Chaque lot prêt rencontre une fois les lots des autres joueurs. Ton stock n’est pas utilisé.</p>
    </KqChapterHeading>
    {board && <div className={styles.controls}>
      <label>Saison <select value={season} onChange={event => setSeason(event.target.value)}>
        <option value="">Saison en cours</option>
        {board.seasons.filter(s => s.status === "closed").map(s => <option key={s.code} value={s.code}>{s.code}</option>)}
      </select></label>
      <button type="button" className={styles.refresh} onClick={() => setRefresh(x => x + 1)}>Actualiser</button>
    </div>}
    {err ? <p role="status">Le classement est momentanément indisponible. <button type="button" className={styles.refresh} onClick={() => setRefresh(x => x + 1)}>Réessayer</button></p> : board && <KqLotLeagueBoard board={board}/>}
  </section>;
}
