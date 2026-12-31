"use client";
import {kqZoneLiquidAdvice} from "@/lib/kq-bed-liquid-advice";

import { usesKqFarmObservation } from "@/lib/kq-farm-stage-assessment";
import { kqIncidentNear } from "@/lib/kanab-quest-incident-schedule";

import { ArrowRight, BookOpen, CalendarClock, Check, CircleAlert, Dices, Droplet, Hourglass, Leaf, MapPin, Minus, Wrench, Zap } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { BuddieCard } from "@/components/lottery/BuddieCard";
import Link from "@/components/navigation/NavigationLink";
import type { KqRemoteActiveRun } from "@/lib/kanab-quest-api";
import { getKqCarePresentation, getKqRoomCare } from "@/lib/kanab-quest-care-presentation";
import { getKqClientRunZoneId, type KqClientRunSelection } from "@/lib/kanab-quest-client-run-selection";
import { getKqStageDisplayName, KQ_BUDDIES, KQ_STAGES, type KqGameState } from "@/lib/kanab-quest-game";
import { getKqWarehouseDimensions, type KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import type { KqWarehouseCareSnapshot } from "@/lib/kanab-quest-warehouse-care";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import { KqBuddieVarietyPopover } from "./KqBuddieVarietyPopover";
import { formatKqCultureRealDelay, getKqCultureEventLabel, getKqCultureScene, getKqDiceWaiting, getKqNextConfirmedCultureEvent } from "./KqCultureTimeline";
import { KqPrintedArt } from "./KqPrintedArt";
import { KqEmblem } from "./KqEmblem";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { useWarehouseCareOrders } from "./useWarehouseCareOrders";
import styles from "./KqCultureOverview.module.css";

const noPayment = () => {};
const surface = new Intl.NumberFormat("fr-FR");
const wideCultureViewport = "(min-width: 780px)";
const subscribeToCultureWidth = (onChange: () => void) => {
  const match = window.matchMedia(wideCultureViewport);
  match.addEventListener("change", onChange);
  return () => match.removeEventListener("change", onChange);
};
const readCultureWidth = () => window.matchMedia(wideCultureViewport).matches;
const readServerCultureWidth = () => false;

export function getKqCultureOverviewCount(runs: readonly KqRemoteActiveRun[]) {
  return runs.reduce((count, run) => count + (run.state.campaign?.members.length ?? 1), 0);
}

function getNextAction(state: KqGameState, serverNowMs?: number) {
  const { cultureCycle: cycle, phase, stageIndex } = state;
  const observe = usesKqFarmObservation(state);
  const scene = getKqCultureScene(state, serverNowMs ?? Number.NaN, false);
  if (state.cultureDead) return { title: "Culture arrêtée", button: "Consulter le bilan", icon: CircleAlert, kind: "blocked" };
  if (phase === "complete") return { title: "Culture terminée", button: "Consulter le bilan", icon: Check, kind: "quiet" };
  if (phase === "rolled") return { title: observe ? "Bilan à enregistrer" : "Lancer à valider", button: observe ? "Ouvrir pour enregistrer" : "Ouvrir le lancer", icon: observe ? Check : Dices, kind: "ready" };
  if (scene.harvestReady) return { title: "Récolte à préparer", button: "Ouvrir la récolte", icon: Leaf, kind: "ready" };
  if (phase === "resolved") return observe ? { title: cycle?.events[stageIndex]?.status === "expired" ? "Étape manquée" : cycle?.events[stageIndex]?.status === "resolved" ? "Bilan enregistré" : "Étape terminée", button: "Consulter le bilan", icon: Check, kind: "quiet" } : { title: "Résultat disponible", button: "Consulter le résultat", icon: Check, kind: "ready" };
  if (stageIndex >= 5 && phase === "prepare" && cycle?.dryingReadyAt && !Number.isFinite(serverNowMs))
    return { title: "Séchage à vérifier", button: "Vérifier le séchage", icon: Hourglass, kind: "quiet" };
  if (scene.drying && serverNowMs !== undefined) return {
    title: "Séchage en cours", button: "Suivre le séchage", icon: Hourglass, kind: "quiet",
    detail: `Fin prévue dans ${formatKqCultureRealDelay(scene.dryingReadyTime - serverNowMs)} (temps réel)`,
  };
  if (scene.decisionAvailable || (!cycle && phase === "prepare") || (stageIndex >= 5 && phase === "prepare"))
    return { title: observe ? "Étape à vérifier" : "Dé disponible", button: observe ? "Ouvrir l’étape" : "Accéder au lancer", icon: observe ? CalendarClock : Dices, kind: "ready",
      detail: scene.decisionAvailable && cycle ? getKqCultureEventLabel(cycle.events[stageIndex].kind) : undefined };
  if (!cycle || stageIndex >= 5) return { title: "Étape à poursuivre", icon: ArrowRight, kind: "quiet" };
  const next = getKqNextConfirmedCultureEvent(cycle);
  if (!next) return { title: "Cycle à consulter", icon: CalendarClock, kind: "quiet" };
  if (next.status === "available") return { title: "Cycle à consulter", icon: CalendarClock, kind: "quiet" };
  const waiting = getKqDiceWaiting(cycle, serverNowMs);
  return {
    title: observe ? "Prochaine étape" : waiting?.checking ? "Ouverture des dés à confirmer" : "Dés pas encore disponibles",
    detail: waiting?.checking ? "L’heure prévue est passée. Attends la confirmation du jeu."
      : waiting?.delay ? `${observe ? "Prochaine étape" : "Prochain lancer"} dans ${waiting.delay} (temps réel)`
      : waiting ? `Prévu ${waiting.date} (heure de Paris)` : getKqCultureEventLabel(next.kind),
    icon: CalendarClock, kind: "quiet",
  };
}

type CareNotice = {
  id: string;
  text: string;
  icon: typeof Droplet;
  kind: "need" | "alert" | "ongoing" | "blocked";
  detail?: string;
  actionable?: boolean;
};

function getCareNotices(state: KqGameState, runId: string, zoneId: string | undefined, snapshot?: KqWarehouseCareSnapshot | null) {
  const notices: CareNotice[] = [];
  if (state.cultureDead || state.phase === "complete" || state.stageIndex >= 5) return { notices, pilot: false };
  const matches = (item: { runId: string; zoneId: string }) => item.runId === runId && (!zoneId || item.zoneId === zoneId);
  const need = snapshot?.needs.find(matches);
  const missions = snapshot?.missions.filter(matches) ?? [];
  // The snapshot puts active missions first and returns completed missions newest first.
  const water = missions.find(mission => mission.kind === "water");
  const nutrition = missions.find(mission => mission.kind === "nutrition");
  const interventions = [[water, "Arrosage"], [nutrition, "Apport nutritif"]] as const;
  const program = snapshot?.programs.find(item => item.zoneId === zoneId && item.status === "blocked");
  const cycle = snapshot?.network?.cycles.find(item => item.zoneId === zoneId && (item.status === "running" || item.status === "queued"));
  const pendingStatuses = ["queued", "travel", "working"];
  const waterMissionActive = pendingStatuses.includes(water?.status ?? "");
  const waterHandled = Boolean(need?.pending || cycle || waterMissionActive);
  const nutritionHandled = pendingStatuses.includes(nutrition?.status ?? "")
    || (cycle && snapshot?.network?.stations.some(station => station.stationId === cycle.stationId && station.recipe === "nutrition"));
  const snapshotTime = Date.parse(snapshot?.serverNow ?? "");
  const missionDelay = (date: string | null | undefined, verb: string) => {
    const remaining = Date.parse(date ?? "") - snapshotTime;
    return remaining > 0 ? `${verb} dans ${formatKqCultureRealDelay(remaining)} (temps réel)` : undefined;
  };
  const roomCare = state.care && getKqRoomCare(state.stageIndex, state.care, zoneId);
  if (state.incidentView?.observations.some(o => o.stage !== "controlled") || (roomCare?.investigation && roomCare.observations?.length)) {
    notices.push({ id: "health", text: "Des signes à examiner", icon: CircleAlert, kind: "alert", actionable: true });
  } else if (roomCare?.attention && roomCare.attention !== "À surveiller") {
    notices.push({ id: "health", text: roomCare.attention, icon: CircleAlert, kind: "alert" });
  }
  if (program) {
    notices.push({ id: "program", text: "Programme d’irrigation suspendu", detail: program.reason ?? undefined, icon: CircleAlert, kind: "blocked" });
  }
  for (const [mission, label] of interventions) {
    if (mission?.status === "blocked") {
      notices.push({ id: mission.id, text: `${label} bloqué`, detail: mission.reason ?? undefined, icon: CircleAlert, kind: "blocked" });
    }
  }
  if (need?.status === "care") notices.push({ id: "water", text: waterHandled ? "Besoin en eau" : "Arrosage conseillé", icon: Droplet, kind: "need", actionable: !waterHandled });
  if (need?.status === "excess") notices.push({ id: "water", text: "Drainage à vérifier", icon: Droplet, kind: "need", actionable: !waterHandled });
  const liquid=kqZoneLiquidAdvice(state.cultureCycle,need,snapshot?.network?.zones.find(z=>z.zoneId===zoneId)?.lastNutritionAt);
  if (liquid.awaitingNutrition && !nutritionHandled) {
    notices.push({ id: "nutrition-reading", text: "Nutrition · bilan à venir", icon: Leaf, kind: "ongoing" });
  } else if (liquid.observedLabel && !liquid.awaitingNutrition) {
    notices.push({
      id: "nutrition", text: liquid.observedLabel, icon: Leaf, kind: "need",
      actionable: liquid.actionable && !nutritionHandled,
      detail: nutritionHandled ? undefined
        : liquid.label === "Eau et air d’abord" ? liquid.label
        : !liquid.actionable && waterHandled ? "Après le relevé d’arrosage" : undefined,
    });
  }
  if (state.powerOutage) notices.push({ id: "power", text: "Coupure de courant", icon: Zap, kind: "alert" });
  if (roomCare?.attention === "À surveiller" && !roomCare.investigation) notices.push({ id: "health", text: "Santé à surveiller", icon: CircleAlert, kind: "alert" });
  for (const [mission, label] of interventions) {
    if (mission?.status === "working" || mission?.status === "travel") {
      notices.push({ id: mission.id, text: mission.status === "working" ? `${label} en cours` : `${label} · en déplacement`,
        detail: missionDelay(mission.endsAt, "Fin prévue"), icon: Wrench, kind: "ongoing" });
    }
    if (mission?.status === "queued") {
      notices.push({ id: mission.id, text: `${label} programmé`, detail: missionDelay(mission.startsAt, "Début prévu"), icon: CalendarClock, kind: "ongoing" });
    }
  }
  if (cycle) {
    const running = cycle.status === "running";
    notices.push({ id: cycle.id, text: running ? "Irrigation en cours" : "Irrigation programmée",
      detail: running ? missionDelay(cycle.endsAt, "Fin prévue") : missionDelay(cycle.startsAt, "Début prévu"),
      icon: running ? Wrench : CalendarClock, kind: "ongoing" });
  } else if (need?.pending && !waterMissionActive) {
    const running = need.pending === "working" || need.pending === "travel";
    notices.push({ id: "schedule", text: running ? "Intervention en cours" : "Intervention programmée",
      icon: running ? Wrench : CalendarClock, kind: "ongoing" });
  }
  const pilot = Boolean(zoneId && (notices.some(notice => notice.kind !== "alert")));
  if (roomCare?.effects.length) notices.push({ id: "treatment", text: "Soin en cours", icon: Wrench, kind: "ongoing" });
  return { notices, pilot };
}

const phaseStatus = {
  resolved: { label: "Résolu", icon: Check },
  expired: { label: "Expiré", icon: Minus },
  available: { label: "Dé disponible", icon: Dices },
  upcoming: { label: "À venir", icon: CalendarClock },
  current: { label: "En cours", icon: Leaf },
};

function CulturePhases({ state }: { state: KqGameState }) {
  const cycle = state.cultureCycle;
  const next = getKqNextConfirmedCultureEvent(cycle);
  const phases = cycle ? cycle.events.map(event => ({
    label: getKqCultureEventLabel(event.kind),
    current: state.stageIndex < 5 && cycle.stage === event.kind,
    next: event.status === "upcoming" && next?.id === event.id,
    status: event.status,
  })) : KQ_STAGES.map((stage, index) => ({
    label: getKqStageDisplayName(stage),
    current: state.stageIndex === index,
    next: index === state.stageIndex + 1,
    status: state.history.some(entry => entry.stage === stage) ? "resolved" as const
      : index === state.stageIndex ? state.phase === "prepare" ? "available" as const : "current" as const : "upcoming" as const,
  }));
  const upcoming = phases.find(phase => phase.next);
  return <div className={styles.progress} data-culture-progress>
    <ol className={styles.beats} aria-label="Phases de la culture">
      {phases.map(({ label, current, next, status }) => {
        const { icon: Icon, label: statusLabel } = phaseStatus[status];
        return <li key={label} data-state={status} data-next={next || undefined} aria-current={current ? "step" : undefined}
          title={label} aria-label={`${label} : ${next ? "prochaine étape" : statusLabel}`}>
          <Icon size={14} aria-hidden="true" />
        </li>;
      })}
    </ol>
    {upcoming && <small><strong>Ensuite :</strong> {upcoming.label}</small>}
  </div>;
}

type Props = {
  runs: readonly KqRemoteActiveRun[];
  warehouse?: KqWarehouseState | null;
  artwork: Record<string, { imageUrl: string }>;
  serverNowMs?: number;
  onOpen?: (selection: KqClientRunSelection) => void;
  onOpenPilotage?: (selection: KqClientRunSelection) => void;
  focusedRunId?: string;
  focusedZoneId?: string;
  focusedAction?: "culture" | "pilotage";
};

export function KqCultureOverview({ runs, warehouse, artwork, serverNowMs, onOpen, onOpenPilotage, focusedRunId, focusedZoneId, focusedAction }: Props) {
  const api = useKqTutorialApi();
  const overviewId = useId();
  const [inspected, setInspected] = useState<{ runId: string; anchor: HTMLElement; trigger: HTMLButtonElement } | null>(null);
  const [retryingCare, setRetryingCare] = useState(false);
  const [planChoice, setPlanChoice] = useState<boolean | null>(null);
  const wide = useSyncExternalStore(subscribeToCultureWidth, readCultureWidth, readServerCultureWidth);
  const scope = runs.map(run => run.runId).join("/");
  const orders = useWarehouseCareOrders(scope, runs.length > 0 && !api.isTutorial, noPayment);
  const restored = useRef<string | null>(null);
  const focusKey = focusedRunId ?? focusedZoneId;
  const actions = useRef(new Map<string, HTMLElement>());
  const pilotActions = useRef(new Map<string, HTMLButtonElement>());
  const cards = runs.flatMap(run => run.state.campaign
    ? run.state.campaign.members.map(member => ({ run, runId: member.runId, zoneId: member.zoneId, buddieCode: member.buddieCode, snapshot: member.warehouse }))
    : [{ run, runId: run.runId, zoneId: getKqClientRunZoneId(run), buddieCode: run.buddieCode, snapshot: run.state.warehouse }]);
  const focusCard = cards.find(card => focusedZoneId && card.zoneId === focusedZoneId && (!focusedRunId || focusedRunId === card.runId || focusedRunId === card.run.runId))
    ?? cards.find(card => focusedRunId && card.runId === focusedRunId);
  const targetId = focusCard?.runId;
  const pendingPilotFocus = focusedAction === "pilotage" && !api.isTutorial && !orders.state && !orders.error;
  useEffect(() => {
    if (!focusKey || !targetId || pendingPilotFocus || restored.current === targetId) return;
    const action = (focusedAction === "pilotage" ? pilotActions.current.get(targetId) : undefined)
      ?? actions.current.get(targetId);
    if (!action) return;
    const frame = requestAnimationFrame(() => {
      if (!action.isConnected) return;
      restored.current = targetId;
      action.scrollIntoView({ block: "nearest", behavior: "instant" });
      action.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusKey, focusedAction, pendingPilotFocus, targetId]);

  const usableCare = orders.error ? null : orders.state;
  const rows = cards.map(card => ({
    ...card,
    action: getNextAction(card.run.state, serverNowMs),
    ...getCareNotices(card.run.state, card.runId, card.zoneId, usableCare),
  }));
  const urgent = rows.filter(row => row.notices.some(notice => notice.actionable || notice.kind === "blocked") || row.action.kind === "ready");
  const evolving = (row: typeof rows[number]) => row.notices.some(notice => notice.id === "health" && notice.actionable)
    && !!row.run.state.incidentView?.observations.some(observation =>
      observation.stage !== "controlled" && observation.trend === "worsening" && !observation.awaitingEffect);
  const worsening = urgent.find(evolving);
  const priority = worsening ?? urgent.find(row => row.notices.some(notice => notice.id === "water" && notice.actionable)) ?? urgent[0];
  const selectionOf = ({ run, runId, zoneId }: typeof rows[number]) => ({ runId, zoneId, ...(run.state.campaign ? { campaign: true } : {}) });
  const hrefOf = ({ runId, zoneId }: typeof rows[number]) => `/arene/placard?view=game&run=${encodeURIComponent(runId)}${zoneId ? `&zone=${encodeURIComponent(zoneId)}` : ""}`;
  const plan = warehouse ?? rows.find(row => row.snapshot)?.snapshot?.sourceState;
  const hasPlottedZone = Boolean(plan && rows.some(row => plan.zones.some(zone => zone.id === row.zoneId)));
  const showPlan = hasPlottedZone && (planChoice ?? wide);
  const dimensions = getKqWarehouseDimensions(plan);
  const positionOf = (zoneId?: string) => plan?.zones.find(zone => zone.id === zoneId);
  const nearbyWarning = (row: Pick<typeof rows[number], "run" | "runId" | "zoneId">) => {
    const target = positionOf(row.zoneId);
    return !!target && row.run.state.incidentVersion === 1 && rows.some(other => {
      const source = positionOf(other.zoneId);
      return other.runId !== row.runId && source && kqIncidentNear(source, target)
        && other.run.state.incidentView?.observations.some(o => o.stage !== "controlled" && o.isolationUntil === undefined);
    });
  };
  const recent = rows.filter(row => (row.run.state.incidentView?.catchup?.newObservations ?? 0) > 0);
  const nameOf = (row: typeof rows[number]) => KQ_BUDDIES.find(item => item.code === row.buddieCode)?.name ?? row.run.state.varietyName;
  const zoneNameOf = (row: typeof rows[number]) => (plan && row.zoneId && getKqZoneIdentity(plan, row.zoneId)?.label) || positionOf(row.zoneId)?.name || "Zone de culture";
  return <>
    <div className={styles.overviewHeader}>
      <div><h2>Mes cultures</h2><p>{rows.length} {rows.length === 1 ? "zone suivie" : "zones suivies"}</p></div>
      {hasPlottedZone && <button className={styles.control} type="button" aria-expanded={showPlan}
        aria-controls={`${overviewId}-plan`} onClick={() => setPlanChoice(!showPlan)}><MapPin size={16} aria-hidden="true" /> Plan</button>}
    </div>
    {!!recent.length && <p className={styles.priority} data-culture-catchup role="status">
      Pendant ton absence : nouveaux signes dans {recent.length} {recent.length === 1 ? "zone" : "zones"}.
    </p>}
    {priority && <div className={styles.priority} data-culture-priority={priority.zoneId}>
      <div><strong>{nameOf(priority)} · {zoneNameOf(priority)}</strong>
        <small>{worsening ? "Des signes s’aggravent" : priority.notices.find(notice => notice.actionable || notice.kind === "blocked")?.text ?? priority.action.title}</small>
        {urgent.length > 1 && <small>{urgent.length} zones à voir</small>}</div>
      {onOpen ? <button className={styles.control} type="button" onClick={() => onOpen({ ...selectionOf(priority), ...(worsening ? { focusCare: true } : {}) })}>{worsening ? "Examiner les signes" : "Ouvrir la zone"}</button>
        : <Link className={styles.control} href={hrefOf(priority) + (worsening ? "&focus=care" : "")}>{worsening ? "Examiner les signes" : "Ouvrir la zone"}</Link>}
    </div>}
    {orders.error && <div className={styles.careError} data-culture-care-error>
      <p role="status"><CircleAlert size={16} aria-hidden="true" />{orders.error}</p>
      <button className={styles.control} type="button" disabled={retryingCare} onClick={async () => {
        setRetryingCare(true);
        try { await orders.request(); } finally { setRetryingCare(false); }
      }}>{retryingCare ? "Vérification en cours…" : "Actualiser le suivi"}</button>
    </div>}
    <div className={styles.overviewLayout} data-plan-open={showPlan || undefined}>
      {plan && <section id={`${overviewId}-plan`} className={styles.zonePlan} hidden={!showPlan} aria-label="Plan des zones">
        <p>Choisis une zone sur le plan</p>
        <div className={styles.zoneMap} style={{ "--plan-columns": dimensions.columns, "--plan-rows": dimensions.rows } as CSSProperties}>
          {rows.map(row => {
            const zone = positionOf(row.zoneId);
            if (!zone) return null;
            const adjacent = nearbyWarning(row);
            const observed = row.run.state.incidentView?.observations.some(o => o.stage !== "controlled");
            const attrs = { style: { gridColumn: `${zone.x + 1} / span ${zone.width}`, gridRow: `${zone.y + 1} / span ${zone.height}` },
              "aria-label": `Ouvrir ${zoneNameOf(row)} · ${nameOf(row)}${observed ? " · signes à examiner" : adjacent ? " · signes signalés à proximité" : ""}`, "data-culture-plan-zone": row.zoneId,
              "data-priority": urgent.includes(row) || undefined, className: styles.zoneMapMarker };
            const mark = getKqZoneIdentity(plan, zone.id)?.label.match(/\d+/)?.[0] ?? "•";
            return onOpen ? <button type="button" {...attrs} onClick={() => onOpen(selectionOf(row))} key={row.runId}>{mark}{observed ? " !" : adjacent ? " ·" : ""}</button>
              : <Link href={hrefOf(row)} {...attrs} key={row.runId}>{mark}{observed ? " !" : adjacent ? " ·" : ""}</Link>;
          })}
        </div>
        {rows.some(row => row.run.state.incidentView?.observations.some(o => o.stage !== "controlled")) ? <small>! Signes à examiner · Point : signes signalés à proximité, sans diagnostic.</small> : null}
        <small>La liste reste disponible pour ouvrir une zone au clavier ou sur petit écran.</small>
      </section>}
    <ul className={styles.grid} aria-label="Cultures en cours">
      {rows.map(({ run, runId, zoneId, buddieCode, snapshot, action, notices, pilot }) => {
        const buddie = KQ_BUDDIES.find(item => item.code === buddieCode);
        const zone = zoneId && (warehouse?.zones.find(item => item.id === zoneId) ?? snapshot?.sourceState.zones.find(item => item.id === zoneId));
        const zoneIdentity = zoneId && ((warehouse && getKqZoneIdentity(warehouse, zoneId))
          ?? (snapshot && getKqZoneIdentity(snapshot.sourceState, zoneId)));
        const name = buddie?.name ?? run.state.varietyName;
        const zoneLabel = zoneIdentity ? zoneIdentity.label : zone ? zone.name : zoneId ? `Zone ${zoneId}` : "Installation entière";
        const stage = run.state.cultureDead || run.state.phase === "complete"
          ? getKqCarePresentation(run.state).stageLabel
          : run.state.stageIndex >= 5 || !run.state.cultureCycle
            ? getKqStageDisplayName(KQ_STAGES[run.state.stageIndex])
            : getKqCultureEventLabel(run.state.cultureCycle.stage);
        const selection = { runId, zoneId, ...(run.state.campaign ? { campaign: true } : {}) };
        const href = `/arene/placard?view=game&run=${encodeURIComponent(runId)}${zoneId ? `&zone=${encodeURIComponent(zoneId)}` : ""}`;
        const varietyId = `${overviewId}-variety-${runId}`;
        const inspectedCard = inspected?.runId === runId ? inspected : null;
        const setAction = (node: HTMLElement | null) => {
          if (node) actions.current.set(runId, node);
          else actions.current.delete(runId);
        };
        // A need already covered by an intervention must not retake priority.
        const careFirst = Boolean(pilot && notices.some(notice => notice.actionable || notice.kind === "blocked"));
        const cultureText = careFirst ? "Ouvrir la zone" : action.button ?? "Suivre la culture";
        const label = `${cultureText} · ${name} · ${zoneLabel}`;
        const attention = notices.filter(notice => notice.kind !== "ongoing" &&
          !(notice.id === "water" && !notice.actionable && notice.text !== "Drainage à vérifier"));
        const ongoing = notices.filter(notice => notice.kind === "ongoing");
        const nearby = nearbyWarning({ run, runId, zoneId });
        const unavailable = !usableCare && !api.isTutorial;
        const waterGood = usableCare?.needs.some(need => need.runId === runId && need.zoneId === zoneId && need.status === "good");
        const statusList = (label: string, items: CareNotice[]) => <ul className={styles.status} aria-label={label}>
          {items.map(notice => <li key={notice.id} className={styles.care} data-culture-care={notice.kind} data-culture-notice={notice.id}>
            <notice.icon size={16} aria-hidden="true" /><span><strong>{notice.text}</strong>{notice.detail && <small>{notice.detail}</small>}</span>
          </li>)}
        </ul>;
        const tile = <>
          <span className={styles.portrait} aria-hidden="true">
            {buddie ? <BuddieCard {...buddie} imageUrl={artwork[buddie.code]?.imageUrl} sizes="(max-width: 650px) 52px, 72px" />
              : <KqEmblem kind="livingBed" />}
          </span>
          <span className={styles.identity}>
            <span className={styles.zone}><MapPin size={14} aria-hidden="true" /><span>{zoneLabel}{zone ? ` · ${surface.format(zone.width * zone.height)} m²` : ""}</span></span>
            <strong className={styles.tileTitle}>{name}</strong>
            <span className={styles.stage}>{stage}</span>
          </span>
          <ArrowRight className={styles.tileArrow} size={19} aria-hidden="true" />
        </>;
        const cultureAction = onOpen ? <button className={styles.tile} ref={setAction} type="button" aria-label={label}
          data-culture-open data-culture-primary onClick={() => onOpen(selection)}>{tile}</button>
          : <Link className={styles.tile} ref={setAction} href={href} aria-label={label} data-culture-open data-culture-primary>{tile}</Link>;
        const pilotAction = pilot && onOpenPilotage ? <button className={`${styles.control} ${styles.pilot}`}
          type="button" data-culture-pilot
          ref={node => {
            if (node) pilotActions.current.set(runId, node);
            else pilotActions.current.delete(runId);
          }}
          aria-label={`Nutrition et réglages de ${name} · ${zoneLabel}`} onClick={() => onOpenPilotage(selection)}>
          <KqPrintedArt kind="help-care" className={styles.pilotArt} sizes="24px" /> Nutrition et réglages
        </button> : null;
        return <li key={runId}>
          <article className={styles.card} data-culture-overview-run={runId} data-zone={zoneId} data-rendezvous={action.kind}>
            {cultureAction}
            <div className={styles.dashboard} data-culture-dashboard>
              {attention.length > 0 && <section>
                <h3>À surveiller</h3>
                {statusList(`Points à surveiller · ${zoneLabel}`, attention)}
              </section>}
              {ongoing.length > 0 && <section>
                <h3>Interventions</h3>
                {statusList(`Interventions · ${zoneLabel}`, ongoing)}
              </section>}
              {nearby && <p className={styles.care}><CircleAlert size={16} aria-hidden="true" /><span>Signes signalés dans une zone voisine</span></p>}
              {unavailable && !run.state.cultureDead && run.state.phase !== "complete" && run.state.stageIndex < 5
                ? <p className={styles.summaryState}>Soins à vérifier</p>
                : !attention.length && !ongoing.length && !nearby && waterGood
                  ? <p className={styles.summaryState}><Check size={15} aria-hidden="true" /> Rien à faire côté arrosage</p> : null}
              {(() => {
                const event = <>
                  <span className={styles.eventIcon}><action.icon size={16} aria-hidden="true" /></span>
                  <span><strong>{action.title}</strong>{action.detail && <small>{action.detail}</small>}</span>
                  {action.kind === "ready" && <ArrowRight className={styles.eventArrow} size={16} aria-hidden="true" />}
                </>;
                const attrs = { className: styles.event, "data-culture-rendezvous": true, "data-kind": action.kind };
                if (action.kind !== "ready") return <div {...attrs}>{event}</div>;
                return onOpen ? <button {...attrs} type="button" aria-label={`${action.button} · ${name} · ${zoneLabel}`}
                  onClick={() => onOpen(selection)}>{event}</button>
                  : <Link {...attrs} href={href} aria-label={`${action.button} · ${name} · ${zoneLabel}`}>{event}</Link>;
              })()}
              <CulturePhases state={run.state} />
            </div>
            <div className={styles.cardControls}>
              {pilotAction}
              {buddie && <button type="button" className={`${styles.control} ${styles.variety}`} data-culture-variety
                aria-haspopup="dialog" aria-expanded={!!inspectedCard} aria-controls={inspectedCard ? varietyId : undefined}
                aria-label={`Voir la fiche de ${name} · ${zoneLabel}`} onClick={({ currentTarget }) => {
                  const anchor = currentTarget.closest("article");
                  if (anchor) setInspected(inspectedCard ? null : { runId, anchor, trigger: currentTarget });
                }}>
                <BookOpen size={15} aria-hidden="true" /> Fiche variété
              </button>}
            </div>
            {buddie && inspectedCard && <KqBuddieVarietyPopover id={varietyId} buddie={buddie}
              imageUrl={artwork[buddie.code]?.imageUrl} anchor={inspectedCard.anchor} trigger={inspectedCard.trigger}
              onClose={() => setInspected(null)} />}
          </article>
        </li>;
      })}
    </ul>
    </div>
  </>;
}
