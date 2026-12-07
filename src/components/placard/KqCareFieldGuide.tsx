"use client";
import { BookOpen } from "lucide-react";
import { useId, useRef, useState } from "react";
import { searchKqFieldGuide } from "@/lib/kanab-quest-care-guide";
import styles from "./KqCultureCare.module.css";

export function KqCareFieldGuide({ onSelectHypothesis }: { onSelectHypothesis?: (title: string) => void } = {}) {
  const searchId = useId();
  const guideRef = useRef<HTMLDetailsElement>(null);
  const [query, setQuery] = useState("");
  const matches = searchKqFieldGuide(query);
  function closeGuide() {
    const guide = guideRef.current;
    if (!guide) return;
    guide.open = false;
    const target = guide.closest("[data-living-incidents]")?.querySelector<HTMLElement>("[data-incident-title]")
      ?? guide.querySelector<HTMLElement>("summary");
    target?.focus();
  }

  return <details ref={guideRef} className={styles.basicCareDetails} data-care-field-guide>
    <summary><BookOpen size={16} aria-hidden="true" /> Consulter l’encyclopédie · Santé des plantes</summary>
    <p>Compare deux indices : où les traces commencent et comment elles évoluent. Une fiche est une piste, pas un diagnostic.</p>
    <label htmlFor={searchId}>Chercher par symptôme ou par nom</label>
    <input id={searchId} className={styles.guideSearch} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nervures vertes, stries argentées…" />
    <p role="status">{matches.length > 0 ? `${matches.length} fiche${matches.length > 1 ? "s" : ""} à comparer.` : "Aucune fiche. Essaie un indice plus court, comme « nervures »."}</p>
    {matches.length > 0 ? <div className={styles.guideEntries}>{matches.map(entry => <details className={styles.basicCareDetails} key={entry.id}>
      <summary>{entry.title}</summary>
      <p><strong>Signes :</strong> {entry.signs}</p>
      <p><strong>Pour départager :</strong> {entry.distinguish}</p>
      <p><strong>Risque pour les voisines :</strong> {entry.spread}</p>
      <p><strong>Pistes dans le jeu :</strong> {entry.play}</p>
      <p><strong>À surveiller ensuite :</strong> {entry.watch}</p>
      <p><a href={entry.source.url} target="_blank" rel="noreferrer">{entry.source.label}</a></p>
      {onSelectHypothesis ? <button className={styles.qualityLink} data-care-field-guide-hypothesis type="button" onClick={() => {
        onSelectHypothesis(entry.title);
        closeGuide();
      }}>Retenir comme piste</button> : null}
    </details>)}</div> : null}
    <p>Un soin tardif peut encore protéger les plantes, mais les pertes définitives ne reviennent pas. Soins et délais sont des règles du jeu, pas des conseils de culture réelle.</p>
    <button className={styles.qualityLink} data-care-field-guide-return type="button" onClick={closeGuide}>Fermer le guide</button>
  </details>;
}
