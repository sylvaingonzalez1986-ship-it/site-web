"use client";

import Image from "next/image";
import { createPortal } from "react-dom";
import { ArrowRight } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { parseKqVillageCultureActivity, type KqVillageCultureActivity } from "@/lib/kanab-quest-village-activity";
import { getKqPlacardResume } from "@/lib/kanab-quest-hub";
import type { KqPlacardResumeAttention } from "@/lib/kanab-quest-hub";
import type { KqPlayerWorkAvailability } from "@/lib/kanab-quest-player-work";
import { getKqHubFinanceAttention } from "@/lib/kanab-quest-hub-finance";
import { getKqHubSalesAttention } from "@/lib/kanab-quest-hub-sales";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { startArenaVisiblePolling } from "@/lib/arena-visible-polling";
import { getKqStorageRefreshDelay, KQ_STORAGE_REFRESH_MS } from "@/lib/kanab-quest-storage-refresh";
import { useKqTentSelection } from "./KqTentSelector";
import { KqVisitChanges } from "./KqVisitChanges";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import type { PlacardMapOpen } from "./KqPlacardMap";
import styles from "./KqPlacardLobby.module.css";
import { dailyTourActions, dailyTourDate, dailyCultureCopy, markDailyTourSeen, mergeDailyTourSeen, parseDailyCulture, parseDailyTourSeen, parseDailyResultReceipts, parseDailyReminderPreference, shouldOpenDailyTour, type DailyCulture, type DailyTourAction, type DailyTourSeen } from "@/lib/kq-daily-tour";
import type { ArenaDaily, ArenaClosedResult } from "@/lib/kq-arena-daily";
import { useKqLanguage } from "./KqLanguage";
import type { KqMissionTrack } from "@/lib/kanab-quest-missions";
import { KqGestureArt } from "./KqGestureArt";
import { resumeGesture } from "./kq-next-gesture";
import { KqDailyTour } from "./KqDailyTour";
import { KqPersonalObjectives } from "./KqPersonalObjectives";
import { useKqPinnedMissionCode } from "./KqPinnedMission";
import { KqWorldLifePanel } from "./KqWorldLifePanel";
import { checkKqWorldRead, readKqWorldLife, kqWorldLifeOmitKeys, type KqWorldReadVersion, type KqWorldLifeSource, type KqWorldLifeSnapshot } from "@/lib/kq-world-life";
import { KQ_OBJECTIVE_OWNER_HEADER } from "@/lib/kq-objective-owner";

const EMPTY_DAILY_CULTURES: DailyCulture[] = [];
const dailyTourSeenInMemory = new Map<string, DailyTourSeen>();
const dailyReminderInMemory = new Map<string, boolean>();
const dailyReminderWriteFailed = new Set<string>();
const dailyResultReceiptsInMemory = new Map<string, string[]>();

type LobbySnapshot = {
  activeRun: boolean;
  readyLotCount: number;
  availableFlowerCount: number;
  curingFlowerCount?: number;
  trimFlowerCount?: number;
  productionUnits?: number;
  ownedCodes: string[];
  cashCents: number;
};

export function KqPlacardLobby({ onOpen, workAvailability, children, teamPanel, visitOwnerId, objectiveHost, onFollowObjective, dailyOwnerId, dailyArena, dailyClosure, dailyResultsStatus, onRetryResults, onPlayArena, gameGeneration, dailyAutoHost, onOpenTour, onAutoOpenTour, onCloseTour, onDailyAction, onPersonalMission, onPersonalArena, onWorldLife }: {
  visitOwnerId?: string;
  onOpen: PlacardMapOpen;
  workAvailability?: KqPlayerWorkAvailability;
  children?: ReactNode;
  teamPanel?: ReactNode;
  objectiveHost?: HTMLDivElement | null;
  onFollowObjective?: () => void;
  dailyOwnerId?: string;
  dailyArena?: ArenaDaily;
  dailyClosure?: ArenaClosedResult | null;
  dailyResultsStatus?: "loading"|"confirmed"|"unavailable";
  onRetryResults?:()=>void;
  onPlayArena?:()=>void;
  gameGeneration?: string;
  dailyAutoHost?: HTMLDivElement | null;
  onOpenTour?: () => void;
  onAutoOpenTour?: () => boolean;
  onCloseTour?: () => void;
  onDailyAction?: (action: DailyTourAction) => void;
  onPersonalMission?: (track?: KqMissionTrack) => void;
  onPersonalArena?: (complete: boolean) => void;
  onWorldLife?: (snapshot: KqWorldLifeSnapshot | null) => void;
}) {
  const api = useKqTutorialApi();
  const {lang}=useKqLanguage();
  const en=lang==="en";
  const tentNumber = useKqTentSelection();
  const pinnedMission = useKqPinnedMissionCode();
  const worldScope = dailyOwnerId && !api.isTutorial ? JSON.stringify([dailyOwnerId, gameGeneration ?? "initial"]) : null;
  const [worldReads, setWorldReads] = useState<{scope: string | null; sequence: number; storage?: KqWorldLifeSource["storage"]; commerce?: KqWorldLifeSource["commerce"]; missions?: KqWorldLifeSource["missions"]; missionOmit?: string[]}>({scope:null, sequence:0});
  const lastVersion = useRef<KqWorldReadVersion | null>(null);
  const acceptWorldRead = useCallback((patch: Partial<Pick<typeof worldReads, "storage"|"commerce"|"missions"|"missionOmit">>, headers?: Headers) => {
    if (!worldScope || !dailyOwnerId) return;
    // Validate before merging, so a later mission update cannot revive stale rows.
    // The polling catch clears only the rejected feed, keeping its version here.
    if (patch.storage || patch.commerce) {
      const version = checkKqWorldRead(lastVersion.current, worldScope, dailyOwnerId,
        headers?.get(KQ_OBJECTIVE_OWNER_HEADER) ?? null,
        patch.storage ? { serverNow: patch.storage.serverNow } : { revision: patch.commerce?.revision });
      if (!version) throw new Error("Lecture du quartier périmée ou non confirmée");
      lastVersion.current = version;
    }
    setWorldReads(old => ({ ...(old.scope === worldScope ? old : {}), ...patch, scope:worldScope, sequence:old.sequence+1 }));
  }, [worldScope, dailyOwnerId]);
  const acceptMissionRead = useCallback((missions: KqWorldLifeSource["missions"], missionOmit: string[]) => acceptWorldRead({missions, missionOmit}), [acceptWorldRead]);
  const ownerHeaders = useMemo(() => dailyOwnerId ? {[KQ_OBJECTIVE_OWNER_HEADER]: dailyOwnerId} : undefined, [dailyOwnerId]);
  const worldSnapshot = useMemo(() => worldScope && worldReads.scope === worldScope && !api.isTutorial ? readKqWorldLife({
    scope: worldScope, sequence: worldReads.sequence, storage: worldReads.storage, commerce: worldReads.commerce, missions: worldReads.missions,
  }) : null, [worldScope, worldReads, api.isTutorial]);
  useEffect(() => { onWorldLife?.(worldSnapshot); }, [onWorldLife, worldSnapshot]);
  useEffect(() => () => { onWorldLife?.(null); }, [onWorldLife]);
  const [snapshot, setSnapshot] = useState<LobbySnapshot | null>(null);
  const [cultureState, setCultureState] = useState<{ api: typeof api; tent: number; value: KqVillageCultureActivity | null; daily: DailyCulture[] | null; serverNow: string | null } | null>(null);
  const culture = cultureState?.api === api && cultureState.tent === tentNumber ? cultureState.value : null;
  const [storage, setStorage] = useState<KqStorageSnapshot | null>(null);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const resumeHeading = useRef<HTMLHeadingElement>(null);
  const recoveryOrigin = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (refreshing) return;
    const origin = recoveryOrigin.current;
    recoveryOrigin.current = null;
    // Wait for React to swap the retry button for the confirmed summary.
    if (origin && (document.activeElement === origin || document.activeElement === document.body)) {
      resumeHeading.current?.focus({ preventScroll: true });
      resumeHeading.current?.scrollIntoView({ block: "nearest" });
    }
  }, [refreshing]);
  const lastPlayerInput = useRef(-Infinity);
  const pressedPointers = useRef(new Set<number>());
  useEffect(() => {
    const pointers = pressedPointers.current;
    const noteInput = () => { lastPlayerInput.current = performance.now(); };
    const start = (event: PointerEvent) => { pointers.add(event.pointerId); noteInput(); };
    const end = (event: PointerEvent) => { pointers.delete(event.pointerId); noteInput(); };
    document.addEventListener("pointerdown", start, true);
    document.addEventListener("pointerup", end, true);
    document.addEventListener("pointercancel", end, true);
    document.addEventListener("keydown", noteInput, true);
    const clear = () => { pointers.clear(); noteInput(); };
    window.addEventListener("blur", clear);
    return () => {
      document.removeEventListener("pointerdown", start, true);
      document.removeEventListener("pointerup", end, true);
      document.removeEventListener("pointercancel", end, true);
      document.removeEventListener("keydown", noteInput, true);
      window.removeEventListener("blur", clear);
      pointers.clear();
    };
  }, []);
  const activityPolling = useRef<ReturnType<typeof startArenaVisiblePolling> | null>(null);
  const storagePolling = useRef<ReturnType<typeof startArenaVisiblePolling> | null>(null);
  const [attentionState, setAttentionState] = useState<{ api: typeof api; value: KqPlacardResumeAttention } | null>(null);
  const attentionPolling = useRef<ReturnType<typeof startArenaVisiblePolling> | null>(null);
  const attention = attentionState?.api === api ? attentionState.value : { finance: null, sales: null, loading: true };

  useEffect(() => {
    const controller = new AbortController();
    const polling = startArenaVisiblePolling(async () => {
      try {
        // The existing snapshot applies the game's ordinary time-based settlements.
        // This advice issues no manual payment, purchase, listing or sale command.
        const response = await api.request(ownerHeaders ? "/api/arena/placard/commerce?shop=1&village=1" : "/api/arena/placard/commerce?shop=1", { cache: "no-store", headers:ownerHeaders, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]) });
        if (!response.ok) throw new Error("Suivi indisponible");
        const data: unknown = await response.json();
        const value = { finance: getKqHubFinanceAttention(data), sales: getKqHubSalesAttention(data), loading: false };
        if (!controller.signal.aborted) {
          acceptWorldRead({ commerce: data as KqWorldLifeSource["commerce"] }, response.headers);
          setAttentionState({ api, value });
        }
      } catch {
        if (!controller.signal.aborted) { setAttentionState({ api, value: { finance: null, sales: null, loading: false } }); acceptWorldRead({commerce:null}); }
      }
    }, 60_000);
    attentionPolling.current = polling;
    const unsubscribe = api.subscribe(["kq:commerce-updated", "kq:treasury-updated", "kq:equipment-updated"], () => void polling.refresh());
    return () => { controller.abort(); polling(); unsubscribe(); attentionPolling.current = null; };
  }, [api, ownerHeaders, dailyOwnerId, acceptWorldRead]);

  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await api.request(`/api/arena/placard/equipment?tentNumber=${tentNumber}`, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]) });
        if (!response.ok) throw new Error("Résumé indisponible");
        const data = await response.json() as LobbySnapshot;
        if (typeof data.activeRun !== "boolean" || !Array.isArray(data.ownedCodes) || !Number.isFinite(data.cashCents)
          || !Number.isSafeInteger(data.readyLotCount) || data.readyLotCount < 0
          || !Number.isSafeInteger(data.availableFlowerCount) || data.availableFlowerCount < 0
          || (data.curingFlowerCount !== undefined && (!Number.isSafeInteger(data.curingFlowerCount) || data.curingFlowerCount < 0))
          || (data.trimFlowerCount !== undefined && (!Number.isSafeInteger(data.trimFlowerCount) || data.trimFlowerCount < 0))) throw new Error("Résumé incomplet");
        if (controller.signal.aborted) return;
        setSnapshot(data);
        setError(false);
        let value: KqVillageCultureActivity | null = null;
        let daily: DailyCulture[] | null = data.activeRun ? null : [];
        let serverNow: string | null = null;
        if (data.activeRun && !api.isTutorial) {
          try {
            const activity = await api.request("/api/arena/placard/runs?resume=1", { cache: "no-store",
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6_000)]) });
            if (activity.ok) {
              const payload = await activity.json();
              value = parseKqVillageCultureActivity(payload?.cultureActivity);
              daily = parseDailyCulture(payload?.dailyCulture);
              serverNow = typeof payload?.serverNow === "string" && Number.isFinite(Date.parse(payload.serverNow)) ? payload.serverNow : null;
              if (!serverNow) daily = null;
            }
          } catch { /* Optional context: the base summary stays available. */ }
        }
        if (!controller.signal.aborted) setCultureState({ api, tent: tentNumber, value, daily, serverNow });
      } catch {
        if (!controller.signal.aborted) { setSnapshot(null); setCultureState(null); setError(true); }
      }
    };
    const polling = startArenaVisiblePolling(refresh, KQ_STORAGE_REFRESH_MS);
    activityPolling.current = polling;
    const unsubscribe = api.subscribe(["kq:equipment-updated", "kq:storage-updated", "arena:progress-updated"], () => void polling.refresh());
    return () => { controller.abort(); polling(); unsubscribe(); activityPolling.current = null; };
  }, [api, tentNumber]);

  useEffect(() => {
    const controller = new AbortController();
    let latest: KqStorageSnapshot | null = null;
    let received = 0;
    const refresh = async () => {
      try {
        const response = await api.request("/api/arena/placard/storage", { cache: "no-store", headers:ownerHeaders, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]) });
        if (!response.ok) throw new Error("Stockage indisponible");
        const data = await response.json() as KqStorageSnapshot;
        if (!Array.isArray(data.lots) || typeof data.serverNow !== "string" || !Number.isFinite(Date.parse(data.serverNow)) || data.lots.some(lot => {
          const projection = lot?.projection;
          const capacity = projection?.capacity;
          return !projection || typeof projection.nextChangeAt !== "string" || !Number.isFinite(Date.parse(projection.nextChangeAt))
            || typeof lot.flowerStatus !== "string" || !["curing", "ready"].includes(projection.stage)
            || typeof projection.readyAt !== "string" || !Number.isFinite(Date.parse(projection.readyAt))
            || (capacity != null && (!Number.isFinite(capacity.overflowUnits) || capacity.overflowUnits < 0
              || (capacity.overflowDeadlineAt != null && (typeof capacity.overflowDeadlineAt !== "string" || !Number.isFinite(Date.parse(capacity.overflowDeadlineAt))))));
        })) throw new Error("Résumé du stockage incomplet");
        if (controller.signal.aborted) return;
        acceptWorldRead({ storage: data }, response.headers);
        latest = data;
        received = performance.now();
        setStorage(data);
      } catch {
        if (controller.signal.aborted) return;
        latest = null;
        setStorage(null);
        acceptWorldRead({storage:null});
      } finally {
        if (!controller.signal.aborted) setStorageLoaded(true);
      }
    };
    const polling = startArenaVisiblePolling(refresh, () => getKqStorageRefreshDelay(latest, performance.now() - received));
    storagePolling.current = polling;
    const unsubscribe = api.subscribe(["kq:storage-updated", "kq:equipment-updated", "arena:progress-updated"], () => void polling.refresh());
    return () => { controller.abort(); polling(); unsubscribe(); storagePolling.current = null; };
  }, [api, ownerHeaders, dailyOwnerId, acceptWorldRead]);

  const currentCultureState = cultureState?.api === api && cultureState.tent === tentNumber ? cultureState : null;
  const tourCultures = snapshot?.activeRun === false ? EMPTY_DAILY_CULTURES : currentCultureState?.daily ?? null;
  const tourActions = useMemo(() => dailyTourActions(tourCultures, storage, snapshot?.readyLotCount ?? null, dailyArena, dailyClosure), [tourCultures, storage, snapshot, dailyArena, dailyClosure]);
  const tourDay = dailyTourDate(dailyArena && (dailyArena.kind === "open" || dailyArena.kind === "deposited") ? dailyArena.now
    : Date.parse(storage?.serverNow ?? currentCultureState?.serverNow ?? ""));
  const dailyLoading = (!snapshot && !error) || !storageLoaded || !!snapshot?.activeRun && !currentCultureState || dailyArena?.kind === "loading";
  const dailyPartial = !snapshot || !storage || tourCultures === null || !dailyArena || dailyArena.kind === "unavailable" || dailyArena.kind === "loading";
  const dailyKey = dailyOwnerId ? "kq:daily-tour:v1:" + dailyOwnerId + (gameGeneration ? ":" + gameGeneration : "") : null;
  const resultReceiptKey=dailyOwnerId?"kq:daily-result-seen:v1:"+encodeURIComponent(dailyOwnerId):null;
  const reminderKey=worldScope?"kq:daily-reminders:v1:"+encodeURIComponent(worldScope):null;
  const [reminder,setReminder]=useState<{key:string;enabled:boolean}|null>(null);
  const reminderReady=!!reminderKey&&reminder?.key===reminderKey;
  const reminders=reminderReady?reminder.enabled:true;
  useEffect(()=>{
    if(!reminderKey)return;
    const read=()=>{
      let enabled=dailyReminderInMemory.get(reminderKey)??true;
      try{if(!dailyReminderWriteFailed.has(reminderKey))enabled=parseDailyReminderPreference(window.localStorage.getItem(reminderKey),enabled);}catch{/* local-only fallback */}
      setReminder({key:reminderKey,enabled});
    };
    read();
    const change=(event:StorageEvent)=>{if(event.key===reminderKey||event.key===null)read();};
    window.addEventListener("storage",change);return()=>window.removeEventListener("storage",change);
  },[reminderKey]);
  const changeReminders=(enabled:boolean)=>{
    if(!reminderKey)return;
    dailyReminderInMemory.set(reminderKey,enabled);
    try{window.localStorage.setItem(reminderKey,enabled?"on":"off");dailyReminderWriteFailed.delete(reminderKey);}catch{dailyReminderWriteFailed.add(reminderKey);}
    setReminder({key:reminderKey,enabled});
  };
  useEffect(() => {
    if (!dailyKey || !resultReceiptKey || !tourDay || dailyLoading || !tourActions.length || api.isTutorial) return;
    const readSeen = () => {
      const memory=dailyTourSeenInMemory.get(dailyKey)??null;
      const ownerMemory=dailyResultReceiptsInMemory.get(resultReceiptKey)??[];
      let stored:DailyTourSeen|null=null, ownerStored:string[]=[];
      try { stored=parseDailyTourSeen(window.localStorage.getItem(dailyKey));ownerStored=parseDailyResultReceipts(window.localStorage.getItem(resultReceiptKey)); }
      catch { /* Memory still prevents replay in this session. */ }
      return mergeDailyTourSeen(tourDay,stored,memory,[...ownerMemory,...ownerStored]);
    };
    const mark = () => {
      const current = markDailyTourSeen(tourDay, tourActions, readSeen());
      dailyTourSeenInMemory.set(dailyKey, current);
      dailyResultReceiptsInMemory.set(resultReceiptKey,current.results??[]);
      try { window.localStorage.setItem(dailyKey, JSON.stringify(current));window.localStorage.setItem(resultReceiptKey,JSON.stringify(current.results??[])); } catch { /* Reopening is still prevented in this session. */ }
    };
    if (visitOwnerId) { mark(); return; }
    if (!dailyAutoHost || !onAutoOpenTour || !reminderReady || !reminders) return;
    // The Arena already has a permanent shortcut. An open match alone must
    // not interrupt a return to the village. Keep notifications for results.
    if (tourActions.every(action => action.kind === "arena" && !action.result)) return;
    let opening = false;
    let timer: number | undefined;
    let deferredAttempts = 0;
    const tryOpen = () => {
      if (opening || dailyAutoHost.hidden || !dailyAutoHost.isConnected || document.hidden || document.querySelector("dialog[open], [data-activity-open=true], [data-team-expanded], [data-sylvain-guide]:not([hidden]), [data-village-paused], [data-village-visit], [data-village-building-open]")) return;
      if (!shouldOpenDailyTour(tourDay, tourActions, readSeen(), reminders)) return;
      // Do not steal a deliberate tap or keyboard action during the transition.
      const quietFor = performance.now() - lastPlayerInput.current;
      if (pressedPointers.current.size || quietFor < 650) {
        window.clearTimeout(timer);
        timer = window.setTimeout(tryOpen, pressedPointers.current.size ? 200 : 650 - quietFor + 20);
        return;
      }
      // Only a genuinely visible tour marks receipts (visitOwnerId above).
      // A stale timer or a guarded navigation must not consume the reminder.
      opening = onAutoOpenTour();
      if (!opening && deferredAttempts++ < 3) {
        window.clearTimeout(timer);
        timer = window.setTimeout(tryOpen, 250);
      }
    };
    // Observe only the local world; after a menu closes, a pending introduction can appear.
    const hostWorld = dailyAutoHost.parentElement;
    const observer = new MutationObserver(tryOpen);
    if (hostWorld) observer.observe(hostWorld, { subtree: true, attributes: true, attributeFilter: ["hidden","open","data-activity-open","data-team-expanded","data-village-paused","data-village-visit","data-village-building-open"] });
    document.addEventListener("visibilitychange", tryOpen);
    timer = window.setTimeout(tryOpen, 250);
    return () => { observer.disconnect(); window.clearTimeout(timer); document.removeEventListener("visibilitychange", tryOpen); };
  }, [dailyKey, resultReceiptKey, tourDay, dailyLoading, tourActions, api, visitOwnerId, dailyAutoHost, onAutoOpenTour, reminders, reminderReady]);

  const resume = getKqPlacardResume(snapshot, storage, attention, workAvailability, culture);
  // Keep the summary and the daily card consistent without overriding urgent
  // storage, inspection or finance advice. Use only a confirmed matching run.
  const resumeDaily = resume.kind === "culture" && resume.primary
    ? tourCultures?.find(item => !resume.primary?.options?.runId || item.runId === resume.primary.options.runId)
    : undefined;
  const gesture = resumeGesture(resume.kind, resumeDaily);
  const resumeCopy = resumeDaily ? dailyCultureCopy(resumeDaily, lang) : undefined;
  const nextAction = resume.primary && resumeDaily && resumeCopy ? {
    ...resume.primary, eyebrow: en ? "Action required" : "Action requise",
    title: resumeCopy.title, description: [resumeCopy.zone, resumeCopy.deadline].filter(Boolean).join(" · "),
    buttonLabel: resumeCopy.button,
    options: { ...resume.primary.options, runId: resumeDaily.runId, zoneId: resumeDaily.zoneId, focusCycle: true },
  } : resume.primary;
  const worldOmitKeys = useMemo(() => kqWorldLifeOmitKeys({
    missionKeys: worldReads.scope===worldScope ? worldReads.missionOmit : [],
    pinnedMission,
    lotKeys: tourActions.find(action => action.kind==="lot")?.keys ?? [],
    primaryFlowerId:resume.kind==="storage" ? nextAction?.options?.flowerId : undefined,
  }), [worldReads, worldScope, tourActions, pinnedMission, resume.kind, nextAction?.options?.flowerId]);
  const loading = !storageLoaded || (!snapshot && !error);
  const openResumeView = onOpen;
  const openPrimary = () => {
    if (!nextAction) return;
    if (resume.kind === "storage" || resume.kind === "jury") { onOpen("harvests", { harvestSection: "storage", flowerId: nextAction.options?.flowerId }); return; }
    if (resume.kind === "new-culture" && !api.isTutorial) { onOpen("game", { focusBed: true }); return; }
    const { destination, options } = nextAction;
    openResumeView(destination === "shop" || destination === "storage" ? "workshop" : destination,
      options ?? (destination === "storage" ? { warehouseSection: "storage" } : destination === "shop" ? { catalog: true }
        : destination === "market" ? { marketSection: "sales" } : undefined));
  };
  const retrySummary = async () => {
    if (refreshing) return;
    recoveryOrigin.current = document.activeElement instanceof HTMLElement && document.activeElement.hasAttribute("data-resume-retry") ? document.activeElement : null;
    setRefreshing(true);
    await Promise.all([activityPolling.current?.refresh(), storagePolling.current?.refresh(), attentionPolling.current?.refresh()]);
    setRefreshing(false);
  };
  const renderFact = (fact: string) => {
    const action = resume.factActions.find(notice => notice.summary === fact);
    return <li key={fact}>{action?.href ? <a className={styles.factAction} data-resume-notice={action.id} href={action.href}>{fact}<ArrowRight size={15} aria-hidden="true" /></a> : action ? <button className={styles.factAction} type="button" data-resume-notice={action.id} onClick={() => openResumeView(action.destination, action.options)}>{fact}<ArrowRight size={15} aria-hidden="true" /></button> : <>{fact}{fact === resume.attentionStatus && resume.canRefreshAttention ? <button className={styles.factAction} type="button" data-resume-refresh onClick={() => void attentionPolling.current?.refresh()}>Actualiser le suivi<ArrowRight size={15} aria-hidden="true" /></button> : null}</>}</li>;
  };

  // The trip and the resume card are driven by separate reads. Only merge
  // a button when both actually lead to the same decision on the same target.
  const tourActive = dailyOwnerId && !api.isTutorial && onDailyAction && onCloseTour && onPlayArena && visitOwnerId;
  const matchingTask = tourActive && !loading && nextAction && tourActions.find(task => {
    if (task.kind === "culture") return resume.kind === "culture" && task.culture.runId === resumeDaily?.runId;
    if (task.kind !== "lot") return false;
    if (task.exposed) return resume.kind === "storage" && task.flowerId === nextAction.options?.flowerId;
    if (task.matured) return resume.kind === "jury" && task.flowerId === nextAction.options?.flowerId && task.count === snapshot?.availableFlowerCount;
    return resume.kind === "market";
  });
  const tourPrimary = matchingTask && nextAction ? {
    kind: resume.kind, key: matchingTask.key, title: nextAction.title,
    label: nextAction.buttonLabel, detail: nextAction.description,
  } : undefined;
  const dailyPanel = tourActive && <KqDailyTour actions={tourActions} priority={tourPrimary} headingRef={tourPrimary ? resumeHeading : undefined}
      partial={dailyPartial} onAction={onDailyAction} onLater={onCloseTour} onPlayArena={onPlayArena} reminders={reminders} onReminders={changeReminders} resultsStatus={dailyResultsStatus} onRetryResults={onRetryResults} />;
  const dailyLot = dailyPanel ? tourActions.find(task => task.kind === "lot") : undefined;
  const keepFact = (fact: string) => {
    if (!dailyPanel) return true;
    const notice = resume.factActions.find(item => item.summary === fact);
    if (notice?.id === "jury" && dailyLot?.matured && dailyLot.flowerId && notice.options?.flowerId === dailyLot.flowerId) return false;
    if (notice?.id === "ready-lots") return !tourActions.some(task => task.kind === "lot" && task.key === "ready");
    if (notice?.id === "culture" && !notice.options?.focusCare && notice.options?.runId) {
      return !tourCultures?.some(item => item.runId === notice.options?.runId);
    }
    return true;
  };
  const facts = resume.facts.filter(keepFact);
  const additionalFacts = resume.additionalFacts.filter(keepFact);
  // A collapsed detail is not a visible shortcut. Keep the direct link in that case.
  const visibleJuryLot = resume.factActions.find(notice => notice.id === "jury" && facts.includes(notice.summary))?.options?.flowerId;

  // A confirmed wait is useful when it has a clear next time; do not surface incomplete data.
  const showResume = !!(objectiveHost && !loading && nextAction && (resume.tone !== "waiting" || (culture?.kind === "waiting" && resume.kind === "culture-waiting") || resume.kind === "drying" || resume.kind === "curing"));
  const compactCulture = tourActions.find(action => action.kind === "culture");
  const compactCultureCopy = compactCulture ? dailyCultureCopy(compactCulture.culture, lang) : undefined;
  const tourCompact = !showResume && dailyAutoHost && tourActions.length > 0 && !dailyLoading && onOpenTour && createPortal(
    <section className={styles.worldObjective} aria-label={en?"Daily round":"Tour du jour"} data-kq-daily-shortcut>
      <div><h2>{en?"To do":"À faire"} · {tourActions.length}</h2><span>{tourActions.map(action => action.kind === "culture" ? (action.count === 1 ? dailyCultureCopy(action.culture, lang).title : en ? `${action.count} crops to check` : `${action.count} cultures à traiter`) : action.kind === "lot" ? en?"Harvests":"Récoltes" : (action.result?.rank!=null||action.result?.protected===true) ? en?"Arena result":"Résultat Arène" : en?"Arena":"Arène").join(" · ")}</span>{compactCultureCopy && <small className={styles.objectiveDetail} data-daily-culture-detail>{compactCulture && compactCulture.count > 1 ? (en ? "First: " : "En premier : ") : ""}{[compactCultureCopy.zone, compactCultureCopy.deadline].filter(Boolean).join(" · ")}</small>}</div>
      <button type="button" onClick={onOpenTour}>{en?"My daily round":"Mon tour du jour"} <ArrowRight size={15} aria-hidden="true" /></button>
    </section>, dailyAutoHost);
  const compact = showResume && objectiveHost && nextAction && createPortal(
    <section className={styles.worldObjective} aria-label="Objectif du Quartier" data-world-objective data-tone={resume.tone}>
      <div aria-live="polite">
        <span>{nextAction.eyebrow}</span>
        <h2>{nextAction.title}</h2>
        {resumeDaily && resumeCopy && <small className={styles.objectiveDetail} data-daily-culture-detail>{nextAction.description}</small>}
        {(resume.kind === "storage" || resume.kind === "drying" || resume.kind === "curing") && <small>{nextAction.description}</small>}
        {resume.kind === "culture-waiting" && culture?.kind === "waiting" && <small>{new Intl.DateTimeFormat("fr-FR",{timeZone:"Europe/Paris",dateStyle:"short",timeStyle:"short"}).format(Date.parse(culture.until))} · Paris</small>}
      </div>
      {nextAction.href ? <a href={nextAction.href} onClick={onFollowObjective}>{nextAction.buttonLabel}</a>
        : <button type="button" onClick={() => { onFollowObjective?.(); openPrimary(); }}>{nextAction.buttonLabel}</button>}
    </section>, objectiveHost);
  return <>{tourCompact}{compact}<section className={styles.lobby} data-placard-lobby aria-label="Mon quartier" tabIndex={-1}>
    <div className={styles.dayBrief}>
    {tourPrimary && dailyPanel}
    {loading ? <div className={styles.loading} role="status">Vérification de tes activités et de ton stockage…</div> : <section className={tourPrimary ? styles.followUp : styles.nextAction} aria-label={tourPrimary ? "Suivi de la partie" : resume.tone === "attention" ? "À faire maintenant" : resume.tone === "waiting" ? "Attente automatique" : "Reprendre ma partie"} data-placard-next-action={tourPrimary ? undefined : true} data-priority={tourPrimary ? undefined : resume.kind} data-tone={resume.tone}>
      {!tourPrimary && <>
      <span className={styles.guidePortrait} aria-hidden="true">{gesture ? <KqGestureArt kind={gesture} size={52} /> : <Image src="/sylvain.png" alt="" width={88} height={88} />}</span>
      <div className={styles.actionCopy}><span>{nextAction?.eyebrow ?? "Informations à vérifier"}</span><h2 ref={resumeHeading} tabIndex={-1}>{nextAction?.title ?? "Ton résumé est indisponible"}</h2></div>
      {nextAction?.href ? <a href={nextAction.href} data-resume-trim>{nextAction.buttonLabel}<ArrowRight size={17} aria-hidden="true" /></a> : nextAction ? <button type="button" onClick={openPrimary}>{nextAction.buttonLabel}<ArrowRight size={17} aria-hidden="true" /></button> : <button type="button" data-resume-retry disabled={refreshing} onClick={() => void retrySummary()}>{refreshing ? "Vérification…" : "Réessayer"}<ArrowRight size={17} aria-hidden="true" /></button>}
      <p className={styles.actionDescription} data-village-reply>{nextAction?.description ?? "Les activités restent accessibles. Réessaie pour confirmer ce qui est prêt et ce qui demande une intervention."}</p>
      </>}
      {resume.workNotice ? <p className={styles.actionDescription} data-resume-work-notice>{resume.workNotice}</p> : null}
      {nextAction && (error || !storage || refreshing) ? <div className={styles.recovery}><p>Résumé partiel : {error ? "les activités" : "le stockage"} {error ? "restent" : "reste"} à vérifier.</p><button type="button" data-resume-retry disabled={refreshing} onClick={() => void retrySummary()}>{refreshing ? "Vérification…" : "Actualiser le résumé"}</button></div> : null}
      {visitOwnerId && !api.isTutorial && snapshot && storage && !error && (!snapshot.activeRun || cultureState?.api === api && cultureState.tent === tentNumber) ?
        <KqVisitChanges key={`${visitOwnerId}:${tentNumber}`} storageKey={`kq:visit:v1:${visitOwnerId}:${tentNumber}`}
          cashCents={snapshot.cashCents} readyLotCount={snapshot.readyLotCount} storage={storage} culture={snapshot.activeRun ? culture : null}
          primaryRunId={nextAction?.destination === "game" ? nextAction.options?.runId : undefined}
          visibleFlowerIds={[
            resume.kind === "storage" || resume.kind === "jury" ? nextAction?.options?.flowerId : undefined,
            visibleJuryLot, dailyLot?.flowerId,
          ]}
          onCulture={runId => onOpen("game", { runId })}
          onLot={flowerId => onOpen("harvests", { harvestSection: "storage", flowerId })} /> : null}
      {facts.length ? <ul className={styles.resumeFacts} aria-label="Autres informations utiles">{facts.map(renderFact)}</ul> : null}
      {additionalFacts.length ? <details className={styles.moreActivities} data-resume-details><summary>Autres activités ({additionalFacts.length})</summary><ul className={styles.resumeFacts}>{additionalFacts.map(renderFact)}</ul></details> : null}
    </section>}
    {!tourPrimary && dailyPanel}
    {teamPanel}
    {visitOwnerId && visitOwnerId===dailyOwnerId && !api.isTutorial && <KqWorldLifePanel snapshot={worldSnapshot} omitKeys={worldOmitKeys} />}
    {visitOwnerId && visitOwnerId===dailyOwnerId && !api.isTutorial && onPersonalMission && onPersonalArena && <KqPersonalObjectives key={visitOwnerId} owner={visitOwnerId} onMissionReading={acceptMissionRead} onMission={onPersonalMission} onArena={onPersonalArena} />}
    {children}
    </div>
  </section></>;
}
