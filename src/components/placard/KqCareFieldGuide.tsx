"use client";
import { useKqLanguage } from "@/components/placard/KqLanguage";
import { BookOpen, ChevronDown, Search, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { searchKqFieldGuide } from "@/lib/kanab-quest-care-guide";
import styles from "./KqCultureCare.module.css";

const sampleClues = ["Nervures vertes", "Stries argentées", "Taches blanches", "Feuilles qui tombent"];

export function KqCareFieldGuide({ onSelectHypothesis, inline, compact, externalQuery, returnLabel = "Fermer le carnet" }: {
  onSelectHypothesis?: (title: string) => void; inline?: boolean; externalQuery?: string;
  compact?: boolean; returnLabel?: string;
} = {}) {
  const { t, lang } = useKqLanguage();
  const searchId = useId();
  const headingId = useId();
  const guideRef = useRef<HTMLDetailsElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [browse, setBrowse] = useState(false);
  const activeQuery = (externalQuery ?? query).trim();
  const matches = activeQuery || browse ? searchKqFieldGuide(activeQuery, { translate: t }) : [];
  function closeGuide(toCulture = false) {
    const guide = guideRef.current;
    if (!guide) return;
    guide.open = false;
    const target = (toCulture ? guide.closest("[data-living-incidents]")?.querySelector<HTMLElement>("[data-incident-title]") : null)
      ?? guide.querySelector<HTMLElement>("summary");
    target?.focus();
  }

  const content = <div className={styles.guideContent}>
    <h3 id={headingId}>Carnet des symptômes</h3>
    {externalQuery === undefined && <>
      <p>Pars de ce que tu vois. Compare les signes avant de retenir une piste.</p>
      <search aria-label="Recherche par symptôme">
        <label htmlFor={searchId}><Search size={18} aria-hidden="true" /> Quel signe observes-tu ?</label>
        <div className={styles.guideInput}>
          <input ref={inputRef} id={searchId} className={styles.guideSearch} type="search" autoComplete="off" maxLength={160} value={query} onChange={event => setQuery(event.target.value)} placeholder="Ex. : nervures vertes" />
          {query && <button type="button" className={styles.guideClear} aria-label="Effacer le symptôme" onClick={() => { setQuery(""); inputRef.current?.focus(); }}><X size={18} aria-hidden="true" /></button>}
        </div>
      </search>
      <div className={styles.guideSamples} aria-label="Exemples de symptômes">
        {sampleClues.map(clue => <button key={clue} type="button" data-guide-clue={clue} className={styles.qualityLink} aria-pressed={query === t(clue)} onClick={() => setQuery(t(clue))}>{clue}</button>)}
      </div>
      {!activeQuery && <button type="button" className={styles.guideBrowse} aria-expanded={browse} onClick={() => setBrowse(!browse)}>
        {browse ? "Masquer la liste des fiches" : "Parcourir toutes les fiches"}
      </button>}
    </>}
    {(activeQuery || browse) && <p role="status">{matches.length > 0
      ? lang === "en" ? `${matches.length} ${matches.length === 1 ? "entry" : "entries"} to compare`
        : `${matches.length} fiche${matches.length > 1 ? "s" : ""} à comparer`
      : "Aucune piste trouvée. Essaie un signe plus court, comme « nervures »."}</p>}
    {matches.length > 0 && <div className={styles.guideEntries}>{matches.map(entry => <details className={styles.guideCard} key={entry.id}>
      <summary>
        <span className={styles.guideCardTitle}><strong>{entry.title}</strong><ChevronDown size={20} aria-hidden="true" /></span>
        <span>{entry.signs}</span>
      </summary>
      <div className={styles.guideArticle}>
        <h4>Comment faire la différence ?</h4>
        <p>{entry.distinguish}</p>
        <h4>Risque pour les cultures voisines</h4>
        <p>{entry.spread}</p>
        <h4>Dans le jeu : quoi regarder ensuite ?</h4>
        <p>{entry.play}</p>
        <p>{entry.watch}</p>
        <a href={entry.source.url} target="_blank" rel="noreferrer">Source : {entry.source.label}</a>
        {onSelectHypothesis && <button className={styles.qualityLink} data-care-field-guide-hypothesis type="button" onClick={() => {
          onSelectHypothesis(entry.title);
          closeGuide(true);
        }}>Retenir cette piste</button>}
      </div>
    </details>)}</div>}
    {!inline && <button className={styles.qualityLink} data-care-field-guide-return type="button" onClick={() => closeGuide(Boolean(onSelectHypothesis))}>{returnLabel}</button>}
  </div>;

  if (inline) return <section className={styles.fieldGuide} aria-labelledby={headingId} data-care-field-guide>{content}</section>;
  return <details ref={guideRef} data-compact={compact || undefined} className={styles.fieldGuide} data-care-field-guide>
    <summary className={styles.guideOpener}><BookOpen size={22} aria-hidden="true" />
      <span>{compact ? <strong>Comparer les signes</strong> : <><strong>Encyclopédie</strong><small>Rechercher un symptôme et comparer les pistes</small></>}</span><ChevronDown size={20} aria-hidden="true" />
    </summary>
    {content}
  </details>;
}
