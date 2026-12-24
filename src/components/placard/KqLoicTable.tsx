"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { KqChapterHeading } from "./KqChapterHeading";
import styles from "./KqCompetition.module.css";
import { LOIC_TABLE_V9_URL, readLoicTable, recordLoicTableProof, startLoicTable } from "../../../public/kanab-quest/arene-v9/loic-session-v1.mjs";

export function KqLoicTable({ owner, onBack }: { owner?: string; onBack?: () => void }) {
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

  return <section className={styles.arena} data-kq-skin="estran" data-kq-competition data-competition-ready="true" aria-label="Entraînement à la Table de dés">
    <div ref={heading}><KqChapterHeading title="La Table de dés avec Loïc" level={2} tabIndex={-1} compact /></div>
    <div className={styles.sheet}>
      <p>Ton Buddie et tes six Bottes sont prêtés. Échange tes dés, essaie une Botte ou un pouvoir, puis valide les six étapes. Il n’est pas nécessaire de gagner.</p>
      <p>Hors classement. Aucun achat, pack ou stock n’est modifié.</p>
      {attempt > 0 && <p role="status">{attempt === 6 ? "Exercice terminé · 6 étapes sur 6." : attempt + " étapes sur 6 validées."}</p>}
      <nav className={styles.nav} data-kq-palette="choices" aria-label="Exercice de Loïc">
        <button type="button" className={styles.primary} onClick={openTable} data-loic-v9-launch>{attempt === 6 ? "Refaire l’exercice" : attempt ? "Reprendre l’exercice" : "Jouer les six étapes"}</button>
        {onBack ? <button type="button" onClick={onBack}>Retour à l’Arène</button> : <Link href="/arene/placard?view=competition">Retour à l’Arène</Link>}
      </nav>
      {warning && <p role="status">{warning} <a href={LOIC_TABLE_V9_URL}>Jouer sans sauvegarder</a></p>}
    </div>
  </section>;
}
