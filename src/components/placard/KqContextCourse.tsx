"use client";
import { BookOpen, Droplets, Route, Sprout } from "lucide-react";
import { useState } from "react";
import { AppDialog } from "@/components/ui/AppDialog";
import type { CannabisReferenceArticle } from "@/lib/kanab-quest-cannabis-reference-types";
import type { HistorySource } from "@/lib/kanab-quest-school-history-types";
import styles from "./KqContextCourse.module.css";
import { KQ_SUBSTRATE_COURSE_ID } from "@/lib/kq-substrate-course";
import { KqSubstrateCutaway } from "./KqSubstrateCutaway";
import board from "./KqWarehousePilotage.module.css";

export function KqContextCourse({ article, sources, cues, opening, returnLabel, disabled }: {
  article: CannabisReferenceArticle; sources: readonly HistorySource[];
  cues: readonly { label: string; value: string }[];
  opening: string; returnLabel: string; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const substrate = article.id === KQ_SUBSTRATE_COURSE_ID;
  const icons = [Droplets, Route, Sprout];
  return <>
    <button type="button" className={styles.guideLink} aria-haspopup="dialog" data-context-course-trigger={article.id} disabled={disabled}
      onClick={() => setOpen(true)}><BookOpen size={19} aria-hidden="true" /> {opening}</button>
    <AppDialog open={open} onClose={() => setOpen(false)} title={substrate ? "Le mélange du bac" : article.title}
      closeLabel={returnLabel} dialogProps={{ "data-context-course": article.id }}
      footer={<button className={board.control} data-context-course-return type="button" onClick={() => setOpen(false)}>{returnLabel}</button>}>
      <div className={styles.course}>
        {substrate ? <KqSubstrateCutaway/> : null}
        {cues.length > 0 && <dl className={substrate ? styles.bacCue : styles.cueList} aria-label="Les repères du cours">
          {cues.map((cue, index) => {
            const Icon = icons[index];
            return <div key={cue.label}>{!substrate && Icon ? <Icon aria-hidden="true" size={20}/> : null}
              <dt>{cue.label}</dt><dd>{cue.value}</dd>
            </div>;
          })}
        </dl>}
        {!substrate && article.diagram ? <ol className={styles.quickPath} aria-label="Avant d’agir">
          {article.diagram.nodes.map((node, index) => <li key={node.label}><span aria-hidden="true">{index + 1}</span><div><strong>{node.label}</strong><small>{node.detail}</small></div></li>)}
        </ol> : null}
        <details className={styles.more}><summary>Explications et exemples</summary>
          {article.sections.map(section => <section key={section.id} data-context-course-step={section.id}>
            <h4>{section.title}</h4>
            {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            {section.details && <details><summary>{section.details.title}</summary>{section.details.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</details>}
          </section>)}
          {article.sections.some(section => section.basis === "game") && <small>Les chiffres du jeu ne sont pas des recommandations pour une situation réelle.</small>}
        </details>
        <details data-context-course-sources><summary>Sources scientifiques</summary>
          <ul>{sources.map(source => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a><p>{source.limitation}</p></li>)}</ul>
        </details>
      </div>
    </AppDialog>
  </>;
}
