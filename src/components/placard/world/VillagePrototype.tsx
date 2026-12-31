"use client";

import { KqLanguageSwitch, useKqLanguage } from "@/components/placard/KqLanguage";
import "../kq-estran.css";
import { KqGameLoading } from "../KqGameLoading";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Component, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Minus, Pause, Play, Plus, RotateCcw, RotateCw, Scan, Settings } from "lucide-react";
import { QuarterAppearanceEditorContext, QuarterCharacterContext } from "../../contest/QuarterCharacterContext";
import { arenaDailyLabel, type ArenaDaily } from "@/lib/kq-arena-daily";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { KQ_FARM_GUIDE_OPEN_EVENT } from "@/lib/kanab-quest-guide-navigation";
import type { KorriganReaction } from "@/lib/kanab-quest-korrigan";
import { navigateWithDraftGuard } from "@/lib/navigation-guard";
import { buildingRoomHref } from "@/lib/kanab-quest-world-mode";
import type { VillageBuildingKind } from "./village-buildings";
import { HEMP_FARM, HEMP_FARM_ID, VILLAGE_PLACES, type VillagePlaceId } from "./village-layout";
import { KqMailbox } from "../KqMailbox";
import { useKqTutorialApi } from "../KqTutorialApiContext";
import { KqPlacardNavigation, type KqVillageMenuAction, type PlacardNavKey } from "../KqPlacardNavigation";
import { PORT_ART, portName, isPortVisit } from "./village-port";
import { KqPrintedArt } from "../KqPrintedArt";
import { KqVillageArt } from "./KqVillageArt";
import type { KqWorldLifeSnapshot } from "@/lib/kq-world-life";
import { advanceVillageEvidence, villageEvolution, villageEvolutionLabel, villageSignDetail } from "@/lib/kq-village-evolution";
import type { VillageCameraRequest } from "./VillageCanvas";
import { VillageActivities } from "./VillageActivities";
import { useVillageActivity, useVillageMotionPreference, villageBuildingStatus } from "./useVillageActivity";
import { useVillageCalendar } from "./useVillageCalendar";
import { VillageCalendarSign } from "./VillageCalendarSign";
import { VillageNightContext, VillageOutdoorContext } from "./VillageNightContext";
import retro from "../../contest/ArenaRetro.module.css";
import styles from "./VillagePrototype.module.css";

const Scene = dynamic(() => import("./VillageCanvas"), { ssr: false });
const KorriganMarket = dynamic(() => import("./KorriganMarket").then(module => module.KorriganMarket), { ssr: false });
const DESTINATIONS = [...VILLAGE_PLACES, HEMP_FARM];
const DEFAULT_CAMERA: VillageCameraRequest = { rotation: 0, zoom: 1, reset: 0 };
const HIDDEN_LABELS_KEY = "kq:village:building-labels-hidden";

function closeVillageMenu(element: HTMLElement) {
  const menu = element.closest("details");
  if (menu) {
    menu.open = false;
    menu.querySelector("summary")?.focus();
  }
}

function handleMenuKeyDown(event: KeyboardEvent<HTMLDetailsElement>) {
  if (event.key === "Escape" && event.currentTarget.open) {
    event.stopPropagation();
    closeVillageMenu(event.currentTarget);
  }
}

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function VillagePrototype({ onNavigateHref, onNavigate: navigateGame, activeNav = "hub", locationLabel, unifiedWarehouse, lotFlow = false, activityOpen = false, showActivityReturn = true, onOpenOverview, onOpenSupport, onCloseActivity, supportOpen, restoreSupportView, onObjectiveHost, competitionControl, arenaDaily, worldLife = null, children }: {
  onNavigateHref?: (href: string) => void;
  onNavigate?: (key: PlacardNavKey) => void;
  activeNav?: PlacardNavKey;
  locationLabel?: string;
  unifiedWarehouse?: boolean;
  lotFlow?: boolean;
  activityOpen?: boolean;
  showActivityReturn?: boolean;
  onOpenOverview?: () => void;
  onOpenSupport?: () => void;
  onCloseActivity?: () => void;
  supportOpen?: boolean;
  restoreSupportView?: boolean;
  competitionControl?: ReactNode;
  arenaDaily?: ArenaDaily;
  worldLife?: KqWorldLifeSnapshot | null;
  onObjectiveHost?: (node: HTMLDivElement | null) => void;
  children?: ReactNode;
} = {}) {
  const router = useRouter();
  const { lang } = useKqLanguage();
  const { isTutorial } = useKqTutorialApi();
  const profile = useContext(QuarterCharacterContext);
  const editor = useContext(QuarterAppearanceEditorContext);
  const editingAppearance = editor?.editing === true;
  const { snapshot, status, retry, clock } = useVillageActivity();
  const calendar = useVillageCalendar(clock);
  const isNight = calendar?.phase === "night";
  const awaitingCalendar = !calendar && status === "loading";
  const { reduced, hidden } = useVillageMotionPreference();
  const [paused, setPaused] = useState(false);
  const [motionOverride, setMotionOverride] = useState(false);
  const [hovered, setHovered] = useState<VillagePlaceId | null>(null);
  const [focused, setFocused] = useState<VillagePlaceId | null>(null);
  const [mailboxFocused, setMailboxFocused] = useState(false);
  const [reaction, setReaction] = useState<{ building: VillageBuildingKind; sequence: number } | null>(null);
  const [selected, setSelected] = useState<VillagePlaceId | null>(null);
  const [camera, setCamera] = useState(DEFAULT_CAMERA);
  const [orientationOpen, setOrientationOpen] = useState(false);
  const orientationId = useId();
  const orientationTrigger = useRef<HTMLButtonElement>(null);
  const [marketOpen, setMarketOpen] = useState(false);
  const [korriganReaction, setKorriganReaction] = useState<KorriganReaction>("idle");
  const [ready, setReady] = useState(false);
  const [labelsHidden, setLabelsHidden] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [sceneGeneration, setSceneGeneration] = useState(0);
  const headerNode = useRef<HTMLElement>(null);
  const menuButton = useCallback(() => headerNode.current?.querySelector<HTMLButtonElement>("[data-placard-menu-trigger]") ?? undefined, []);
  const fromMenu = useRef(false);
  const labels = useRef(new Map<string, HTMLButtonElement>());
  const mailboxTrigger = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLElement>(null);
  const bubbleTail = useRef<SVGPathElement>(null);
  const restoringFocus = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const rememberMenu = () => {
    if (!activityOpen) opener.current = menuButton() ?? null;
  };
  const previousActivityOpen = useRef(activityOpen);
  const selectedPlace = VILLAGE_PLACES.find(place => place.id === selected);
  const visiting = !!selectedPlace && isPortVisit(selectedPlace.id) && !activityOpen;
  const [fromPort, setFromPort] = useState(false);
  // Frame only the part of the canvas above the title. Measure again if the
  // contact book, translations or a rotation change the available space.
  const [inset, setInset] = useState<VillageCameraRequest["inset"]>();
  useLayoutEffect(() => {
    const frame = visiting && bubble.current?.querySelector<HTMLElement>("[data-visit-frame]");
    if (!frame) return;
    const heading = frame.firstElementChild;
    const measure = () => {
      const w = frame.clientWidth;
      const h = Math.max(100, frame.clientHeight - (heading?.clientHeight ?? 0) - 8);
      setInset(prev => prev?.width === w && prev.height === h ? prev : { width: w, height: h });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    if (heading) observer.observe(heading);
    measure();
    return () => observer.disconnect();
  }, [visiting, selected, unavailable]);
  const viewCamera = useMemo(() => visiting && selectedPlace && inset
    ? { ...DEFAULT_CAMERA, vista: selectedPlace.id, reset: camera.reset, inset }
    : camera, [camera, inset, selectedPlace, visiting]);
  const onReady = useCallback(() => {
    try { setLabelsHidden(localStorage.getItem(HIDDEN_LABELS_KEY) === "true"); }
    catch { /* The map still works without browser storage. */ }
    setReady(true);
  }, []);
  const onUnavailable = useCallback(() => setUnavailable(true), []);
  const retryScene = () => {
    setReady(false);
    setUnavailable(false);
    setSelected(null);
    setSceneGeneration(value => value + 1);
  };
  const openGuide = useCallback(() => {
    setSelected(null);
    setFocused(null);
    setMailboxFocused(false);
    window.dispatchEvent(new CustomEvent(KQ_FARM_GUIDE_OPEN_EVENT, { detail: { source: "loic" } }));
  }, []);
  const focusKorriganMarket = () => {
    setSelected(null);
    setFocused(null);
    setMailboxFocused(false);
    // The market interaction opens in place; do not take control of the camera.
  };
  const closeMarket = useCallback(() => {
    setMarketOpen(false);
    setKorriganReaction("idle");
    requestAnimationFrame(() => {
      const target = labels.current.get("korrigans");
      (fromMenu.current || !target?.isConnected || target.dataset.crowded === "true" || labelsHidden ? menuButton() ?? target : target)?.focus({ preventScroll: true });
      fromMenu.current = false;
    });
  }, [labelsHidden, menuButton]);
  // Leave the market camera when the village returns to daylight.
  const [previousNight, setPreviousNight] = useState(isNight);
  if (isNight !== previousNight) {
    setPreviousNight(isNight);
    if (camera.observe) setCamera({ ...DEFAULT_CAMERA, reset: camera.reset + 1 });
  }
  const select = useCallback((id: VillagePlaceId, menuOrigin?: HTMLElement) => {
    if (id === HEMP_FARM_ID && activityOpen) return;
    setFromPort(false);
    fromMenu.current = !!menuOrigin;
    opener.current = menuOrigin ?? labels.current.get(id) ?? null;
    setSelected(id);
    if (id === HEMP_FARM_ID) {
      if (onOpenSupport) onOpenSupport();
      else if (onNavigateHref) onNavigateHref(HEMP_FARM.href);
      else router.push(HEMP_FARM.href, { scroll: false });
      return;
    }
    if (id === "arena") {
      const library = VILLAGE_PLACES.find(place => place.id === id);
      if (library) {
        setSelected(null);
        if (onNavigateHref) onNavigateHref(library.href);
        else router.push(library.href, { scroll: false });
        return;
      }
    }
    setCamera(previous => previous.observe ? { ...previous, observe: undefined } : previous);
    setReaction(previous => ({ building: id, sequence: (previous?.sequence ?? 0) + 1 }));
  }, [activityOpen, onNavigateHref, onOpenSupport, router]);
  const motion = useMemo(() => ({ reduced: reduced && !motionOverride, hidden, paused: paused || activityOpen || editingAppearance }), [reduced, motionOverride, hidden, paused, activityOpen, editingAppearance]);
  const [evidence, setEvidence] = useState(() => advanceVillageEvidence(null, worldLife, false));
  const [evidenceInput, setEvidenceInput] = useState(worldLife);
  const [wasBlocked, setWasBlocked] = useState(true);
  const blocked = activityOpen || visiting || hidden || editingAppearance || paused || motion.reduced || (!ready && !unavailable);
  if (worldLife !== evidenceInput || blocked !== wasBlocked) {
    setEvidenceInput(worldLife);
    setWasBlocked(blocked);
    setEvidence(advanceVillageEvidence(evidence.baseline, worldLife, !blocked && !wasBlocked));
  }
  useEffect(() => {
    if (!evidence.marketChanged && !evidence.warehouseChanged) return;
    const timeout = window.setTimeout(() => setEvidence(old => ({ ...old, marketChanged: false, warehouseChanged: false })), 1400);
    return () => window.clearTimeout(timeout);
  }, [evidence]);
  const evolution = villageEvolution(evidence.baseline);
  const activity = useMemo(() => ({ culture: snapshot?.activeRun === true, market: (snapshot?.readyLotCount ?? 0) > 0, jury: (snapshot?.availableFlowerCount ?? 0) > 0,
    plenty: (snapshot?.readyLotCount ?? 0) >= 3, storehouse: (evolution.storage ?? 0) >= 3,
    network: (evolution.contacts?.length ?? 0) > 0, networkPlus: (evolution.contacts?.length ?? 0) > 1, networkMany: (evolution.contacts?.length ?? 0) > 2, clientele: (evolution.clients ?? 0) > 0, drying: (evolution.drying ?? 0) > 0 }), [snapshot, evolution.contacts, evolution.clients, evolution.drying, evolution.storage]);
  const motionStopped = paused || motion.reduced;
  const toggleMotion = () => { if (motionStopped) { setPaused(false); setMotionOverride(reduced); } else setPaused(true); };
  const closeActivities = useCallback(() => {
    setFromPort(false);
    setSelected(null);
    if (selected) requestAnimationFrame(() => {
      const target = labels.current.get(fromPort ? "shop" : selected);
      const menu = menuButton();
      (!target?.isConnected || target.dataset.crowded === "true" || fromMenu.current || (!unavailable && labelsHidden) ? menu ?? target : target)?.focus({ preventScroll: !unavailable });
      fromMenu.current = false;
    });
  }, [selected, fromPort, unavailable, labelsHidden, menuButton]);
  const openMailbox = useCallback(() => {
    setSelected(null);
    // AppDialog records the actual focused opener. A hidden map sign must not
    // replace Menu as the return point when the mailbox is opened from it.
    if (document.activeElement !== menuButton()) mailboxTrigger.current?.focus({ preventScroll: true });
    mailboxTrigger.current?.click();
  }, [menuButton]);
  const reset = () => { setSelected(null); setCamera(previous => ({ ...DEFAULT_CAMERA, reset: previous.reset + 1 })); };
  const navigate = (key: PlacardNavKey) => {
    if (navigateGame) { navigateGame(key); return; }
    if (key === "hub") { reset(); return; }
    router.push(key === "shop" ? buildingRoomHref("shop") : key === "collection" ? "/arene/placard?view=shop&tab=collection" : `/arene/placard?view=${key}`);
  };
  // A menu target without a building (Jury) must also suppress stale map selection.
  const [menuFocus, setMenuFocus] = useState<VillageBuildingKind | null>();
  const highlight = (building: string | null, menuTarget = false) => {
    setMenuFocus(menuTarget ? VILLAGE_PLACES.find(place => place.id === building)?.id ?? null : undefined);
  };
  const focusBuilding = menuFocus !== undefined ? menuFocus
    : hovered === HEMP_FARM_ID || focused === HEMP_FARM_ID ? null : hovered ?? focused ?? selectedPlace?.id ?? null;
  const zoom = (amount: number) => setCamera(previous => ({ ...previous, zoom: Math.max(0.7, Math.min(2.5, previous.zoom + amount)) }));
  const rotate = (amount: number) => setCamera(previous => ({ ...previous, rotation: previous.rotation + amount }));
  const openDestination = (href: string) => onNavigateHref ? onNavigateHref(href) : router.push(href);

  useEffect(() => {
    if (previousActivityOpen.current && !activityOpen) {
      const menu = menuButton();
      // World data can disappear during a room visit. Restore inside the
      // current sheet if the previous shop or lot no longer has a link.
      const sheet = visiting ? bubble.current : null;
      const target = sheet ? (opener.current && sheet.contains(opener.current) ? opener.current
        : sheet.querySelector<HTMLElement>("[data-priority]") ?? sheet.querySelector<HTMLElement>("button"))
        : fromMenu.current && menu ? menu
        : opener.current?.isConnected && !opener.current.closest("[hidden], [inert]") ? opener.current
        : (() => {
          const label = labels.current.get(selected ?? "warehouse");
          return !label?.isConnected || label.dataset.crowded === "true" || (!unavailable && labelsHidden) ? menu ?? label : label;
        })();
      if (!visiting) fromMenu.current = false;
      opener.current = null;
      restoringFocus.current = selected === HEMP_FARM_ID;
      target?.focus({ preventScroll: !unavailable });
      restoringFocus.current = false;
    }
    previousActivityOpen.current = activityOpen;
  }, [activityOpen, selected, visiting, unavailable, labelsHidden, menuButton]);

  useEffect(() => {
    // This local full-screen viewer covers the site's navigation, so it must not keep its hidden tab stops.
    const main = document.getElementById("main-content");
    const siblings = [...(main?.parentElement?.children ?? [])].filter((node): node is HTMLElement => node instanceof HTMLElement && node !== main);
    const previous = siblings.map(node => ({ node, inert: node.inert }));
    previous.forEach(({ node }) => { node.inert = true; });
    return () => previous.forEach(({ node, inert }) => { node.inert = inert; });
  }, []);

  // Activity panels are absolute inside the village. Reserve the actual HUD
  // height, not a fixed desktop value: mobile labels can occupy three lines.
  // Updating the inherited property keeps the canvas and activity mounted.
  useLayoutEffect(() => {
    const header = headerNode.current;
    const root = header?.parentElement;
    if (!header || !root) return;
    const sync = () => {
      const bottom = header.getBoundingClientRect().bottom - root.getBoundingClientRect().top;
      const top = `${Math.ceil(bottom + 10)}px`;
      if (root.style.getPropertyValue("--kq-activity-top") !== top) root.style.setProperty("--kq-activity-top", top);
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(header);
    observer.observe(root);
    window.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("resize", sync);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("resize", sync);
      root.style.removeProperty("--kq-activity-top");
    };
  }, [activityOpen]);

  const villageActions: KqVillageMenuAction[] = [
    ...DESTINATIONS.map(place => ({ id: place.id, label: portName(place.id, lang), art: PORT_ART[place.id], run: () => select(place.id, menuButton()) })),
    ...(!isTutorial ? [{ id: "mailbox", label: lang === "en" ? "Mailbox" : "Courrier", art: "mailbox" as const, run: () => { menuButton()?.focus({ preventScroll: true }); openMailbox(); } }] : []),
    { id: isNight ? "korrigans" : "loic", label: isNight ? (lang === "en" ? "Korrigan market" : "Marché des korrigans") : (lang === "en" ? "Loïc · Tutorial" : "Loïc · Tutoriel"),
      art: "field-guide", run: () => {
        menuButton()?.focus({ preventScroll: true });
        if (isNight) { fromMenu.current = true; focusKorriganMarket(); setKorriganReaction("invite"); setMarketOpen(true); }
        else openGuide();
      } },
  ];
  const stableHud = !!(unifiedWarehouse && onObjectiveHost && onOpenOverview);
  return <div className={`${styles.root} ${retro.surface}`} data-village-prototype data-village-paused={paused||undefined} data-village-visit={visiting || undefined} data-kq-skin="estran" data-village-integrated={!!navigateGame || undefined} data-village-stable-hud={stableHud || undefined} data-village-arena-hud={arenaDaily ? true : undefined} data-activity-open={activityOpen || undefined} data-village-building-open={!activityOpen && !!selectedPlace || undefined} onKeyDown={event => {
    if (event.key === "Escape" && !event.defaultPrevented && !(event.target as Element).closest("dialog")) {
      if (activityOpen) { event.stopPropagation(); onCloseActivity?.(); }
      else if (selected) {
        event.stopPropagation();
        if (fromPort) { setFromPort(false); setSelected("shop"); }
        else closeActivities();
      }
    }
  }}>
    <header hidden={lotFlow} inert={visiting || lotFlow} ref={headerNode} className={styles.header}>
      <h1 className={styles.srOnly} hidden={activityOpen}>Mon quartier</h1>
      <nav className={styles.headerActions} data-kq-palette="choices" aria-label="Commandes du quartier">
        <KqPlacardNavigation villageActions={!activityOpen ? villageActions : undefined} unifiedWarehouse={unifiedWarehouse} arenaDaily={arenaDaily} active={activeNav} locationLabel={locationLabel} onNavigate={key => { rememberMenu(); navigate(key); }} onHighlight={highlight} onOpenWorkshop={() => { rememberMenu(); openDestination("/arene/placard?view=workshop&section=processing"); }} drawerOnly keepArenaInMenu={!!onObjectiveHost} contextAction={
          stableHud ? (activityOpen
            ? <button type="button" className={styles.contextCommand} data-village-toolbar-return aria-label="Retour au quartier" onClick={() => navigate("hub")}>
                <KqPrintedArt kind="quarter" variant="destination" /><span>Quartier</span>
              </button>
            : <button type="button" className={styles.contextCommand} data-village-objective-trigger aria-label="Ma partie" onClick={onOpenOverview}>
                <KqPrintedArt kind="missions" variant="destination" /><span>{lang === "en" ? "My game" : "Ma partie"}</span>
              </button>) : activityOpen && !showActivityReturn ? null : onOpenOverview ? <>{!activityOpen && onObjectiveHost ? <button className={styles.contextCommand} type="button" aria-label="Recentrer le Quartier" onClick={reset}><KqPrintedArt kind="quarter" variant="destination" /><span>Quartier</span></button> : null}<button className={styles.contextCommand} type="button" data-village-toolbar-return={activityOpen || undefined} data-village-objective-trigger={!activityOpen || undefined} aria-label={activityOpen ? "Quartier : revenir au village 3D" : onObjectiveHost ? "Objectif : ouvrir le bilan de ma partie" : "Ouvrir le bilan de ma partie"} onClick={() => { if (activityOpen) onCloseActivity?.(); else navigateWithDraftGuard(onOpenOverview); }}>
            {activityOpen ? <KqPrintedArt kind="quarter" variant="destination" /> : <KqPrintedArt kind="missions" variant="destination" />}<span>{activityOpen ? "Quartier" : onObjectiveHost ? "Objectif" : "Ma partie"}</span>
          </button></> : <Link className={styles.contextCommand} href="/arene/placard" prefetch={false} aria-label="Retour au quartier"><KqPrintedArt kind="quarter" variant="destination" /><span>Retour au jeu</span></Link>
        } />
        {arenaDaily && !(stableHud && activityOpen) && <button type="button" className={styles.contextCommand} data-village-arena-daily data-arena-daily-state={arenaDaily.kind} aria-current={activeNav === "competition" ? "page" : undefined} aria-label={`${lang==="en"?"Arena":"Arène"} · ${lang==="en"?(arenaDaily.kind==="open"?"Daily match open":arenaDaily.kind==="deposited"?"Match submitted":arenaDaily.kind==="loading"?"Checking":"Status unavailable"):arenaDailyLabel(arenaDaily)}`} onClick={event=>{if(!activityOpen)opener.current=event.currentTarget;navigate("competition");}}><KqPrintedArt kind="arena" variant="destination"/><span>Arène</span>{(arenaDaily.kind==="open"||arenaDaily.kind==="deposited")&&<span className={styles.dailyDot} data-kq-palette-badge aria-hidden="true">{arenaDaily.kind==="deposited"?"✓":"!"}</span>}</button>}
        {!activityOpen && (stableHud || !selected && !marketOpen) && competitionControl}
      </nav>
      <div className={styles.gameSummary} data-village-activity-state={status} hidden={activityOpen}>
        <div className={styles.walletRow}>
          {snapshot ? <span className={styles.cash}>Argent du jeu <strong>{formatKqCash(snapshot.cashCents)}</strong></span>
            : status === "loading" ? <KqGameLoading>Chargement de ta partie…</KqGameLoading>
              : status === "signed-out" ? <Link href="/compte/connexion?next=%2Farene%2Fplacard" prefetch={false}>Me connecter pour retrouver ma partie</Link>
                : <><span role="status">État de la partie indisponible.</span><button type="button" className={styles.control} onClick={retry}>Réessayer</button></>}
          {!unavailable && <details className={styles.lifeMenu} data-village-settings onKeyDown={handleMenuKeyDown}>
            <summary className={styles.control} aria-label="Réglages du village" title="Réglages du village"><Settings size={16} aria-hidden="true" /><span className={styles.settingsText}>Réglages</span></summary>
            <div className={styles.lifeChoices} role="group" aria-label="Réglages du village">
              <KqLanguageSwitch />
              <button type="button" className={styles.control} data-village-toggle-labels onClick={event => {
                setLabelsHidden(!labelsHidden);
                try { localStorage.setItem(HIDDEN_LABELS_KEY, String(!labelsHidden)); }
                catch { /* Keep the choice for this visit. */ }
                closeVillageMenu(event.currentTarget);
              }}>{labelsHidden ? "Afficher les noms des bâtiments" : "Masquer les noms des bâtiments"}</button>
              {editor && profile && <button className={styles.control} type="button" aria-label="Modifier mon personnage" onClick={event => {
                closeVillageMenu(event.currentTarget);
                editor.open();
              }}>Modifier mon personnage</button>}
            </div>
          </details>}
        </div>
        {calendar && <VillageCalendarSign calendar={calendar} />}
        {!calendar && snapshot && <small>Calendrier indisponible</small>}
      </div>
    </header>
    {/* Keep the objective before the list in the 2D and keyboard reading order. */}
    {onObjectiveHost && <div ref={onObjectiveHost} data-village-objective-slot className={styles.objectiveSlot} hidden={activityOpen || !!selected || marketOpen} />}

    <section className={styles.stage} data-village-focus={focusBuilding ?? ""} onFocusCapture={event => {
      if (!activityOpen && event.target instanceof HTMLAnchorElement) opener.current = event.target;
    }} onPointerDownCapture={event => {
      const target = event.target as Element;
      const link = target.closest("a");
      if (link) opener.current = link;
    }} data-village-unavailable={unavailable || undefined} data-clock-pending={awaitingCalendar || undefined} inert={activityOpen} aria-hidden={activityOpen || undefined} aria-label={unavailable ? "Activités du quartier" : "Vue 3D du quartier"}>
      {unavailable ? <div className={styles.notice} inert={visiting}><div className={styles.portView}><h2>{lang === "en" ? "The harbour" : "Le port"}</h2></div><p role="alert">{lang === "en" ? "3D unavailable. Choose a place below." : "Vue 3D indisponible. Choisis un lieu ci-dessous."}</p><button className={styles.control} type="button" onClick={retryScene}>{lang === "en" ? "Retry 3D" : "Réessayer la 3D"}</button></div>
        : <SceneBoundary key={sceneGeneration} onError={onUnavailable}>
          <Scene calendar={calendar} profile={profile} playerIndoors={activityOpen && (activeNav === "workshop" || activeNav === "game")} selected={selected} onSelect={select} onOpenMailbox={openMailbox} cameraRequest={viewCamera} labelNodes={labels}
            headerNode={headerNode} bubbleNode={bubble} bubbleTail={bubbleTail} onCloseActivities={closeActivities} onReady={onReady} onUnavailable={onUnavailable}
            onOpenGuide={openGuide} korriganReaction={korriganReaction} controlsBlocked={activityOpen || marketOpen || visiting} supportOpen={supportOpen} restoreSupportView={restoreSupportView}
            activity={activity} motion={motion} onHover={setHovered} focusBuilding={focusBuilding} keyboardFocus={mailboxFocused ? "mailbox" : focused} reaction={reaction} />
        </SceneBoundary>}
      {!unavailable && (!ready || awaitingCalendar) ? <KqGameLoading className={styles.loading}>Chargement du village…</KqGameLoading> : null}
      <nav inert={visiting} className={unavailable ? styles.destinations : styles.labels} data-hide-labels={!unavailable && labelsHidden || undefined} hidden={unavailable && !!selectedPlace} aria-label="Les bâtiments du village">
        {unavailable && !isNight && <button className={styles.control} type="button" data-npc-access="loic"
          aria-label="Ouvrir le tutoriel avec Loïc" aria-haspopup="dialog" onClick={openGuide}>Loïc · Tutoriel</button>}
        {DESTINATIONS.map(place => {
          const support = place.id === HEMP_FARM_ID;
          const direct = support || place.id === "arena";
          const name = portName(place.id, lang);
          const status = villageBuildingStatus(place.id, snapshot, lang);
          const evolutionLabel = villageEvolutionLabel(place.id, evolution, lang);
          const detail = unavailable ? status || evolutionLabel : villageSignDetail(place.id, evolution, status, lang, snapshot?.readyLotCount);
          const fresh = !blocked && ((place.id === "market" && evidence.marketChanged) || (place.id === "warehouse" && evidence.warehouseChanged));
          return <button type="button" key={place.id} ref={node => { if (node) labels.current.set(place.id, node); else labels.current.delete(place.id); }}
            className={unavailable ? styles.control : styles.label} data-village-building={place.id} data-selected={selected === place.id || undefined} data-highlighted={support && hovered === place.id || undefined} title={name} data-landmark={["market","warehouse","shop"].includes(place.id) || undefined}
            aria-label={[name,status,evolutionLabel].filter(Boolean).join(" · ")}
            aria-haspopup={!direct || support ? "dialog" : undefined}
            aria-expanded={direct ? undefined : selected === place.id} aria-controls={!direct && selected === place.id ? "village-building-activities" : undefined}
            onClick={event => {
              const menu = menuButton();
              select(place.id, event.detail === 0 && document.activeElement === menu ? menu : undefined);
            }} onPointerEnter={() => setHovered(place.id)} onPointerLeave={() => setHovered(null)}
            onFocus={event => {
              if (event.currentTarget.matches(":focus-visible") && (!support || (!restoringFocus.current && event.currentTarget.dataset.offscreen === "true"))) setFocused(place.id);
            }} onBlur={() => setFocused(null)}>
            <KqPrintedArt kind={PORT_ART[place.id]} variant="destination" className={styles.signArt} />
            <span className={styles.signCaption}>{name}
              {detail && <small className={styles.evolutionSign} data-village-evolution-sign={evolutionLabel || undefined} data-fresh={fresh || undefined}>{detail}</small>}
              {unavailable && status && evolutionLabel && <small className={styles.signExtra}>{evolutionLabel}</small>}
            </span>
          </button>;
        })}
        <KqMailbox onOpenPacks={() => openDestination("/arene/placard?view=shop")} renderTrigger={open =>
          <button ref={node => { mailboxTrigger.current = node; if (node) labels.current.set("mailbox", node); else labels.current.delete("mailbox"); }}
            className={unavailable ? styles.control : `${styles.label} ${styles.mailboxTrigger}`} type="button" aria-label="Ouvrir la boîte aux lettres" aria-haspopup="dialog" onClick={open}
            onFocus={event => { if (event.currentTarget.matches(":focus-visible")) setMailboxFocused(true); }} onBlur={() => setMailboxFocused(false)}>
            <KqVillageArt kind="mailbox" className={styles.labelIcon} /><span>Courrier</span>
          </button>
        } />
        {isNight && <button type="button" ref={node => {
          if (node) labels.current.set("korrigans", node); else labels.current.delete("korrigans");
        }} className={unavailable ? styles.control : `${styles.label} ${styles.korriganAccess}`} data-korrigan-access
          aria-haspopup="dialog"
          onClick={() => { fromMenu.current = false; focusKorriganMarket(); setKorriganReaction("invite"); setMarketOpen(true); }}>Marché des korrigans</button>}
      </nav>
      {!unavailable && !isNight && <div inert={visiting} className={styles.labels}>
        <button type="button" ref={node => { if (node) labels.current.set("npc-loic", node); else labels.current.delete("npc-loic"); }}
          className={`${styles.label} ${styles.npcAccess}`} data-npc-access="loic" aria-label="Ouvrir le tutoriel avec Loïc"
          aria-haspopup="dialog" onClick={openGuide}>Loïc · Tutoriel</button>
      </div>}

      {!unavailable && !selectedPlace && !activityOpen ? <fieldset data-map-camera className={styles.cameraControls} aria-label="Caméra du village" onBlur={event => {
        if (orientationOpen && !event.currentTarget.contains(event.relatedTarget)) setOrientationOpen(false);
      }} onKeyDown={event => {
        if (event.key === "Escape" && orientationOpen && orientationTrigger.current?.offsetWidth) {
          event.stopPropagation();
          setOrientationOpen(false);
          orientationTrigger.current.focus();
        }
      }}>
        <button className={styles.iconControl} type="button" aria-label="Agrandir le village" onClick={() => zoom(0.2)} disabled={camera.zoom >= 2.5}><Plus size={20} /></button>
        <button className={styles.iconControl} type="button" aria-label="Réduire le village" onClick={() => zoom(-0.2)} disabled={camera.zoom <= 0.7}><Minus size={20} /></button>
        <button className={styles.iconControl} type="button" aria-label="Recentrer la vue isométrique" onClick={reset}><Scan size={19} /></button>
        <button className={styles.iconControl} type="button" data-village-motion-toggle aria-label={motionStopped ? "Lancer les animations" : "Mettre les animations en pause"} aria-pressed={!motionStopped} onClick={toggleMotion}>{motionStopped ? <Play size={18} /> : <Pause size={18} />}</button>
        <span />
        <button ref={orientationTrigger} className={`${styles.iconControl} ${styles.orientationToggle}`} type="button" aria-label="Orientation de la caméra" aria-expanded={orientationOpen} aria-controls={orientationId}
          onClick={() => setOrientationOpen(open => !open)}><KqVillageArt kind="camera-compass" /></button>
        <div id={orientationId} className={styles.orientationChoices} data-open={orientationOpen || undefined}>
          <button className={styles.iconControl} type="button" aria-label="Tourner à gauche" onClick={() => rotate(-1)}><RotateCcw size={19} /></button>
          <button className={styles.iconControl} type="button" aria-label="Tourner à droite" onClick={() => rotate(1)}><RotateCw size={19} /></button>
        </div>
      </fieldset> : null}

      {selectedPlace ? <>
        {!unavailable && !isPortVisit(selectedPlace.id) ? <svg className={styles.bubbleTail} data-village-bubble-tail aria-hidden="true"><path ref={bubbleTail} /></svg> : null}
        <VillageActivities key={selectedPlace.id} id={selectedPlace.id} name={portName(selectedPlace.id, lang)} nodeRef={bubble} night={isNight}
          still={motionStopped || hidden || activityOpen} arenaDaily={arenaDaily}
          onVisit={place => { setFromPort(true); setSelected(place); }}
          onReturn={fromPort ? () => { setFromPort(false); setSelected("shop"); } : undefined} fallback={unavailable} onClose={closeActivities} snapshot={snapshot} evolution={evolution} onNavigate={onNavigateHref} />
      </> : null}
    </section>
    {marketOpen && !activityOpen && <KorriganMarket isNight={isNight} onClose={closeMarket} onReaction={setKorriganReaction}
      onOpenStock={() => openDestination("/arene/placard?view=harvests&section=storage")} />}
    <VillageOutdoorContext.Provider value={calendar}><VillageNightContext.Provider value={isNight}>{children}</VillageNightContext.Provider></VillageOutdoorContext.Provider>
    <span className={styles.srOnly} role="status">{selectedPlace ? `${portName(selectedPlace.id, lang)}` : unavailable ? null : ready ? "Village 3D prêt. Choisis un bâtiment dans le village ou avec la touche Tab." : "Chargement du village."}</span>
  </div>;
}
