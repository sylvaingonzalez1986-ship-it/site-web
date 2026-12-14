"use client";
import { KqGameLoading } from "./KqGameLoading";
import { useEffect, useId, useState } from "react";
import { getKqLeagueBoardSections, parseKqLotLeagueBoard, type LotLeagueBoard, type LotLeagueRow } from "@/lib/kq-lot-league-board";
import { KqChapterHeading } from "./KqChapterHeading";
import styles from "./KqLotLeague.module.css";

export type { LotLeagueBoard } from "@/lib/kq-lot-league-board";

const date = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const number = new Intl.NumberFormat("fr-FR");

const evening = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
const eveningLabel = (day: string) => evening.format(new Date(day + "T12:00:00Z")) + " à 21 h (Paris)";
function LotReport({ row }: { row: LotLeagueRow }) {
  const total = row.played + row.pending;
  const last = row.lastResult;
  return <li className={styles.lot} data-league-own-lot={row.lot}>
    <div className={styles.lotTitle}><strong>{row.variety}</strong><small>Lot {row.lot.toUpperCase()}</small></div>
    {row.closedDay && <p className={styles.note}>Tirage du {eveningLabel(row.closedDay)} · {row.pending ? "calcul en cours" : total ? "terminé" : "clos sans adversaire"}</p>}
    <dl className={styles.stats}>
      <div><dt>Joués</dt><dd>{number.format(row.played)}</dd></div>
      <div><dt>Victoires</dt><dd>{number.format(row.wins)}</dd></div>
      <div><dt>En attente</dt><dd>{number.format(row.pending)}</dd></div>
    </dl>
    {total > 0 ? <progress className={styles.progress} value={row.played} max={total}
      aria-label={`Duels calculés pour le lot ${row.lot.toUpperCase()}`} /> :
      <p className={styles.note}>{row.closedDay ? "Ce lot ne sera pas rejoué. Prépare un autre lot pour une prochaine soirée." : "Aucun duel enregistré. Date du tirage indisponible."}</p>}
    {last && <p className={styles.last} data-result={last.outcome}><strong>Dernier résultat enregistré : {last.outcome === "win" ? "victoire" : "défaite"}</strong>
      <time dateTime={last.at}> · {date.format(new Date(last.at))} (Paris)</time></p>}
  </li>;
}

export function KqLotLeagueBoard({ board }: { board: LotLeagueBoard }) {
  const labelId = useId();
  if (!board.season) return <p>Aucune saison ouverte pour le moment.</p>;
  const { personal, leaders, other, personalRank, provisional } = getKqLeagueBoardSections(board);
  const line = (row: LotLeagueRow, index: number) => <li key={`${row.lot}:${index}`} className={styles.row}>
    <strong className={styles.rank}>#{row.rank}</strong>
    <div><strong>{row.variety}</strong><small>Lot {row.lot.toUpperCase()}{row.mine ? " · Ton lot" : ""}</small></div>
    <div className={styles.record}><b>{number.format(row.wins)} V · {number.format(row.losses)} D</b><small>{number.format(row.played)} joué{row.played === 1 ? "" : "s"}{row.pending ? ` · ${number.format(row.pending)} en attente` : ""}</small></div>
  </li>;
  return <div className={styles.board} data-league-season={board.season}>
    <p className={styles.note}>{board.status === "closed" ? "Saison clôturée" : "Saison en cours"} · {number.format(board.lots)} lot{board.lots === 1 ? " inscrit" : "s inscrits"}.
      {board.pending > 0 ? ` ${number.format(board.pending)} duel${board.pending === 1 ? "" : "s"} à calculer dans la ligue.` : ""}</p>
    <section aria-labelledby={labelId}>
      <h3 id={labelId}>Mes lots</h3>
      {board.upcoming?.map(({ day, due, variety, lot }, i) => <p key={lot + i} className={styles.note}>
        <strong>{variety} · {lot.toUpperCase()}</strong> · {due ? "Admission à confirmer · tirage du" : "Tirage prévu le"} {eveningLabel(day)}.
        {due ? " Actualise pour vérifier la participation." : " Aucun adversaire garanti."}
      </p>)}
      {personalRank !== null && <p className={styles.note}>Meilleure place {provisional ? "provisoire " : ""}de tes lots : <strong>#{personalRank}</strong>.</p>}
      {personal.length > 0 ? <ul className={styles.owned}>{personal.map((row, i) => <LotReport key={`${row.lot}:${i}`} row={row} />)}</ul> :
        !board.upcoming?.length && <p className={styles.note}>Aucun de tes lots inscrit dans cette saison.</p>}
    </section>
    <section aria-label={provisional ? "Classement provisoire" : "Classement"}>
      <h3>{provisional ? "Classement provisoire" : "Classement"}</h3>
      {board.lots > 30 && <p className={styles.note}>Le classement affiche jusqu’aux 30 premiers et tes lots.</p>}
      {leaders.length ? <ol className={styles.list} aria-label="Trois premiers lots classés">{leaders.map(line)}</ol> :
        <p className={styles.note}>Le classement s’affichera après les premiers résultats confirmés.</p>}
      {other.length > 0 && <details className={styles.more}><summary>Voir les autres lots classés</summary><ol className={styles.list}>{other.map(line)}</ol></details>}
    </section>
  </div>;
}

type ReadResult =
  | { filter: string; kind: "ok"; board: LotLeagueBoard }
  | { filter: string; kind: "hidden" | "error" };
export function KqLotLeague() {
  const titleId = useId();
  const [result, setResult] = useState<ReadResult | null>(null);
  const [choices, setChoices] = useState<LotLeagueBoard["seasons"]>([]);
  const [season, setSeason] = useState("");
  const [refresh, setRefresh] = useState(0);
  const current = result?.filter === season ? result : null;
  const board = current?.kind === "ok" ? current.board : null;
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/arena/placard/lot-league${season ? `?saison=${encodeURIComponent(season)}` : ""}`, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (controller.signal.aborted) return;
        if (response.status === 401 || response.status === 404) {
          setResult({ filter: season, kind: "hidden" }); setChoices([]); return;
        }
        if (!response.ok) throw new Error("league_unavailable");
        const next = parseKqLotLeagueBoard(await response.json());
        if (!next || season && next.season !== season) throw new Error("league_unavailable");
        if (!controller.signal.aborted) { setResult({ filter: season, kind: "ok", board: next }); setChoices(next.seasons); }
      }).catch(() => { if (!controller.signal.aborted) setResult({ filter: season, kind: "error" }); });
    return () => controller.abort();
  }, [season, refresh]);
  useEffect(() => {
    if (!board || (board.status !== "active" && !board.pending && !board.upcoming?.length)) return;
    const timer = setInterval(() => { if (!document.hidden) setRefresh(x => x + 1); }, 60_000);
    return () => clearInterval(timer);
  }, [board]);
  if (current?.kind === "hidden" || !result) return null;
  return <section className={styles.panel} aria-labelledby={titleId} data-game-lot-league>
    <KqChapterHeading title="Ligue des lots" titleId={titleId} compact>
      <p>Après affinage et trim, chaque lot admissible rencontre les lots des autres joueurs de sa saison au premier tirage de 21 h (Paris) suivant. Une seule soirée, sans reconduction. Classement de Ligue uniquement : ni stock consommé ni mission de duels.</p>
    </KqChapterHeading>
    {(board || choices.length > 0) && <div className={styles.controls}>
      <label>Saison <select value={season} onChange={event => setSeason(event.target.value)}>
        <option value="">Saison en cours</option>
        {choices.filter(s => s.status === "closed").map(s => <option key={s.code} value={s.code}>{s.code}</option>)}
      </select></label>
      <button type="button" className={styles.refresh} onClick={() => setRefresh(x => x + 1)}>Actualiser</button>
    </div>}
    {!current ? <KqGameLoading>Chargement de la saison…</KqGameLoading> : current.kind === "error" ?
      <p role="status">Le classement est momentanément indisponible. <button type="button" className={styles.refresh} onClick={() => setRefresh(x => x + 1)}>Réessayer</button></p>
      : board && <KqLotLeagueBoard board={board}/>}
  </section>;
}
