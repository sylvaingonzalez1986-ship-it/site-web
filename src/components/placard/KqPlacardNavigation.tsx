"use client";

import { arenaDailyLabel, type ArenaDaily } from "@/lib/kq-arena-daily";
import { KqLanguageSwitch, useKqLanguage } from "@/components/placard/KqLanguage";
import { KqCut, KqEmblem } from "./KqEmblem";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "@/components/navigation/NavigationLink";
import { useRouter } from "@/components/navigation/NavigationFeedback";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useOverlayHistory } from "@/hooks/useOverlayHistory";
import { navigateWithDraftGuard } from "@/lib/navigation-guard";
import { navigateAfterOverlays } from "@/lib/overlay-history";
import { ArenaLearningLauncher } from "../contest/ArenaLearningLauncher";
import { KqPrintedArt, type KqPrintedArtKind } from "./KqPrintedArt";
import { KqVillageArt } from "./world/KqVillageArt";
import styles from "./PlacardPlayerShell.module.css";

const destinations = {
  hub: { label: "Mon quartier", short: "Quartier", building: null },
  game: { label: "Culture", short: "Culture", building: "warehouse" },
  harvests: { label: "Mes récoltes", short: "Récoltes", building: "warehouse" },
  workshop: { label: "Entrepôt", short: "Entrepôt", building: "warehouse" },
  market: { label: "Commerce", short: "Commerce", building: "market" },
  treasury: { label: "Banque", short: "Banque", building: "bank" },
  staff: { label: "Équipe", short: "Équipe", building: "office" },
  social: { label: "Réseaux", short: "Réseaux", building: "market" },
  missions: { label: "Missions", short: "Missions", building: "missions" },
  arena: { label: "Jury", short: "Jury", building: null },
  competition: { label: "Arène", short: "Arène", building: "collection" },
  school: { label: "École", short: "École", building: "arena" },
  shop: { label: "Capitainerie", short: "Capitainerie", building: "shop" },
} as const;
type DestinationKey = keyof typeof destinations;
const destinationArt: Partial<Record<DestinationKey, KqPrintedArtKind>> = {
  hub: "quarter", harvests: "harvest", workshop: "warehouse", market: "commerce",
  treasury: "accounts", staff: "staff", social: "social", missions: "missions",
  school: "school", shop: "harbour-sign", arena: "achievements", competition: "arena",
};
const destinationDetail: Partial<Record<DestinationKey, string>> = {
  shop: "Cartes et packs", arena: "Récoltes", competition: "Table de dés", school: "Encyclopédie",
};
export type PlacardNavKey = DestinationKey | "collection";
export type KqVillageMenuAction = { id: string; label: string; art: KqPrintedArtKind; run: () => void };

const activityGroups = [
  { label: "Produire et vendre", keys: ["game", "harvests", "workshop", "market"] },
  { label: "Gérer ma partie", keys: ["treasury", "staff", "social", "missions"] },
  { label: "Apprendre et jouer", keys: ["school", "shop", "competition", "arena"] },
] as const;
const mainChoices = ["workshop", "harvests", "market", "staff", "missions", "shop"] as const;
const directLabels: Partial<Record<DestinationKey, readonly [string, string]>> = {
  workshop: ["Cultures", "Crops"], harvests: ["Mes lots", "My lots"], market: ["Commerce", "Sales"],
  staff: ["Équipe", "Team"], missions: ["Missions", "Missions"], shop: ["Cartes", "Cards"],
};
const mobileKeys = ["hub", "game", "harvests", "market"] as const;
const arenaHref = "/arene";

export function KqPlacardNavigation({ active, locationLabel, onNavigate, onHighlight, unavailable, localNavigation = false, showLearning = true, drawerOnly = false, contextAction, keepArenaInMenu = false, unifiedWarehouse = false, onOpenWorkshop, onOpenPostHarvest, arenaDaily, villageActions }: {
  active: PlacardNavKey;
  arenaDaily?: ArenaDaily;
  locationLabel?: string;
  onNavigate: (key: PlacardNavKey) => void;
  onHighlight: (building: string | null, menuTarget?: boolean) => void;
  unavailable?: Partial<Record<PlacardNavKey, string>>;
  localNavigation?: boolean;
  showLearning?: boolean;
  drawerOnly?: boolean;
  contextAction?: ReactNode;
  keepArenaInMenu?: boolean;
  unifiedWarehouse?: boolean;
  onOpenWorkshop?: () => void;
  onOpenPostHarvest?: (room: "drying" | "storage") => void;
  villageActions?: readonly KqVillageMenuAction[];
}) {
  const router = useRouter();
  const {t,lang}=useKqLanguage();
  const drawerId = useId();
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const shortcuts = drawerOnly && unifiedWarehouse && !localNavigation;
  const moreId = useId();
  const currentKey = active === "collection" ? "shop" : active;
  const atelierActive = currentKey === "workshop" && locationLabel === "L’Atelier";
  const currentLabel = locationLabel ?? destinations[currentKey].short;
  const history = useOverlayHistory(open, () => {
    drawer.current?.close();
    setOpen(false);
    setMore(false);
    onHighlight(null);
    if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true });
  });
  const closeMenu = history.close;
  useBodyScrollLock(open);
  useEffect(() => {
    if (drawerOnly) return;
    const media = window.matchMedia("(min-width: 1001px)");
    const closeOnDesktop = () => { if (media.matches && drawer.current?.open) closeMenu(); };
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, [closeMenu, drawerOnly]);

  function navigate(key: DestinationKey) {
    if (unavailable?.[key]) return;
    if (open && localNavigation) {
      // Moving within a lesson keeps its containing dialog and its history entry.
      history.close();
      onNavigate(key);
    } else if (open) history.navigate(() => onNavigate(key));
    else onNavigate(key);
  }

  function arenaLink(compact = false) {
    return <Link href={arenaHref} prefetch={false} className={styles.arenaReturn} data-compact={compact || undefined} aria-label="Retour à l’accueil du jeu" onNavigate={event => {
      event.preventDefault();
      const leave = () => navigateWithDraftGuard(() => navigateAfterOverlays(() => router.push(arenaHref)));
      if (open && !localNavigation) history.navigate(leave);
      else leave();
    }}>
      <KqPrintedArt kind="arena" variant="destination" className={styles.commandArt} />
      {compact ? <><span className={styles.fullReturn}>Retour à l’accueil du jeu</span><span className={styles.shortReturn}>Accueil</span></> : <span>Retour à l’accueil du jeu</span>}
    </Link>;
  }

  function menuTrigger(quick = false) {
    return <button type="button" className={styles.menuTrigger} data-placard-menu-trigger ref={trigger} aria-haspopup="dialog" aria-label={quick ? "Plus d’activités" : "Ouvrir le menu du quartier"} aria-describedby={`${drawerId}-trigger-location`} aria-expanded={open} aria-controls={drawerId}
      onClick={() => {
        drawer.current?.showModal();
        drawer.current?.querySelector<HTMLElement>("[data-shortcuts]")?.scrollTo(0, 0);
        setOpen(true);
      }}>
      <KqVillageArt kind="menu-compass" className={styles.commandArt} />
      <span>{quick ? "Plus" : "Menu"}</span>
      <span id={`${drawerId}-trigger-location`} hidden>Rubrique actuelle · {currentLabel}</span>
    </button>;
  }

  function destination(key: DestinationKey, quick = false) {
    const item = destinations[key];
    const art = destinationArt[key];
    const reason = unavailable?.[key];
    const direct = shortcuts ? directLabels[key]?.[lang === "en" ? 1 : 0] : undefined;
    const detail = direct && key === "shop" ? (lang === "en" ? "Harbour office" : "Capitainerie")
      : direct && key === "staff" ? (lang === "en" ? "Accounts" : "Comptes")
      : !quick && (key === "competition" && arenaDaily ? t(arenaDailyLabel(arenaDaily)) : destinationDetail[key]);
    const current = currentKey === key && !(key === "workshop" && ((onOpenWorkshop && atelierActive) || (onOpenPostHarvest && (locationLabel === "Le Séchoir" || locationLabel === "Le Stockage"))));
    return <button type="button" key={key} className={styles.navDestination} data-placard-nav={key}
      aria-current={current ? "page" : undefined} disabled={!!reason} title={reason}
      aria-label={reason ? `${item.label} · ${reason}` : undefined} data-placard-unavailable={reason ? true : undefined}
      onClick={() => navigate(key)} onMouseEnter={() => onHighlight(item.building, true)} onMouseLeave={() => onHighlight(null)}
      onFocus={() => onHighlight(item.building, true)} onBlur={() => onHighlight(null)}>
      {art ? <KqPrintedArt kind={art} variant={key === "arena" ? "menu" : "destination"} className={styles.navArt} /> : <KqEmblem kind={key === "competition" ? "arena" : key} className={styles.navArt} />}
      <span className={styles.navLabel}>{direct ?? (key === "competition" && arenaDaily && !quick ? t("Arène du jour") : quick ? item.short : item.label)}{detail && <small>{detail}</small>}</span>
      {current ? <KqCut kind="tick" className={styles.navState} size={16} />
        : reason ? <KqCut kind="lock" className={styles.navState} size={14} /> : null}
    </button>;
  }

  const warehouseExtras = <>
        {onOpenWorkshop ? <button type="button" className={styles.navDestination} data-placard-nav-workshop
          aria-current={atelierActive ? "page" : undefined}
          onClick={() => { if (open) history.navigate(onOpenWorkshop); else onOpenWorkshop(); }}>
          <KqPrintedArt kind="help-workshop" variant="destination" className={styles.navArt} /><span className={styles.navLabel}>Atelier</span>
          {atelierActive && <KqCut kind="tick" className={styles.navState} size={16} />}
        </button> : null}
        {onOpenPostHarvest && (["drying", "storage"] as const).map(room => {
          const label = room === "drying" ? "Le Séchoir" : "Le Stockage";
          const current = locationLabel === label;
          const enter = () => onOpenPostHarvest(room);
          return <button key={room} type="button" className={styles.navDestination} data-placard-nav-postharvest={room}
            aria-current={current ? "page" : undefined} onClick={() => { if (open) history.navigate(enter); else enter(); }}>
            <KqEmblem kind={room} className={styles.navArt} /><span className={styles.navLabel}>{label}</span>
            {current && <KqCut kind="tick" className={styles.navState} size={16} />}
          </button>;
        })}
  </>;
  const directory = (mobile = false) => <div className={styles.directoryBody} data-shortcuts={shortcuts || undefined}>
    {shortcuts ? <>
      <nav className={styles.directGrid} data-kq-palette="choices" data-quick-activities aria-label={lang === "en" ? "My activities" : "Mes activités"}>
        {mainChoices.map(key => destination(key))}
      </nav>
      <button type="button" className={styles.otherTrigger} aria-controls={moreId} aria-expanded={more} data-more-activities
        onClick={() => setMore(value => !value)}>
        {lang === "en" ? (more ? "Show fewer activities" : "Other activities") : (more ? "Voir moins" : "Autres activités")}
        <span aria-hidden="true">{more ? "−" : "+"}</span>
      </button>
      <nav id={moreId} hidden={!more} className={styles.directGrid} data-kq-palette="choices" aria-label={lang === "en" ? "Other activities" : "Autres activités"}>
        <div data-arena-daily-destination={arenaDaily ? true : undefined}>{destination("competition")}</div>
        {destination("hub")}
        {warehouseExtras}
        {destination("treasury")}
        {destination("social")}
        {destination("school")}
      </nav>
    </> : <nav aria-label={mobile ? "Toutes les activités de Kanab Quest" : "Navigation de Kanab Quest"}>
      {arenaDaily && !localNavigation && <div data-arena-daily-destination className={styles.dailyDestination} data-kq-palette="choices">{destination("competition")}</div>}
      {destination("hub")}
      {activityGroups.map(group => <div className={styles.navGroup} data-kq-palette="choices" role="group" aria-label={group.label} key={group.label}>
        <p className={styles.navGroupLabel}>{group.label}</p>
        {group.keys.filter(key => (key !== "arena" || !localNavigation && !unifiedWarehouse) && (!unifiedWarehouse || key !== "game") && !(arenaDaily && !localNavigation && key === "competition")).map(key => destination(key))}
        {group.keys.some(key => key === "workshop") && warehouseExtras}
      </div>)}
    </nav>}
    {unavailable && [...new Set(Object.values(unavailable))].map(reason => <p key={reason} className={styles.availabilityNote}><KqCut kind="lock" size={13} />{reason}</p>)}
    {villageActions?.length ? <details className={styles.villageDirectory} data-village-menu-directory>
      <summary className={styles.navDestination} data-village-menu-directory-trigger>
        <KqPrintedArt kind="quarter" variant="destination" className={styles.navArt} />
        <span className={styles.navLabel}>{lang === "en" ? "Visit the harbour" : "Visiter les lieux du port"}</span>
      </summary>
      <div className={styles.villageVisitGrid}>
        {villageActions.map(action => <button key={action.id} type="button" className={styles.navDestination}
          data-village-menu-visit={action.id} onClick={() => { if (open) history.navigate(action.run); else action.run(); }}>
          <KqPrintedArt kind={action.art} variant="destination" className={styles.navArt} />
          <span className={styles.navLabel}>{action.label}</span>
        </button>)}
      </div>
    </details> : null}
    {!localNavigation && showLearning && <div className={styles.learningEntry} data-placard-learning-entry><ArenaLearningLauncher className={styles.learningButton} illustration={<KqPrintedArt kind="field-guide" variant="destination" className={styles.commandArt} />} /></div>}
  </div>;

  return <>
    {drawerOnly ? <>{menuTrigger()}{contextAction}{!keepArenaInMenu && arenaLink(true)}</> : <>
      <aside className={styles.sidebar}>
        <div className={styles.drawerHeader}><h2>Destinations</h2><KqLanguageSwitch /></div>
        {directory()}
        <div className={styles.navFooter}>{arenaLink()}</div>
      </aside>
      <nav className={styles.mobileNav} data-kq-palette="choices" aria-label="Accès rapides de Kanab Quest">
        {mobileKeys.map(key => destination(unifiedWarehouse && key === "game" ? "workshop" : key, true))}{menuTrigger(true)}{arenaLink(true)}
      </nav>
    </>}
    <dialog ref={drawer} id={drawerId} className={styles.navDrawer} data-drawer-only={drawerOnly || undefined} aria-label="Menu de Kanab Quest" aria-describedby={locationLabel ? `${drawerId}-location` : undefined}
      onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}
      onCancel={event => { if (event.target === event.currentTarget) { event.preventDefault(); event.stopPropagation(); closeMenu(); } }}
      onClick={event => { if (event.target === event.currentTarget) closeMenu(); }}>
      <div className={styles.drawerSheet} data-kq-skin="estran">
        <header className={styles.drawerHeader}>
          <div>
            <h2>Destinations</h2>
            {locationLabel ? <p id={`${drawerId}-location`} className={styles.drawerLocation}>Ici : {locationLabel}</p> : null}
          </div>
          <KqLanguageSwitch />
          <button className={styles.drawerClose} type="button" aria-label="Fermer le menu" onClick={closeMenu}><KqCut kind="close" size={21} /></button>
        </header>
        {directory(true)}
        <div className={styles.navFooter}>{arenaLink()}</div>
      </div>
    </dialog>
  </>;
}
