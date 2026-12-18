"use client";
import { useEffect, useRef, useState } from "react";
import type { CompetitionDuel } from "@/lib/kq-competition-contract";
import styles from "./KqCompetition.module.css";

export function KqCompetitionDuelReveal({ duel, onBack }: { duel: CompetitionDuel; onBack: () => void }) {
  // The animation reveals the stored verdict. It cannot resolve or change a duel.
  const length = duel.rounds.length;
  const [shown, setShown] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches ? length + 1 : 0);
  const [run, setRun] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers = Array.from({length: length+1},(_,i)=>window.setTimeout(()=>{
      if(i===length && document.activeElement===skip.current) result.current?.focus();
      setShown(previous=>Math.max(previous,i+1));
    },340+i*470));
    return ()=>timers.forEach(timer=>window.clearTimeout(timer));
  },[length,run]);
  const final = shown > length;
  const revealed = duel.rounds.slice(0,shown);
  const wins = final ? duel.roundsWon : revealed.filter(round=>round.won).length;
  const losses = revealed.filter(round => round.won === false).length;
  const hasTally = length > 0 && revealed.every(round => round.won !== undefined);
  return <section className={styles.duelReveal} aria-labelledby="competition-duel-heading" data-competition-duel data-finished={final}>
    <header className={styles.duelHeader}>
      <div><p>Duel du {duel.day}</p><h3 id="competition-duel-heading" ref={heading} tabIndex={-1}>Le verdict du jury</h3></div>
      <button type="button" onClick={onBack}>Retour aux duels</button>
    </header>
    <div key={run} className={styles.duelRing}>
      <div className={styles.duelSide}><span aria-hidden="true">✦</span><strong>Toi</strong></div>
      <div className={styles.duelTally}><b>VS</b>{hasTally && <strong aria-label={`Manches : toi ${wins}, adversaire ${losses}`}>{wins} : {losses}</strong>}</div>
      <div className={styles.duelSide}><span aria-hidden="true">◆</span><strong>{duel.opponent}</strong></div>
    </div>
    <ol className={styles.duelRounds} aria-label="Manches du jury">{duel.rounds.map((round,i)=><li key={i} data-round-revealed={i<shown}>
      <b>{round.label}</b><span>{i<shown ? round.won === undefined ? "Verdict de manche indisponible" : `${round.won?"Gagnée":"Perdue"}${round.tieBreak?" au départage":""}` : "En attente"}</span>
      {i < shown && (round.explanation || round.ownScore !== undefined || round.opponentScore !== undefined) &&
        <details>
          <summary>Détail de la manche {i + 1}</summary>
          {round.explanation && <p>{round.explanation}</p>}
          <p>Toi · {round.ownScore?.toLocaleString("fr-FR") ?? "note indisponible"}<br/>
            {duel.opponent} · {round.opponentScore?.toLocaleString("fr-FR") ?? "note indisponible"}</p>
        </details>}
    </li>)}</ol>
    <div className={styles.duelResult} data-visible={final} aria-live="polite">
      <h3 ref={result} tabIndex={-1}>{final ? `${duel.won?"Victoire":"Défaite"} contre ${duel.opponent}` : "Le jury dévoile les manches…"}</h3>
    </div>
    {final ? <button type="button" className={styles.duelReplay} onClick={()=>{setShown(0);setRun(value=>value+1);}}>Revoir le duel</button> :
      <button type="button" ref={skip} onClick={()=>{setShown(length+1);result.current?.focus();}}>Passer l’animation</button>}
  </section>;
}
