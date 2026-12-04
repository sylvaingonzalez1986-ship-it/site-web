"use client";
import { BookOpen } from "lucide-react";
import { useId, useState } from "react";
import { searchKqFieldGuide } from "@/lib/kanab-quest-care-guide";
import styles from "./KqCultureCare.module.css";

export function KqCareFieldGuide() {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const matches = searchKqFieldGuide(query);
  return <details className={styles.basicCareDetails} data-care-field-guide>
    <summary><BookOpen size={16} aria-hidden="true" /> Consulter l’encyclopédie · Santé des plantes</summary>
    <p>Compare deux indices avant de choisir : où les traces commencent et comment elles évoluent. Le guide ne choisit pas le soin à ta place.</p>
    <p>Dans L’Arène, maîtriser un foyer peut protéger le reste du lot et les cultures voisines. Les pertes déjà définitives ne reviennent pas. Les soins et les délais du jeu ne sont pas des recommandations de culture réelle.</p>
    <label htmlFor={searchId}>Chercher par symptôme ou par nom</label>
    <input id={searchId} className={styles.guideSearch} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Feuilles anciennes, nervures, fils…" />
    {matches.length ? <div className={styles.guideEntries}>{matches.map(entry => <details className={styles.basicCareDetails} key={entry.id}>
      <summary>{entry.title}</summary>
      <p><strong>Signes :</strong> {entry.signs}</p>
      <p><strong>Pour départager :</strong> {entry.distinguish}</p>
      <p><strong>Risque pour les voisines :</strong> {entry.spread}</p>
      <p><strong>Dans le jeu :</strong> {entry.play}</p>
      <p><a href={entry.source.url} target="_blank" rel="noreferrer">{entry.source.label}</a></p>
    </details>)}</div> : <p role="status">Aucune fiche. Essaie un indice plus court.</p>}
  </details>;
}
