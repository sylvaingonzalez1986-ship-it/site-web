"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { KqPrintedArt } from "./KqPrintedArt";
import { useKqLanguage } from "./KqLanguage";
import { KqChapterHeading } from "./KqChapterHeading";
import styles from "./KqCompetition.module.css";
import { LOIC_TABLE_V9_URL, readLoicTable, recordLoicTableProof, startLoicTable } from "../../../public/kanab-quest/arene-v9/loic-session-v1.mjs";

export function KqLoicTable({ owner, onBack }: { owner?: string; onBack?: () => void }) {
  const {lang} = useKqLanguage();
  const en = lang === "en";
  const [attempt, setAttempt] = useState(0);
  const [warning, setWarning] = useState("");
  const heading = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const refresh = () => {
      try {
        const run = readLoicTable(window.sessionStorage);
        setAttempt(run?.owner === (owner ?? "") ? run.moves.length : 0);
        if (owner) recordLoicTableProof(window.sessionStorage, window.localStorage, owner);
      } catch { /* The unregistered lesson is still available. */ }
    };
    refresh();
    window.addEventListener("pageshow", refresh);
    heading.current?.querySelector("h2")?.focus({ preventScroll: true });
    return () => window.removeEventListener("pageshow", refresh);
  }, [owner]);

  function openTable() {
    try {
      startLoicTable(window.sessionStorage, owner ?? "", crypto.randomUUID(), crypto.getRandomValues(new Uint32Array(1))[0]);
      window.location.assign(LOIC_TABLE_V9_URL);
    } catch {
      setWarning("Le navigateur ne permet pas de garder ta progression. Tu peux quand même jouer l’exercice.");
    }
  }

  return <section className={styles.arena} data-kq-skin="estran" data-kq-competition data-competition-ready="true" aria-label={en ? "Dice Table practice" : "Entraînement à la Table de dés"}>
    <div ref={heading}><KqChapterHeading title={en ? "The Dice Table with Loïc" : "La Table de dés avec Loïc"} level={2} tabIndex={-1} compact /></div>
    <div className={styles.sheet}>
      <div className={styles.firstLoicTrial}>
        <KqPrintedArt kind="arena" variant="destination" className={styles.firstLoicTrialArt} />
        <div><p>{en ? "A lent Buddie and six cards. Move your dice, try a card or power, then confirm." : "Un Buddie et six Bottes prêtés. Déplace un dé, essaie une Botte ou un pouvoir, puis valide."}</p>
          <p>{en ? "Practice only · no purchases or ranking" : "Entraînement · aucun achat ni classement"}</p></div>
      </div>
      <ol className={styles.firstLoicProgress} aria-label={en ? "Confirmed training rounds" : "Étapes d’entraînement validées"}>{Array.from({length:6}, (_, i) => <li key={i} data-confirmed={i < attempt}>{i+1}<span className={styles.firstLoicSr}>{i<attempt ? (en ? " confirmed" : " validée") : (en ? " to play" : " à jouer")}</span></li>)}</ol>
      {attempt > 0 && <p role="status">{attempt === 6 ? (en ? "Practice finished · 6 of 6 rounds." : "Exercice terminé · 6 étapes sur 6.") : attempt + (en ? " of 6 rounds confirmed." : " étapes sur 6 validées.")}</p>}
      <nav className={`${styles.nav} ${styles.firstLoicNav}`} data-kq-palette="choices" aria-label={en ? "Loïc’s practice" : "Exercice de Loïc"}>
        <button type="button" className={styles.primary} onClick={openTable} data-loic-v9-launch>{attempt === 6 ? (en ? "Replay practice" : "Refaire l’exercice") : attempt ? (en ? "Resume practice" : "Reprendre l’exercice") : (en ? "Play the six rounds" : "Jouer les six étapes")}</button>
        {onBack ? <button type="button" onClick={onBack}>{en ? "Back to Arena" : "Retour à l’Arène"}</button> : <Link href="/arene/placard?view=competition">{en ? "Back to Arena" : "Retour à l’Arène"}</Link>}
      </nav>
      {warning && <p role="status">{warning} <a href={LOIC_TABLE_V9_URL}>Jouer sans sauvegarder</a></p>}
    </div>
  </section>;
}
