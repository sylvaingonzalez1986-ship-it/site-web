"use client";

import { KqLanguageSwitch, useKqLanguage } from "@/components/placard/KqLanguage";
import "../kq-estran.css";
import { KqGameLoading } from "../KqGameLoading";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Component, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { List, Minus, Pause, Play, Plus, RotateCcw, RotateCw, Scan, Settings } from "lucide-react";
import { QuarterAppearanceEditorContext, QuarterCharacterContext } from "../../contest/QuarterCharacterContext";
import { arenaDailyLabel, type ArenaDaily } from "@/lib/kq-arena-daily";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { KQ_FARM_GUIDE_OPEN_EVENT } from "@/lib/kanab-quest-guide-navigation";
import type { KorriganReaction } from "@/lib/kanab-quest-korrigan";
import { navigateWithDraftGuard } from "@/lib/navigation-guard";
import type { VillageBuildingKind } from "./village-buildings";
import { HEMP_FARM, HEMP_FARM_ID, VILLAGE_PLACES, type VillagePlaceId } from "./village-layout";
import { KqMailbox } from "../KqMailbox";
import { KqPlacardNavigation, type PlacardNavKey } from "../KqPlacardNavigation";
import { KqEmblem } from "../KqEmblem";
import { KqPrintedArt } from "../KqPrintedArt";
import { KqVillageArt } from "./KqVillageArt";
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

export function VillagePrototype({ onNavigateHref, onNavigate: navigateGame, activeNav = "hub", locationLabel, unifiedWarehouse, activityOpen = false, showActivityReturn = true, onOpenOverview, onOpenSupport, onCloseActivity, supportOpen, restoreSupportView, onObjectiveHost, competitionControl, arenaDaily, children }: {
  onNavigateHref?: (href: string) => void;
  onNavigate?: (key: PlacardNavKey) => void;
  activeNav?: PlacardNavKey;
  locationLabel?: string;
  unifiedWarehouse?: boolean;
  activityOpen?: boolean;
  showActivityReturn?: boolean;
  onOpenOverview?: () => void;
  onOpenSupport?: () => void;
  onCloseActivity?: () => void;
  supportOpen?: boolean;
  restoreSupportView?: boolean;
  competitionControl?: ReactNode;
  arenaDaily?: ArenaDaily;
  onObjectiveHost?: (node: HTMLDivElement | null) => void;
  children?: ReactNode;
} = {}) {
  const router = useRouter();
  const { lang } = useKqLanguage();
  const directoryLabel = lang === "en" ? "Neighbourhood places" : "Liste des lieux du quartier";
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
  const placeDirectory = useRef<HTMLDetailsElement>(null);
  const viaPlaceDirectory = useRef(false);
  const labels = useRef(new Map<string, HTMLButtonElement>());
  const headerNode = useRef<HTMLElement>(null);
  const mailboxTrigger = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLElement>(null);
  const bubbleTail = useRef<SVGPathElement>(null);
  const restoringFocus = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const rememberMenu = () => {
    if (!activityOpen) opener.current = headerNode.current?.querySelector<HTMLElement>("[data-placard-menu-trigger]") ?? null;
  };
  const previousActivityOpen = useRef(activityOpen);
  const selectedPlace = VILLAGE_PLACES.find(place => place.id === selected);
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
    setCamera(previous => ({ ...previous, zoom: 1, observe: "korrigans" }));
  };
  const closeMarket = useCallback(() => {
    setMarketOpen(false);
    setKorriganReaction("idle");
    requestAnimationFrame(() => (labels.current.get("korrigans") ?? headerNode.current?.querySelector<HTMLElement>("summary"))?.focus({ preventScroll: true }));
  }, []);
  // Leave the market camera when the village returns to daylight.
  const [previousNight, setPreviousNight] = useState(isNight);
  if (isNight !== previousNight) {
    setPreviousNight(isNight);
    if (camera.observe) setCamera({ ...DEFAULT_CAMERA, reset: camera.reset + 1 });
  }
  const select = useCallback((id: VillagePlaceId, directoryOrigin?: HTMLElement) => {
    if (id === HEMP_FARM_ID && activityOpen) return;
    viaPlaceDirectory.current = !!directoryOrigin;
    opener.current = directoryOrigin ?? labels.current.get(id) ?? null;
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
  const activity = useMemo(() => ({ culture: snapshot?.activeRun === true, market: (snapshot?.readyLotCount ?? 0) > 0, jury: (snapshot?.availableFlowerCount ?? 0) > 0 }), [snapshot]);
  const motionStopped = paused || motion.reduced;
  const toggleMotion = () => { if (motionStopped) { setPaused(false); setMotionOverride(reduced); } else setPaused(true); };
  const closeActivities = useCallback(() => {
    setSelected(null);
    if (selected) requestAnimationFrame(() => {
      const target = labels.current.get(selected);
      const summary = placeDirectory.current?.querySelector<HTMLElement>("summary");
      (target?.dataset.crowded === "true" || viaPlaceDirectory.current ? summary ?? target : target)?.focus({ preventScroll: !unavailable });
      viaPlaceDirectory.current = false;
    });
  }, [selected, unavailable]);
  const openMailbox = useCallback(() => {
    setSelected(null);
    // Return focus to the keyboard-accessible opener when the dialog closes.
    mailboxTrigger.current?.focus({ preventScroll: true });
    mailboxTrigger.current?.click();
  }, []);
  const reset = () => { setSelected(null); setCamera(previous => ({ ...DEFAULT_CAMERA, reset: previous.reset + 1 })); };
  const navigate = (key: PlacardNavKey) => {
    if (navigateGame) { navigateGame(key); return; }
    if (key === "hub") { reset(); return; }
    router.push(key === "collection" ? "/arene/placard?view=shop&tab=collection" : `/arene/placard?view=${key}`);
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
      const summary = placeDirectory.current?.querySelector<HTMLElement>("summary");
      const target = viaPlaceDirectory.current && summary ? summary
        : opener.current?.isConnected && !opener.current.closest("[hidden]") ? opener.current
        : unavailable && selectedPlace ? bubble.current?.querySelector("a") : labels.current.get(selected ?? "warehouse");
      viaPlaceDirectory.current = false;
      opener.current = null;
      restoringFocus.current = selected === HEMP_FARM_ID;
      target?.focus({ preventScroll: !unavailable });
      restoringFocus.current = false;
    }
    previousActivityOpen.current = activityOpen;
  }, [activityOpen, selected, selectedPlace, unavailable]);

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

  const stableHud = !!(unifiedWarehouse && onObjectiveHost && onOpenOverview);
  return <div className={`${styles.root} ${retro.surface}`} data-village-prototype data-kq-skin="estran" data-village-integrated={!!navigateGame || undefined} data-village-stable-hud={stableHud || undefined} data-village-arena-hud={arenaDaily ? true : undefined} data-activity-open={activityOpen || undefined} data-village-building-open={!activityOpen && !!selectedPlace || undefined} onKeyDown={event => {
    if (event.key === "Escape" && !event.defaultPrevented && !(event.target as Element).closest("dialog")) {
      if (activityOpen) { event.stopPropagation(); onCloseActivity?.(); }
      else if (selected) { event.stopPropagation(); closeActivities(); }
    }
  }}>
    <header ref={headerNode} className={styles.header}>
      <h1 className={styles.srOnly} hidden={activityOpen}>Mon quartier</h1>
      <nav className={styles.headerActions} data-kq-palette="choices" aria-label="Commandes du quartier">
        <KqPlacardNavigation unifiedWarehouse={unifiedWarehouse} arenaDaily={arenaDaily} active={activeNav} locationLabel={locationLabel} onNavigate={key => { rememberMenu(); navigate(key); }} onHighlight={highlight} onOpenWorkshop={() => { rememberMenu(); openDestination("/arene/placard?view=workshop&section=processing"); }} drawerOnly keepArenaInMenu={!!onObjectiveHost} contextAction={
          stableHud ? <>
            <button type="button" className={styles.contextCommand} data-village-toolbar-return={activityOpen || undefined} aria-label={activityOpen ? "Quartier : revenir au village 3D" : "Recentrer le Quartier"} onClick={() => activityOpen ? navigate("hub") : reset()}>
              <KqPrintedArt kind="quarter" variant="destination" /><span>Quartier</span>
            </button>
            <button type="button" className={styles.contextCommand} data-village-objective-trigger aria-label="Objectif : ouvrir le bilan de ma partie" onClick={onOpenOverview}>
              <KqEmblem kind="missions" /><span>Objectif</span>
            </button>
          </> : activityOpen && !showActivityReturn ? null : onOpenOverview ? <>{!activityOpen && onObjectiveHost ? <button className={styles.contextCommand} type="button" aria-label="Recentrer le Quartier" onClick={reset}><KqPrintedArt kind="quarter" variant="destination" /><span>Quartier</span></button> : null}<button className={styles.contextCommand} type="button" data-village-toolbar-return={activityOpen || undefined} data-village-objective-trigger={!activityOpen || undefined} aria-label={activityOpen ? "Quartier : revenir au village 3D" : onObjectiveHost ? "Objectif : ouvrir le bilan de ma partie" : "Ouvrir le bilan de ma partie"} onClick={() => { if (activityOpen) onCloseActivity?.(); else navigateWithDraftGuard(onOpenOverview); }}>
            {activityOpen ? <KqPrintedArt kind="quarter" variant="destination" /> : <KqEmblem kind="missions" />}<span>{activityOpen ? "Quartier" : onObjectiveHost ? "Objectif" : "Ma partie"}</span>
          </button></> : <Link className={styles.contextCommand} href="/arene/placard" prefetch={false} aria-label="Retour au quartier"><KqPrintedArt kind="quarter" variant="destination" /><span>Retour au jeu</span></Link>
        } />
        {arenaDaily && <button type="button" className={styles.contextCommand} data-village-arena-daily data-arena-daily-state={arenaDaily.kind} aria-current={activeNav === "competition" ? "page" : undefined} aria-label={`${lang==="en"?"Arena":"Arène"} · ${lang==="en"?(arenaDaily.kind==="open"?"Daily match open":arenaDaily.kind==="deposited"?"Match submitted":arenaDaily.kind==="loading"?"Checking":"Status unavailable"):arenaDailyLabel(arenaDaily)}`} onClick={event=>{if(!activityOpen)opener.current=event.currentTarget;navigate("competition");}}><KqPrintedArt kind="arena" variant="destination"/><span>Arène</span>{(arenaDaily.kind==="open"||arenaDaily.kind==="deposited")&&<span className={styles.dailyDot} data-kq-palette-badge aria-hidden="true">{arenaDaily.kind==="deposited"?"✓":"!"}</span>}</button>}
        {(stableHud || !activityOpen && !selected && !marketOpen) && competitionControl}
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

    <section className={styles.stage} data-village-focus={focusBuilding ?? ""} onFocusCapture={event => {
      if (!activityOpen && event.target instanceof HTMLAnchorElement) opener.current = event.target;
    }} onPointerDownCapture={event => {
      const target = event.target as Element;
      if (placeDirectory.current?.open && !placeDirectory.current.contains(target)) placeDirectory.current.open = false;
      const link = target.closest("a");
      if (link) opener.current = link;
    }} data-village-unavailable={unavailable || undefined} data-clock-pending={awaitingCalendar || undefined} inert={activityOpen} aria-hidden={activityOpen || undefined} aria-label={unavailable ? "Activités du quartier" : "Vue 3D du quartier"}>
      {unavailable ? <div className={styles.notice}><p role="alert">La vue 3D est indisponible. Choisis un bâtiment pour accéder à ses activités.</p><button className={styles.control} type="button" onClick={retryScene}>{lang === "en" ? "Retry 3D" : "Réessayer la 3D"}</button></div>
        : <SceneBoundary key={sceneGeneration} onError={onUnavailable}>
          <Scene calendar={calendar} profile={profile} playerIndoors={activityOpen && (activeNav === "workshop" || activeNav === "game")} selected={selected} onSelect={select} onOpenMailbox={openMailbox} cameraRequest={camera} labelNodes={labels}
            headerNode={headerNode} bubbleNode={bubble} bubbleTail={bubbleTail} onCloseActivities={closeActivities} onReady={onReady} onUnavailable={onUnavailable}
            onOpenGuide={openGuide} korriganReaction={korriganReaction} controlsBlocked={activityOpen || marketOpen} supportOpen={supportOpen} restoreSupportView={restoreSupportView}
            activity={activity} motion={motion} onHover={setHovered} focusBuilding={focusBuilding} keyboardFocus={mailboxFocused ? "mailbox" : focused} reaction={reaction} />
        </SceneBoundary>}
      {!unavailable && (!ready || awaitingCalendar) ? <KqGameLoading className={styles.loading}>Chargement du village…</KqGameLoading> : null}
      <nav className={unavailable ? styles.destinations : styles.labels} data-hide-labels={!unavailable && labelsHidden || undefined} hidden={unavailable && !!selectedPlace} aria-label="Les bâtiments du village">
        {unavailable && !isNight && <button className={styles.control} type="button" data-npc-access="loic"
          aria-label="Ouvrir le tutoriel avec Loïc" aria-haspopup="dialog" onClick={openGuide}>Loïc · Tutoriel</button>}
        {DESTINATIONS.map(place => {
          const support = place.id === HEMP_FARM_ID;
          const direct = support || place.id === "arena";
          const status = villageBuildingStatus(place.id, snapshot);
          return <button type="button" key={place.id} ref={node => { if (node) labels.current.set(place.id, node); else labels.current.delete(place.id); }}
            className={unavailable ? styles.control : styles.label} data-village-building={place.id} data-selected={selected === place.id || undefined} data-highlighted={support && hovered === place.id || undefined} aria-label={place.name} aria-description={status ?? undefined}
            aria-haspopup={support ? "dialog" : undefined}
            aria-expanded={direct ? undefined : selected === place.id} aria-controls={!direct && selected === place.id ? "village-building-activities" : undefined}
            onClick={() => select(place.id)} onPointerEnter={() => setHovered(place.id)} onPointerLeave={() => setHovered(null)}
            onFocus={event => {
              if (event.currentTarget.matches(":focus-visible") && (!support || (!restoringFocus.current && event.currentTarget.dataset.offscreen === "true"))) setFocused(place.id);
            }} onBlur={() => setFocused(null)}>
            <span>{place.name}{status ? <small>{status}</small> : null}</span>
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
          aria-haspopup="dialog" onFocus={event => { if (event.currentTarget.matches(":focus-visible") && !unavailable) focusKorriganMarket(); }}
          onClick={() => { focusKorriganMarket(); setKorriganReaction("invite"); setMarketOpen(true); }}>Marché des korrigans</button>}
      </nav>
      {!unavailable && !isNight && <div className={styles.labels}>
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
        <details ref={placeDirectory} className={styles.placeDirectory} data-village-place-directory onKeyDown={handleMenuKeyDown}>
          <summary className={styles.iconControl} data-village-place-directory-trigger aria-label={directoryLabel} title={directoryLabel}><List size={20} aria-hidden="true" /></summary>
          <div className={styles.placeChoices} role="group" aria-label={directoryLabel}>
            <h2>{lang === "en" ? "Places" : "Les lieux"}</h2>
            {DESTINATIONS.map(place => {
              const status = villageBuildingStatus(place.id, snapshot);
              return <button type="button" className={styles.control} key={place.id} onClick={event => {
                const origin = placeDirectory.current?.querySelector<HTMLElement>("summary");
                closeVillageMenu(event.currentTarget);
                select(place.id, origin ?? undefined);
              }}><span>{place.name}{status ? <small>{status}</small> : null}</span></button>;
            })}
            <button type="button" className={styles.control} onClick={event => { closeVillageMenu(event.currentTarget); openMailbox(); }}>Courrier</button>
            {isNight ? <button type="button" className={styles.control} onClick={event => { closeVillageMenu(event.currentTarget); focusKorriganMarket(); setKorriganReaction("invite"); setMarketOpen(true); }}>Marché des korrigans</button>
              : <button type="button" className={styles.control} onClick={event => { closeVillageMenu(event.currentTarget); openGuide(); }}>Loïc · Tutoriel</button>}
          </div>
        </details>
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
        {!unavailable ? <svg className={styles.bubbleTail} data-village-bubble-tail aria-hidden="true"><path ref={bubbleTail} /></svg> : null}
        <VillageActivities key={selectedPlace.id} id={selectedPlace.id} name={selectedPlace.name} nodeRef={bubble} fallback={unavailable} onClose={closeActivities} snapshot={snapshot} onNavigate={onNavigateHref} />
      </> : null}
    </section>
    {onObjectiveHost && <div ref={onObjectiveHost} className={styles.objectiveSlot} hidden={activityOpen || !!selected || marketOpen} />}
    {marketOpen && !activityOpen && <KorriganMarket isNight={isNight} onClose={closeMarket} onReaction={setKorriganReaction}
      onOpenStock={() => openDestination("/arene/placard?view=harvests&section=storage")} />}
    <VillageOutdoorContext.Provider value={calendar}><VillageNightContext.Provider value={isNight}>{children}</VillageNightContext.Provider></VillageOutdoorContext.Provider>
    <span className={styles.srOnly} role="status">{selectedPlace ? `${selectedPlace.name} sélectionné. ${selectedPlace.description}` : unavailable ? null : ready ? "Village 3D prêt. Choisis un bâtiment dans le village ou avec la touche Tab." : "Chargement du village."}</span>
  </div>;
}
