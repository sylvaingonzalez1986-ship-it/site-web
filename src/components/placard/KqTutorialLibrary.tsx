"use client";

import { useRef } from "react";
import type { FarmGuideDestination } from "@/lib/kanab-quest-guide-navigation";
import { AppDialog, useDialogNavigation } from "@/components/ui/AppDialog";
import {
  LOIC_POINT_PATHS, SYLVAIN_INVITATION, type SylvainLessonId, type SylvainState, type getSylvainGuide,
} from "@/lib/kanab-quest-sylvain-guide";
import { KqPrintedArt } from "./KqPrintedArt";
import { KqProgressMeter } from "./KqVisuals";
import styles from "./KqFarmGuide.module.css";

type LibraryProps = {
  history: "checking" | "ready" | "partial" | "error";
  destination: FarmGuideDestination;
  relevant: readonly string[];
  onRetry: () => void;
  onNavigate: (destination: FarmGuideDestination) => void;
  mode: SylvainState["mode"];
  guide: ReturnType<typeof getSylvainGuide>;
  onAction: (action: { type: "start" | "pause" | "resume" | "off" | "skip" | "follow" }) => void;
  onSelect: (id: SylvainLessonId) => void;
};

const statusLabels = {
  completed: "Validée",
  skipped: "Passée",
  available: "Disponible",
  later: "Pour plus tard",
};

const groups: { title: string; ids: SylvainLessonId[] }[] = [
  { title: "Cultiver et soigner", ids: ["livingBed", "mulch", "irrigation", "inputs", "care", "returnBed"] },
  { title: "Aménager et protéger", ids: ["coverage", "cleaning", "zones", "air", "camera", "alarm", "subscription"] },
  { title: "Récolter, sécher et stocker", ids: ["harvest", "drying", "transfer", "storage"] },
  { title: "Transformer et vendre", ids: ["trim", "processing", "commerce", "networks"] },
  { title: "Gérer ma ferme", ids: ["staff", "bank", "quarter", "missions"] },
  { title: "Apprendre et jouer", ids: ["encyclopedia", "arenaTable", "arenaBoard", "generalPoints", "individualJury", "cards"] },
];

function LibraryContents({ mode, guide, history, destination, relevant, onRetry, onAction, onSelect, onNavigate }: LibraryProps) {
  const navigate = useDialogNavigation();
  const active = mode === "active";
  const firstSteps = guide.lessons.filter(({ lesson }) => lesson.kind === "initial");
  const additionalLessons = guide.lessons.filter(({ lesson }) => lesson.kind === "context");
  const catalogue = useRef<HTMLElement>(null);
  const local = additionalLessons.filter(({ lesson }) => lesson.destination.view === destination.view
    && (!lesson.destination.section || lesson.destination.section === destination.section));
  const observed = additionalLessons.filter(({ lesson }) => relevant.includes(lesson.id));
  const useful = [...new Set([...observed, ...local])].slice(0, 3);
  const reveal = (id: SylvainLessonId) => {
    const details = catalogue.current?.querySelector<HTMLDetailsElement>(`[data-sylvain-lesson="${id}"] > details`);
    if (!details) return;
    const group = details.closest<HTMLDetailsElement>("[data-loic-group]");
    if (group) group.open = true;
    details.open = true;
    details.querySelector("summary")?.focus({ preventScroll: true });
    details.scrollIntoView({ block: "nearest" });
  };
  const register = (lessons: typeof guide.lessons) => <ol className={styles.register}>
    {lessons.map(({ lesson, status }) => <li key={lesson.id} data-sylvain-lesson={lesson.id} data-status={status}>
      <details>
        <summary>
          <strong>{lesson.title}</strong>
          <span className={styles.lessonStatus}>{statusLabels[status]}</span>
        </summary>
        <p>{lesson.body}</p>
        <p><strong>{lesson.action}</strong></p>
        {(status === "completed" || status === "skipped" || (active && status === "available" && guide.current?.id !== lesson.id))
          && <button type="button" className={styles.primary} data-sylvain-select={lesson.id}
            onClick={() => navigate(() => onSelect(lesson.id))}>{status === "available" ? "Suivre cette étape" : "Me remontrer"}</button>}
      </details>
    </li>)}
  </ol>;
  return <>
    {history !== "ready" && <div role="status" data-loic-history={history}>
      <p>{history === "checking" ? "Lecture des acquis…" : history === "partial" ? "Historique partiel. Seuls les gestes vérifiés comptent." : "Historique indisponible. Tes acquis enregistrés ici sont conservés."}</p>
      {history !== "checking" && <button type="button" onClick={onRetry}>Vérifier à nouveau</button>}
    </div>}
    <section className={styles.librarySection} data-loic-point-paths aria-label="Trois façons de te classer">
      <h3>Trois façons de te classer</h3>
      <p>Les points de l’entreprise et des dégustations se lisent dans « Mon rang et mes gains ». Pour les duels, consulte le tableau de l’Arène.</p>
      <ul className={styles.pathways}>
        {LOIC_POINT_PATHS.map(path => <li key={path.id} data-loic-point-path={path.id}>
          <details>
            <summary><strong>{path.title}</strong><span>{path.intro}</span></summary>
            <p>{path.detail}</p>
            <button type="button" onClick={() => navigate(() => onNavigate(path.destination))}><KqPrintedArt kind={path.id === "farm" ? "warehouse" : path.id === "arena" ? "arena" : "field-guide"} variant="destination" className={styles.pathArt} />{path.action}</button>
          </details>
        </li>)}
      </ul>
    </section>
    {(history === "ready" || guide.completed > 0) && <>
      <KqProgressMeter label="Gestes de départ validés" value={guide.completed} max={firstSteps.length} />
      {!guide.initialComplete && <p>{guide.skipped > 0 && `${guide.skipped} passé${guide.skipped > 1 ? "s" : ""} · `}{guide.pending} à découvrir ou à vérifier</p>}
    </>}
    {guide.initialComplete && <p data-sylvain-initial-complete>Tu as terminé le parcours de départ.</p>}
    {guide.current && active ? <div className={styles.current}>
      <h3>{guide.current.title}</h3>
      <p>{guide.current.body}</p>
      <p><strong>{guide.replay ? "Relecture seule, rien à refaire." : guide.current.action}</strong></p>
      {!guide.replay && guide.hint && <p className={styles.hint}>{guide.hint}</p>}
      {!guide.recovery && <div className={styles.actions}>
        {guide.replay ? <button type="button" data-sylvain-control="follow" onClick={() => navigate(() => onAction({ type: "follow" }))}>Suivre ma partie</button>
          : <button type="button" data-sylvain-control="skip" onClick={() => navigate(() => onAction({ type: "skip" }))}>Passer l’étape</button>}
      </div>}
    </div> : null}
    {mode === "invited" && history === "ready" && <p>{SYLVAIN_INVITATION.body}</p>}
    <div className={styles.actions}>
      {active ? <button type="button" data-sylvain-control="pause" onClick={() => navigate(() => onAction({ type: "pause" }))}>Mettre en pause</button>
        : <button type="button" className={styles.primary} data-sylvain-control={mode === "invited" ? "start" : "resume"}
          onClick={() => navigate(() => onAction({ type: mode === "invited" ? "start" : "resume" }))}>{mode === "invited" ? "Activer Loïc" : "Reprendre le guide"}</button>}
      {mode !== "off" && <button type="button" data-sylvain-control="off" onClick={() => navigate(() => onAction({ type: "off" }))}>Fermer le guide</button>}
    </div>
    {useful.length > 0 && <section className={styles.librarySection}>
      <h3>Utile ici</h3>
      <div className={styles.actions}>{useful.map(({ lesson }) =>
        <button key={lesson.id} type="button" data-loic-here={lesson.id} onClick={() => reveal(lesson.id)}>{lesson.title}</button>)}</div>
    </section>}
    <details className={styles.help}>
      <summary data-sylvain-control="help">Fonctionnement du guide</summary>
      <p>« Me montrer » repère le geste à faire dans le jeu. Tu peux passer une étape, explorer à ton rythme et relire une fiche ici. Tes étapes sont conservées dans ce navigateur pour ce compte.</p>
    </details>
    <section className={styles.librarySection} data-sylvain-library-first-steps>
      <h3>Parcours de départ</h3>
      {register(firstSteps)}
    </section>
    <section ref={catalogue} className={styles.librarySection} data-sylvain-library-additional>
      <h3>Fiches facultatives · {additionalLessons.length}</h3>
      {groups.map(group => <details key={group.title} data-loic-group>
        <summary><strong>{group.title}</strong></summary>
        {register(additionalLessons.filter(({ lesson }) => group.ids.includes(lesson.id)))}
      </details>)}
      <button type="button" onClick={() => {
        catalogue.current?.querySelectorAll<HTMLDetailsElement>("[data-loic-group]").forEach(group => { group.open = true; });
        const first = catalogue.current?.querySelector<HTMLElement>("summary");
        first?.focus();
        first?.scrollIntoView({ block: "start" });
      }}>Afficher toutes les fiches</button>
    </section>
  </>;
}

export function KqTutorialLibrary({ open, onClose, ...props }: LibraryProps & { open: boolean; onClose: () => void }) {
  return <AppDialog open={open} onClose={onClose} title="Guide de Loïc" closeLabel="Fermer le guide de Loïc"
    className={styles.library} bodyClassName={styles.libraryBody} dialogProps={{ "data-sylvain-library": true }}>
    <LibraryContents {...props} />
  </AppDialog>;
}
