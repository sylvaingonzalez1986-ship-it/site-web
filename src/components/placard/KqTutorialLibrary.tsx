"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { getKqLoicCycleHref, type KqLoicCycle } from "@/lib/kq-loic-cycle";
import { KQ_NOTEBOOK_PRACTICED, KQ_NOTEBOOK_PRACTICE_PROOF, notebookPracticeProofKey } from "@/lib/kq-notebook-practice";
import type { FarmGuideDestination } from "@/lib/kanab-quest-guide-navigation";
import { AppDialog, useDialogNavigation } from "@/components/ui/AppDialog";
import {
  LOIC_POINT_PATHS, SYLVAIN_INVITATION, loicLessonProofLabel, type SylvainLessonId, type SylvainState, type getSylvainGuide,
} from "@/lib/kanab-quest-sylvain-guide";
import { KqGestureArt, type KqGesture } from "./KqGestureArt";
import { KqPrintedArt } from "./KqPrintedArt";
import { KqProgressMeter } from "./KqVisuals";
import styles from "./KqFarmGuide.module.css";

type LibraryProps = {
  ownerId?: string;
  practiceOnly?: boolean;
  cycle?: KqLoicCycle;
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
  completed: "Vu",
  skipped: "Passée",
  available: "Disponible",
  later: "En attente",
};

const groups: { art: KqGesture; title: string; ids: SylvainLessonId[] }[] = [
  { art: "culture", title: "Cultiver et soigner", ids: ["livingBed", "mulch", "irrigation", "inputs", "nutrition", "care", "plant", "returnBed"] },
  { art: "ranger", title: "Aménager et protéger", ids: ["coverage", "cleaning", "zones", "air", "camera", "alarm", "subscription"] },
  { art: "recolte", title: "Récolter, sécher et stocker", ids: ["harvest", "drying", "transfer", "storage"] },
  { art: "vendre", title: "Transformer et vendre", ids: ["trim", "individualJury", "processing", "commerce", "sale", "networks"] },
  { art: "finances", title: "Gérer ma ferme", ids: ["staff", "accounts", "bank", "quarter", "missions"] },
  { art: "cartes", title: "Apprendre et jouer", ids: ["encyclopedia", "arenaTable", "arenaBoard", "generalPoints", "cards"] },
];

const emptyProof = () => "";
function subscribeExerciseProof(next: () => void) {
  window.addEventListener("storage", next);
  window.addEventListener(KQ_NOTEBOOK_PRACTICED, next);
  return () => { window.removeEventListener("storage", next); window.removeEventListener(KQ_NOTEBOOK_PRACTICED, next); };
}
function readLocalProof(key: string) {
  try { return window.localStorage.getItem(key) ?? ""; } catch { return ""; }
}

const exercises = {
  farm: {
    title: "Un lot encore au Séchoir",
    question: "Le lot sera sec demain. Que peux-tu faire maintenant ?",
    options: [
      ["Lire l’échéance", "Oui. Une fois sec, le lot devra tenir en entier au Stockage."],
      ["Transférer le lot", "Le transfert sera possible quand le lot sera sec. Vérifie l’échéance et la place libre."],
    ],
  },
  arena: {
    title: "Une décision avant les dés",
    question: "Ta Botte coûte un jeton et sa condition n’est pas remplie. Comment peux-tu quand même terminer cette étape ?",
    options: [
      ["Valider mes dés sans Botte", "Oui. Tu peux valider ton placement sans jouer la Botte et conserver ton jeton."],
      ["Dépenser le jeton quand même", "Il faut remplir la condition de la Botte avant de pouvoir l’activer."],
    ],
  },
  tasting: {
    title: "Une note dans le Carnet",
    question: "En essai, tu notes un arôme de fraise. Que devient cette note ?",
    options: [
      ["Elle reste en essai", "Oui. Aucun avis publié et aucun point au Général. Pour marquer des points, il faut un avis validé sur une fleur admissible achetée pendant la saison."],
      ["Elle me donne des points", "Cet essai ne publie rien. Seul un avis validé sur une fleur admissible achetée pendant la saison compte au Général."],
    ],
  },
} as const;

function PathExercise({ path }: { path: keyof typeof exercises }) {
  const [answer, setAnswer] = useState<string>();
  const example = exercises[path];
  return <details className={styles.help} data-loic-example={path} data-loic-farm-example={path === "farm" || undefined}>
    <summary>Essayer sans lot ni dépense</summary>
    <h4>{example.title}</h4>
    <p>{example.question}</p>
    <div className={styles.actions}>
      {example.options.map(([label, explanation]) => <button key={label} type="button"
        onClick={() => setAnswer(explanation)}>{label}</button>)}
    </div>
    {answer && <p role="status">{answer}</p>}
  </details>;
}

function LibraryContents({ mode, guide, history, destination, relevant, onRetry, onAction, onSelect, onNavigate, ownerId, cycle, practiceOnly }: LibraryProps) {
  const notebookProof = useSyncExternalStore(subscribeExerciseProof, () => readLocalProof(notebookPracticeProofKey(ownerId ?? "anonymous")), emptyProof);
  const diceProof = useSyncExternalStore(subscribeExerciseProof, () => ownerId ? readLocalProof(`kq:loic:dice:proof:v1:${encodeURIComponent(ownerId)}`) : "", emptyProof);
  const [path, setPath] = useState<(typeof LOIC_POINT_PATHS)[number]>(LOIC_POINT_PATHS[0]);
  const navigate = useDialogNavigation();
  const active = mode === "active";
  const firstSteps = guide.lessons.filter(({ lesson }) => lesson.kind === "initial");
  const additionalLessons = guide.lessons.filter(({ lesson }) => lesson.kind === "context");
  const catalogue = useRef<HTMLElement>(null);
  const [allExpanded, setAllExpanded] = useState(false);
  const syncGroups = () => {
    const entries = Array.from(catalogue.current?.querySelectorAll<HTMLDetailsElement>("[data-loic-group]") ?? []);
    setAllExpanded(entries.length > 0 && entries.every(group => group.open));
  };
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
          <span className={styles.lessonStatus}>{status === "completed" ? (practiceOnly ? "Essayé" : loicLessonProofLabel(lesson.id)) : guide.pastFirstCulture && lesson.id === "supplies" ? "À revoir au prochain semis" : statusLabels[status]}</span>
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
    <section className={styles.librarySection} data-loic-point-paths aria-label="Les trois parcours de Loïc">
      <h3>Choisis ton parcours</h3>
      <div className={styles.pathChoices} role="group" aria-label="Parcours">
        {LOIC_POINT_PATHS.map(choice => <button key={choice.id} type="button" data-loic-point-path={choice.id}
          aria-pressed={choice.id === path.id} onClick={() => setPath(choice)}>
          {choice.id === "farm" ? "Ferme" : choice.id === "arena" ? "Table" : "Carnet"}
        </button>)}
      </div>
      <div key={`details:${path.id}`} className={styles.pathways} data-loic-path-detail={path.id}>
        <div className={styles.pathIntroduction}>
          <strong aria-live="polite">{path.title}</strong>
          <span>{path.intro}</span>
          {(path.id === "arena" && diceProof || path.id === "tasting" && notebookProof === KQ_NOTEBOOK_PRACTICE_PROOF)
            && <small className={styles.lessonStatus} data-loic-path-proof="practice">Essayé</small>}
          <button type="button" className={styles.primary} onClick={() => navigate(() => {
            if (path.id === "farm" && !active) onAction({type:mode === "invited" ? "start" : "resume"});
            if (path.id === "farm" && cycle?.flowerId) {
              const next = cycle.sold ? "bed" : cycle.transferred ? "storage" : "drying";
              const href = getKqLoicCycleHref(cycle,next);
              if (href) { onNavigate({...path.destination,href}); return; }
            }
            if (path.id === "farm" && cycle?.runId) {
              const href = getKqLoicCycleHref(cycle,"game");
              if (href) { onNavigate({view:"game",href}); return; }
            }
            onNavigate(path.destination);
          })}><KqPrintedArt kind={path.id === "farm" ? "warehouse" : path.id === "arena" ? "arena" : "field-guide"} variant="destination" className={styles.pathArt} />{path.id === "farm" && cycle ? "Reprendre mon suivi" : path.action}</button>
        </div>
        <details>
          <summary aria-label={`Détails du parcours · ${path.title}`}>Détails du parcours</summary>
          <p>{path.detail}</p>
        </details>
      </div>
      <PathExercise key={`exercise:${path.id}`} path={path.id} />
    </section>
    {guide.pastFirstCulture && <p data-loic-first-culture-past>Première culture déjà réalisée. Les lectures anciennes restent à revoir, sans rien acheter ni ressemer.</p>}
    {!guide.pastFirstCulture && (history === "ready" || guide.completed > 0) && <>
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
      {groups.map(group => <details key={group.title} data-loic-group onToggle={syncGroups}>
        <summary><KqGestureArt kind={group.art} size={34} /><strong>{group.title}</strong></summary>
        {register(additionalLessons.filter(({ lesson }) => group.ids.includes(lesson.id)))}
      </details>)}
      <button type="button" aria-expanded={allExpanded} onClick={() => {
        const entries = Array.from(catalogue.current?.querySelectorAll<HTMLDetailsElement>("[data-loic-group]") ?? []);
        const expand = !entries.every(group => group.open);
        entries.forEach(group => { group.open = expand; });
        setAllExpanded(expand);
        if (expand) {
          const first = catalogue.current?.querySelector<HTMLElement>("summary");
          first?.focus({ preventScroll: true });
          first?.scrollIntoView({ block: "start" });
        }
      }}>{allExpanded ? "Replier toutes les fiches" : "Afficher toutes les fiches"}</button>
    </section>
  </>;
}

export function KqTutorialLibrary({ open, onClose, ...props }: LibraryProps & { open: boolean; onClose: () => void }) {
  return <AppDialog open={open} onClose={onClose} title="Apprendre avec Loïc" closeLabel="Fermer le guide de Loïc"
    className={styles.library} bodyClassName={styles.libraryBody} dialogProps={{ "data-sylvain-library": true }}>
    <LibraryContents {...props} />
  </AppDialog>;
}
