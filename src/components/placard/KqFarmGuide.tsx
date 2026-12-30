"use client";

import Image from "next/image";
import { ArrowRight, BookOpen, Check, MapPin, Pause, X } from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { KQ_FARM_GUIDE_OPEN_EVENT, type FarmGuideDestination } from "@/lib/kanab-quest-guide-navigation";
import {
  getSylvainGuide, mergeLoicProofs, readSylvainState, sylvainStorageKey, SYLVAIN_INVITATION, SYLVAIN_LESSONS, updateSylvainGuide, writeSylvainState,
  type SylvainObservations,
} from "@/lib/kanab-quest-sylvain-guide";
import { getLoicHistoricalAchievements, readSylvainObservations } from "@/lib/kanab-quest-sylvain-observations";
import { getKqLoicCycleHref, sameKqLoicObject, type KqLoicCycle } from "@/lib/kq-loic-cycle";
import { warehouseFirstStep } from "@/lib/kq-warehouse-first-step";
import { coachAction } from "@/lib/kq-tutorial-coaching";
import { KqTutorialLibrary } from "./KqTutorialLibrary";
import { KqTutorialHand } from "./KqTutorialHand";
import { KqPrintedArt } from "./KqPrintedArt";
import { useKqLanguage } from "./KqLanguage";
import { FIRST_MINUTE_DESTINATIONS, showFirstMinutes, showPracticeWhileWaiting } from "@/lib/kq-first-minutes";
import styles from "./KqFarmGuide.module.css";
import layout from "./KqMobileLayout.module.css";

const browserStorage = {
  getItem: (key: string) => window.localStorage.getItem(key),
  setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
};
const emptyObservations: SylvainObservations = { achieved: [], relevant: [], hints: {} };
const initialLessons = SYLVAIN_LESSONS.filter(lesson => lesson.kind === "initial");
const dialogSelector = 'dialog[open], [role="dialog"][aria-modal="true"]';
const focusableSelector = 'button, a[href], input, select, textarea, summary, [tabindex]';

type Guide = ReturnType<typeof getSylvainGuide>;
type Lesson = NonNullable<Guide["current"]>;
type GuideAction = Parameters<typeof updateSylvainGuide>[1];

function visible(node: HTMLElement) {
  if (node.closest('[inert], [hidden], [aria-hidden="true"], dialog:not([open])')
    || !node.getClientRects().length || window.getComputedStyle(node).visibility !== "visible") return false;
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    if (parent.matches("details:not([open])") && !parent.querySelector(":scope > summary")?.contains(node)) return false;
  }
  return true;
}

function activeDialog() {
  const openDialogs = Array.from(document.querySelectorAll<HTMLElement>(dialogSelector)).filter(visible);
  const focused = document.activeElement?.closest<HTMLElement>(dialogSelector);
  return focused && openDialogs.includes(focused) ? focused : openDialogs.at(-1);
}

const cycleLesson = new Set(["harvest","drying","transfer","storage","trim","individualJury","commerce","sale","returnBed"]);
function firstWarehouseStep(lesson: Guide["current"], firstStep?: string) {
  return lesson?.id === (firstStep === "install" || firstStep === "manual" ? "install" : "prepare")
    ? warehouseFirstStep(firstStep) : null;
}

function findTarget(lesson: Lesson, root: ParentNode, cycle?: KqLoicCycle, firstStep?: string) {
  // A new bed must be filled before the generic variety picker is useful.
  const step = firstWarehouseStep(lesson, firstStep);
  const primary = step && root.querySelector<HTMLElement>(step.target);
  if (primary && visible(primary) && !primary.matches(':disabled, [aria-disabled="true"]')) return primary;
  const order = lesson.id === "storage" && root.querySelector("[data-storage-for-dryer]") ? ["storage-overview"] : lesson.targets;
  for (const target of order) {
    const candidates = Array.from(root.querySelectorAll<HTMLElement>(`[data-sylvain-target~="${target}"]`))
      .filter(node => visible(node) && !node.matches(':disabled, [aria-disabled="true"]'))
      .filter(node => {
        if (!cycle || !cycleLesson.has(lesson.id)) return true;
        const lot = node.closest<HTMLElement>("[data-guide-flower-id], [data-commerce-flower], [data-drying-transfer-row], [data-loic-lot-run]");
        const flowerId = lot?.dataset.guideFlowerId ?? lot?.dataset.commerceFlower ?? lot?.dataset.dryingTransferRow;
        const runId = lot?.dataset.loicLotRun;
        return Boolean(lot && sameKqLoicObject(cycle, {flowerId, runId, zoneId:lot.dataset.loicLotZone}));
      });
    const contextual = target === "storage-details" || target === "care-signs" || target === "care";
    const highlighted = contextual && candidates.length > 1
      ? candidates.filter(node => node.closest('[data-conservation-lot][data-selected=true], [data-warehouse-unified-zone]'))
      : candidates;
    const control = contextual && highlighted.length > 1 ? undefined : highlighted[0];
    if (control) return control;
  }
  return null;
}

function portrait(lesson?: Lesson | null) {
  const view = lesson?.destination.view;
  if (view === "school") return "savoir";
  if (lesson?.id === "next" || lesson?.id === "quarter") return "defi";
  if (view === "workshop" || view === "harvests" || view === "staff") return "atelier";
  return "culture";
}

export function KqFarmGuide({ ownerId, practiceOnly = false, initialOpen = false, destination, onNavigate, onActiveChange }: {
  ownerId?: string;
  practiceOnly?: boolean;
  initialOpen?: boolean;
  destination: FarmGuideDestination;
  onNavigate: (destination: FarmGuideDestination & { flowerId?: string }) => void;
  onActiveChange: (active: boolean, started: boolean, completed: boolean, shown: boolean) => void;
}) {
  const { lang } = useKqLanguage();
  const en = lang === "en";
  const accountId = practiceOnly ? `essai:${ownerId ?? "guest"}` : ownerId ?? "guest";
  const [state, setState] = useState(() => readSylvainState(browserStorage, accountId));
  const stateRef = useRef(state);
  const [observations, setObservations] = useState(emptyObservations);
  const observationsKey = useRef("");
  const [bookOpen, setBookOpen] = useState(initialOpen);
  const [feedback, setFeedback] = useState("");
  const [planTip, setPlanTip] = useState<string>();
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [targetNode, setTargetNode] = useState<HTMLElement | null>(null);
  const [history, setHistory] = useState<"checking" | "ready" | "partial" | "error">(ownerId && !practiceOnly ? "checking" : "ready");
  const [dialogHost, setDialogHost] = useState<HTMLElement | null>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLElement | null>(null);
  const focusFrame = useRef(0);
  const sowingFocus = useRef<HTMLDialogElement | null>(null);
  const sowingFocusFrame = useRef(0);
  const titleId = useId();

  const guide = getSylvainGuide(state, observations);
  const { current, replay, hint } = guide;
  const active = state.mode === "active";
  const invite = state.mode === "invited" && history !== "checking";
  const hub = destination.view === "hub";
  const historyIssue = history === "error" || history === "partial";
  const quickStart = showFirstMinutes({state,history,hub,authenticated:!!ownerId,practiceOnly});
  const practiceWhileWaiting = !practiceOnly && !!ownerId && showPracticeWhileWaiting(state,current?.id,replay);
  const shown = (active || invite || state.mode === "paused") && destination.section !== "loic-dice" && !(invite && !historyIssue && destination.section === "first-packs");
  const started = state.mode !== "invited";

  const apply = useCallback((action: GuideAction) => {
    const local = stateRef.current;
    const before = mergeLoicProofs(local, readSylvainState(browserStorage, accountId));
    const next = updateSylvainGuide(before, action);
    if (JSON.stringify(local) === JSON.stringify(next)) return local;
    stateRef.current = next;
    setState(next);
    if (writeSylvainState(browserStorage, accountId, next) === false) setStorageUnavailable(true);
    if (action.type === "observe") {
      const finished = [...new Set([...next.completed.filter(id => !before.completed.includes(id)), ...(next.cycle?.steps ?? []).filter(id => !before.cycle?.steps?.includes(id))])];
      if (finished.length) {
        const nextGuide = getSylvainGuide(next, action.observations);
        setFeedback(practiceOnly ? "Essai en démo."
          : finished.includes("sale") ? "Vente confirmée."
          : finished.includes("transfer") ? "Transfert confirmé."
          : finished.includes("launch") ? "Semis confirmé."
          : nextGuide.initialComplete && !getSylvainGuide(before, action.observations).initialComplete ? "Départ terminé."
          : finished.includes("install") ? "Matériel installé."
          : finished.includes("warehouse") ? "Entrepôt ouvert."
          : finished.length === 1 ? "Étape validée." : `${finished.length} étapes validées.`);
      }
    } else {
      setFeedback(action.type === "skip" ? "Étape passée." : "");
    }
    return next;
  }, [accountId, practiceOnly]);

  const mark = useCallback((target: HTMLElement | null) => {
    if (marker.current && marker.current !== target) {
      marker.current.classList.remove(styles.target);
      marker.current.removeAttribute("data-sylvain-highlight");
    }
    if (target) {
      if (target !== marker.current && target.matches('[data-sylvain-target="install-plan"], [data-sylvain-target="install-material"], [data-warehouse-first-plan], [data-sylvain-target="prepare-packs"], [data-sylvain-target="prepare-choice"], [data-sylvain-target="prepare-bed-quote"], [data-sylvain-target="prepare-semis"], [data-sylvain-target="prepare-bed-sow"]')) {
        requestAnimationFrame(() => {
          if (!target.isConnected || marker.current !== target) return;
          const r = target.getBoundingClientRect();
          const height = window.visualViewport?.height ?? window.innerHeight;
          if (r.top < 72 || r.bottom > height - 12) target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
        });
      }
      const sowingDialog = sowingFocus.current;
      if (sowingDialog && target.matches('[data-sylvain-target="prepare-packs"], [data-sylvain-target="prepare-choice"]') && sowingDialog.contains(target)) {
        sowingFocus.current = null;
        sowingFocusFrame.current = requestAnimationFrame(() => {
          sowingFocusFrame.current = 0;
          if (!sowingDialog.open || !target.isConnected || marker.current !== target) return;
          const focused = document.activeElement;
          if (focused && focused !== document.body && !focused.matches('[data-zone-section="culture"][aria-pressed="true"]')) return;
          target.focus({ preventScroll: true });
        });
      }
      if (!target.classList.contains(styles.target)) target.classList.add(styles.target);
      if (!target.hasAttribute("data-sylvain-highlight")) target.setAttribute("data-sylvain-highlight", "");
    }
    marker.current = target;
  }, []);

  useEffect(() => {
    if (!active || replay || bookOpen) return;
    function rememberSowing(event: MouseEvent) {
      cancelSowing();
      const sender = event.target instanceof Element && event.target.closest<HTMLElement>('[data-sylvain-target="prepare-bed-sow"]');
      sowingFocus.current = sender ? sender.closest<HTMLDialogElement>('dialog[data-warehouse-unified-zone][open]') : null;
    }
    function cancelSowing() {
      sowingFocus.current = null;
      cancelAnimationFrame(sowingFocusFrame.current);
      sowingFocusFrame.current = 0;
    }
    document.addEventListener("click", rememberSowing, true);
    document.addEventListener("keydown", cancelSowing, true);
    document.addEventListener("pointerdown", cancelSowing, true);
    return () => {
      cancelSowing();
      document.removeEventListener("click", rememberSowing, true);
      document.removeEventListener("keydown", cancelSowing, true);
      document.removeEventListener("pointerdown", cancelSowing, true);
    };
  }, [active, replay, bookOpen]);

  const scan = useEffectEvent(() => {
    const root = anchor.current?.closest("[data-placard-view]");
    if (!root) return;
    const dialog = activeDialog();
    const cycle = stateRef.current.cycle;
    const shell = readSylvainObservations(root, cycle);
    const modal = dialog && !dialog.matches("[data-sylvain-library]") ? readSylvainObservations(dialog, cycle) : emptyObservations;
    const inOverlay = dialog && dialog !== root && !dialog.contains(root) && !dialog.matches("[data-sylvain-library]");
    const fresh: SylvainObservations = {
      achieved: Array.from(new Set([...(inOverlay ? shell.achieved.filter(id => initialLessons.some(step => step.id === id)) : shell.achieved), ...modal.achieved])),
      relevant: inOverlay ? modal.relevant : Array.from(new Set([...shell.relevant, ...modal.relevant])),
      hints: inOverlay ? modal.hints : { ...shell.hints, ...modal.hints },
      recovery: modal.recovery ?? shell.recovery,
      firstStep: modal.firstStep ?? shell.firstStep,
      activeCycle: modal.activeCycle ?? shell.activeCycle,
      cycleEvidence: inOverlay ? modal.cycleEvidence : modal.cycleEvidence ?? shell.cycleEvidence,
      focalLot: inOverlay ? modal.focalLot : modal.focalLot ?? shell.focalLot,
    };
    const key = JSON.stringify(fresh);
    if (key !== observationsKey.current) {
      observationsKey.current = key;
      setObservations(fresh);
    }
    const next = active && !bookOpen && !replay ? apply({ type: "observe", observations: fresh }) : stateRef.current;
    const recommendation = getSylvainGuide(next, fresh);
    // Opening the quote supersedes the visit receipt, even when the user cancels or retries.
    const tip = (inOverlay ? dialog : root)?.querySelector<HTMLElement>("[data-loic-plan-tip]")?.dataset.loicPlanTip;
    setPlanTip(tip);
    if (tip) setFeedback("");
    const target = shown && active && recommendation.current && !recommendation.replay && !bookOpen
      ? findTarget(recommendation.current, dialog ?? root, next.cycle, fresh.firstStep) : null;
    mark(target);
    setTargetNode(target);
    const showInDialog = target || (recommendation.current?.id === "care" && dialog?.querySelector("[data-living-incidents]"))
      || (recommendation.current?.kind === "initial" && (
      dialog?.matches("[data-sowing-confirmation], [data-warehouse-zone-menu], [data-warehouse-culture-sheet]") ||
      dialog?.querySelector('[data-bed-shop], [data-warehouse-plan-shortfall-cents], [data-warehouse-plan-error]')
    ));
    setDialogHost(!bookOpen && dialog && (next.mode === "paused" || active && showInDialog) ? dialog.querySelector<HTMLElement>("[data-farm-guide-host]") : null);
  });

  useEffect(() => {
    onActiveChange(active, started, guide.initialComplete, shown);
  }, [active, started, guide.initialComplete, shown, onActiveChange]);

  const shouldReadHistory = history === "checking" && (state.mode === "invited" || active || bookOpen);
  useEffect(() => {
    if (!shouldReadHistory || !ownerId || practiceOnly) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
    // Read both registers before dismissing the invitation. A failure is not
    // evidence of an empty account; only merge facts from successful reads.
    const read = async (register: "runs" | "flowers") => {
      try {
        const response = await fetch(`/api/arena/placard/${register}`, { cache: "no-store", signal });
        if (!response.ok) return null;
        const data = await response.json();
        if (!data || data.error || !Array.isArray(register === "runs" ? data.activeRuns : data.flowers)) return null;
        return getLoicHistoricalAchievements(data);
      } catch {
        return null;
      }
    };
    void Promise.all([read("runs"), read("flowers")]).then(([runs, flowers]) => {
      if (controller.signal.aborted) return;
      apply({ type: "restore", achieved: [...(runs ?? []), ...(flowers ?? [])] });
      setHistory(runs && flowers ? "ready" : runs || flowers ? "partial" : "error");
    });
    return () => controller.abort();
  }, [shouldReadHistory, ownerId, practiceOnly, apply]);

  useEffect(() => {
    const open = () => setBookOpen(true);
    window.addEventListener(KQ_FARM_GUIDE_OPEN_EVENT, open);
    return () => {
      window.removeEventListener(KQ_FARM_GUIDE_OPEN_EVENT, open);
      cancelAnimationFrame(focusFrame.current);
    };
  }, []);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== null && event.key !== sylvainStorageKey(accountId)) return;
      const latest = readSylvainState(browserStorage, accountId);
      const next = mergeLoicProofs(latest,stateRef.current);
      // A stale tab can receive a different proof at the same time. Preserve
      // the union of validated steps, not past pause/selection preferences.
      if (next.completed.length > latest.completed.length) writeSylvainState(browserStorage, accountId, next);
      if (JSON.stringify(next) === JSON.stringify(stateRef.current)) return;
      stateRef.current = next;
      setState(next);
      setFeedback("");
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [accountId]);

  useEffect(() => {
    if (!active && state.mode !== "paused" && !bookOpen) return;
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        scan();
      });
    };
    const observer = new MutationObserver(records => {
      if (records.some(({ target, attributeName }) => {
        const element = target instanceof Element ? target : target.parentElement;
        if (element?.closest("[data-sylvain-guide], [data-sylvain-library], [data-sylvain-dialog-tip]")) return false;
        if (attributeName === "class") return element === marker.current && !element?.classList.contains(styles.target);
        return attributeName !== "data-sylvain-highlight" && attributeName !== "style";
      })) schedule();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("popstate", schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("popstate", schedule);
      cancelAnimationFrame(frame);
      mark(null);
    };
  }, [active, state.mode, bookOpen, current?.id, destination.view, destination.section, mark, replay]);

  const moveFocusToGuide = () => {
    cancelAnimationFrame(focusFrame.current);
    focusFrame.current = requestAnimationFrame(() => {
      const dialog = activeDialog();
      const dialogControl = dialog && Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector))
        .find(node => visible(node) && !node.matches(':disabled, [aria-disabled="true"]'));
      const control = anchor.current?.querySelector<HTMLElement>(`.${styles.actions} button`);
      const menu = Array.from(document.querySelectorAll<HTMLElement>(
        'button[data-placard-menu-trigger], [data-arena-learning-trigger]',
      )).find(visible);
      const destination = dialogControl ?? (control && visible(control) ? control : menu);
      destination?.focus({ preventScroll: true });
    });
  };

  const toggleMode = (action: GuideAction) => {
    apply(action);
    moveFocusToGuide();
  };

  const here = current?.destination.view === destination.view
    && (!current?.destination.section || current.destination.section === destination.section);

  const locate = () => {
    if (!current || replay) return;
    const root = activeDialog() ?? anchor.current?.closest("[data-placard-view]");
    const target = root && findTarget(current, root, state.cycle, observations.firstStep);
    if (target) {
      target.scrollIntoView({ block: "center", inline: "nearest" });
      if (target.matches(focusableSelector)) target.focus({ preventScroll: true });
      return;
    }
    if (!here || current.id === "returnBed" && state.cycle?.sold && state.cycle.zoneId) {
      const cycle = state.cycle;
      const view = current.id === "returnBed" ? "bed" : current.id === "drying" || current.id === "transfer" ? "drying"
        : current.id === "storage" ? "storage" : current.id === "trim" ? "trim" : current.id === "individualJury" ? "jury" : current.id === "sale" || current.id === "commerce" ? "sales" : current.id === "harvest" || current.id === "next" ? "game" : undefined;
      const href = cycle && view ? getKqLoicCycleHref(cycle, view) : undefined;
      onNavigate(href ? { ...current.destination, href } : current.destination);
    }
  };

  const step = !replay && !dialogHost ? firstWarehouseStep(current, observations.firstStep) : null;
  const inviteTitle = historyIssue ? "Retrouver tes gestes" : hub ? SYLVAIN_INVITATION.title
    : destination.view === "workshop" ? "Besoin d’aide dans l’Entrepôt ?" : "Besoin d’un guide ?";
  const inviteBody = historyIssue ? "Historique incomplet. Vérifie tes acquis dans le guide de Loïc."
    : hub ? SYLVAIN_INVITATION.body : "Choisis le parcours qui t’intéresse.";
  const reviewingPlan = active && !replay && current?.id === "install" && !!planTip;
  const title = invite ? inviteTitle : state.mode === "paused" ? "Guide en pause"
    : reviewingPlan ? "Devis de départ" : step?.label ?? current?.title ?? (guide.pastFirstCulture ? "Première culture déjà réalisée" : guide.initialComplete ? "Tes premiers gestes sont faits" : "À toi de jouer");
  const stage = current?.kind === "initial" ? initialLessons.indexOf(current) + 1 : 0;
  const precise = current && targetNode && !replay
    ? coachAction(targetNode.dataset.sylvainTarget, current.targets) : undefined;
  const firstAction = active && step && targetNode?.matches(step.target) ? step.coach : undefined;
  const instruction = reviewingPlan ? planTip : firstAction ?? (replay && current ? `Pour mémoire : ${current.body} Rien à refaire.` : current && (precise ?? step?.tip ?? hint ?? (cycleLesson.has(current.id) ? observations.hints.room : undefined) ?? current.instruction ?? current.body.split(/(?<=\.)\s/, 1)[0]));
  const hasTarget = !!targetNode;
  const canLocate = Boolean(current && !replay && (hasTarget || !here || current.id === "returnBed" && state.cycle?.sold && state.cycle.zoneId));
  const otherLot = state.cycle && observations.focalLot &&
    !!(observations.focalLot.flowerId || observations.focalLot.runId) && !sameKqLoicObject(state.cycle, observations.focalLot);
  const emptyRoom = (!current || cycleLesson.has(current.id)) && observations.hints.room;
  const status = storageUnavailable ? "Ce navigateur n’a pas pu enregistrer la progression." : guide.recovery || reviewingPlan ? "" : feedback;
  const dialogue = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if ((status || planTip) && dialogue.current) dialogue.current.scrollTop = 0;
  }, [status, current?.id, planTip]);
  const closeButton = <button type="button" className={styles.closeGuide} data-sylvain-control="close"
    aria-label="Fermer le guide" title="Fermer le guide" onClick={() => toggleMode({ type: "off" })}>
    <X size={20} aria-hidden="true" />
  </button>;

  const beginFarm = () => {
    apply({type:"start"});
    onNavigate(FIRST_MINUTE_DESTINATIONS.farm);
  };

  return <>
    <div ref={anchor} className={styles.anchor} data-farm-guide-anchor data-sylvain-guide
      data-guide-revision="parcours-5" data-mode={state.mode} data-lesson={current?.id} hidden={!shown}>
      {shown && quickStart ? <section className={`${styles.guide} ${styles.firstMinutes}`} data-kq-first-minutes data-invitation aria-labelledby={titleId}>
        <header className={styles.firstMinuteHeader}>
          <h2 id={titleId}>{en ? "Your first steps" : "Tes premiers gestes"}</h2>
          <button type="button" data-sylvain-control="book" aria-label={en ? "Loïc’s guide" : "Guide de Loïc"} onClick={() => setBookOpen(true)}><BookOpen size={18} aria-hidden="true" />Guide</button>
          <button type="button" data-sylvain-control="close" aria-label={en ? "Close guide" : "Fermer le guide"} onClick={() => toggleMode({type:"off"})}>{en ? "Later" : "Plus tard"}</button>
        </header>
        <div className={styles.firstMinutePaths} data-kq-palette="choices" role="group" aria-label={en ? "Choose how to start" : "Choisis ton premier geste"}>
          <button type="button" className={styles.primary} data-sylvain-control="start" data-first-minute="farm" onClick={beginFarm}>
            <KqPrintedArt kind="warehouse" variant="destination" className={styles.firstMinuteArt} /><span>{en ? "My farm" : "Mon bac"}</span>
          </button>
          <button type="button" data-first-minute="arena" onClick={() => onNavigate(FIRST_MINUTE_DESTINATIONS.arena)}>
            <KqPrintedArt kind="arena" variant="destination" className={styles.firstMinuteArt} /><span>{en ? "Arena trial" : "Essai Arène"}</span>
          </button>
          <button type="button" data-first-minute="cards" onClick={() => onNavigate(FIRST_MINUTE_DESTINATIONS.cards)}>
            <KqPrintedArt kind="buddies-pack" className={styles.firstMinuteArt} sizes="30px" /><span>{en ? "My packs" : "Mes packs"}</span>
          </button>
        </div>
      </section> : shown && <section className={styles.guide} aria-labelledby={titleId} data-invitation={invite || undefined} data-first-action={reviewingPlan ? "quote" : firstAction ? "bed" : undefined}>
        <div ref={dialogue} className={styles.dialogue}>
          {invite && <Image src={`/placard/tutorial/sylvain-${portrait(current)}-v1.webp`} alt="" width={76} height={76} unoptimized className={styles.portrait} />}
          <div className={styles.copy}>
            <p className={status ? styles.status : styles.srOnly} role="status">
              {!storageUnavailable && status && <Check size={14} aria-hidden="true" />}
              {status || (active && current ? `Étape proposée — ${step?.label ?? current.title}.` : "")}
            </p>
            {!invite && <span className={styles.speaker}>Loïc{replay ? " · Relecture" : stage ? ` · Étape ${stage} sur ${initialLessons.length}` : ""}</span>}
            <h2 id={titleId}>{title}</h2>
            {invite ? <p>{inviteBody}</p> : active && instruction && !dialogHost ? <p className={hint ? styles.hint : undefined} data-loic-instruction>{instruction}</p> : null}
            {active && !current ? <p>{emptyRoom || (guide.initialComplete || guide.pastFirstCulture ? "Reprends une culture ou choisis un autre parcours avec Loïc." : "Retrouve les gestes de ta ferme dans le guide de Loïc.")}</p> : null}
            {active && otherLot && <p>Un autre lot est ouvert. Le lot suivi ne change pas sans ton choix.</p>}
          </div>
        </div>
        <div className={`${styles.actions} ${layout.actionRow}`} data-first-minute-next={practiceWhileWaiting || undefined}>
          {invite ? <button type="button" className={styles.primary} data-sylvain-control="start" onClick={() => {
            if (historyIssue) return setBookOpen(true);
            if (!hub) return toggleMode({ type: "start" });
            apply({ type: "start" });
            onNavigate({ view: "workshop", section: "equipment" });
          }}><ArrowRight size={16} aria-hidden="true" />{historyIssue ? "Voir le guide" : hub ? SYLVAIN_INVITATION.destinationLabel : "Activer Loïc"}</button> : null}

          {state.mode === "paused" ? <button type="button" className={styles.primary} data-sylvain-control="resume" onClick={() => toggleMode({ type: "resume" })}>Reprendre</button> : null}
          {canLocate ? <button type="button" className={styles.primary} data-sylvain-control="locate" onClick={locate}><MapPin size={16} aria-hidden="true" />{hasTarget ? "Me montrer" : "Y aller"}</button> : null}
          {active && replay ? <button type="button" className={styles.primary} data-sylvain-control="follow" onClick={() => toggleMode({ type: "follow" })}>Suivre ma partie</button> : null}
          {practiceWhileWaiting && <button type="button" data-first-minute="arena" aria-label={en ? "Play the Arena trial while you wait" : "Essayer l’Arène pendant l’attente"} onClick={() => onNavigate(FIRST_MINUTE_DESTINATIONS.arena)}>{en ? "Arena" : "Arène"}</button>}
          <button type="button" data-sylvain-control="book" aria-label={invite ? "Les parcours" : "Guide de Loïc"} onClick={() => setBookOpen(true)}><BookOpen size={16} aria-hidden="true" /><span>{invite ? "Les parcours" : "Guide de Loïc"}</span></button>
          {active && otherLot && observations.focalLot ? <button type="button" data-loic-change-lot onClick={() => toggleMode({type:"follow-lot", evidence:observations.focalLot!})}>Suivre ce lot</button> : null}
          {active && emptyRoom ? <button type="button" onClick={() => onNavigate({ view:"game", href: state.cycle && getKqLoicCycleHref(state.cycle,"game") })}>Retour au suivi</button> : null}
          {active && <button type="button" data-sylvain-control="pause" aria-label="Mettre le guide en pause" onClick={() => toggleMode({ type: "pause" })}><Pause size={16} aria-hidden="true" /><span>Pause</span></button>}
          {closeButton}
        </div>
      </section>}
    </div>
    {shown && active && current && (cycleLesson.has(current.id) || (current.id === "livingBed" || current.id === "nutrition" || current.id === "accounts" || current.id === "plant") || current.kind === "initial" && current.id !== "next" ||
      targetNode?.matches('[data-sylvain-target~="care-signs"], [data-sylvain-target~="cutaway-examine"], [data-sylvain-target~="cutaway-care-menu"], [data-sylvain-target~="storage-details"], [data-arena-station], [data-kq-rank-trigger]'))
      && targetNode?.isConnected && !replay && !bookOpen &&
      <KqTutorialHand target={targetNode} />}
    {dialogHost?.isConnected && !bookOpen && (state.mode === "paused" || active && current) && createPortal(
      <div className={styles.dialogTip} data-sylvain-dialog-tip data-guide-mode={state.mode}>
        <span><strong>Loïc</strong> {state.mode === "paused" ? "Guide en pause." : instruction}</span>
        <div className={styles.dialogActions}>
          <button type="button" data-sylvain-control={state.mode === "paused" ? "resume" : "pause"}
            aria-label={state.mode === "paused" ? "Reprendre le guide" : "Mettre le guide en pause"}
            onClick={() => apply({ type: state.mode === "paused" ? "resume" : "pause" })}>
            <span>{state.mode === "paused" ? "Reprendre" : "Pause"}</span>
          </button>
          {closeButton}
        </div>
      </div>, dialogHost,
    )}
    <KqTutorialLibrary open={bookOpen} onClose={() => setBookOpen(false)} mode={state.mode} guide={guide}
      history={history} onRetry={() => setHistory("checking")} destination={destination} relevant={observations.relevant}
      onNavigate={onNavigate} ownerId={ownerId} practiceOnly={practiceOnly} cycle={state.cycle}
      onAction={action => {
        if (action.type !== "skip") toggleMode(action);
        else if (getSylvainGuide(stateRef.current, observations).current?.id === current?.id) toggleMode({ ...action, observations });
      }}
      onSelect={id => toggleMode({ type: "select", id, observations })} />
  </>;
}
