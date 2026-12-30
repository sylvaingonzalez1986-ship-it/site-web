"use client";

import { KQ_BANK_INVOICES_HREF } from "@/lib/kanab-quest-bank-navigation";
import { KqGameLoading } from "../KqGameLoading";
import { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronDown, DoorOpen, Minus, Pause, Play, Plus, RotateCcw, RotateCw, Scan } from "lucide-react";
import { isPostHarvestRoom, type IsometricBuilding } from "@/lib/kanab-quest-world-mode";
import type { KqPostHarvestRoomView } from "@/lib/kanab-quest-post-harvest-room";
import { useKqTutorialApi } from "../KqTutorialApiContext";
import { KqFarmRoomSwitch } from "../KqFarmRoomSwitch";
import { KqPrintedArt } from "../KqPrintedArt";
import { useKqLanguage } from "../KqLanguage";
import { PORT_ART, portName } from "./village-port";
import { VILLAGE_PLACES } from "./village-layout";
import { KqChapterHeading } from "../KqChapterHeading";
import { createInteriorRoom } from "./interior-rooms";
import type { createBuildingIsometricRenderer } from "./building-isometric-renderer";
import styles from "./BuildingRoom.module.css";
import { VillageNightContext, VillageOutdoorContext } from "./VillageNightContext";

const ROOM_DESCRIPTIONS: Record<IsometricBuilding, string> = {
  drying: "Le séchoir et son panneau de pilotage.",
  storage: "La salle de stockage et son panneau de pilotage.",
  bank: "Le banquier reçoit les demandes de prêt. Une tirelire cochon repose sur son bureau, un panneau CAC 40 est accroché au mur et un ordinateur affiche le signe Bitcoin.",
  office: "Le personnel dispose d’un bureau, d’un plan de travail et d’un panneau de recrutement. Le comptable tient son registre près de la machine à calculer.",
  market: "Boutique à l’avant, camionnette et garage à l’arrière, comptoir, studio, collections et communication. Chaque objet ouvre son activité.",
  missions: "Deux tableaux à toit de bois présentent les défis et les missions de la communauté. Loïc accueille le joueur près du coffre aux packs.",
  arena: "Sous les fanions et les lanternes du kiosque, le juge examine trois bocaux sur une nappe rayée. La caisse de Fleurs se trouve à droite de l’estrade.",
  shop: "Dans la Capitainerie, Loïc reçoit au comptoir des albums. Une carte du village, une bouée, des cordages et les packs complètent le bureau.",
};
// Visiting the bank is not a recommendation to borrow or invest.
const ROOM_FIRST_ACTION: Partial<Record<IsometricBuilding, { object: string; label?: string }>> = {
  drying: { object: "drying-controls" },
  storage: { object: "storage-controls" },
  office: { object: "team", label: "Voir mon équipe" },
  // Commerce exposes all six stations immediately on narrow screens.
  missions: { object: "missions" },
  arena: { object: "jury" },
  shop: { object: "collection" },
};
const HARBOUR_DESTINATIONS = ["warehouse", "market", "collection", "missions"] as const;
const VILLAGE_HREF = "/arene/placard?view=hub";

export default function BuildingRoom({ id, onNavigate }: { id: IsometricBuilding; onNavigate: (href: string) => void }) {
  const { lang } = useKqLanguage();
  const harbour = id === "shop";
  const night = useContext(VillageNightContext);
  const outdoors = useContext(VillageOutdoorContext);
  const outdoorRef = useRef(outdoors);
  useEffect(() => {
    outdoorRef.current = outdoors;
    runtime.current?.setOutside(outdoors);
  }, [outdoors]);
  const api = useKqTutorialApi();
  const postHarvestKind = isPostHarvestRoom(id) ? id : null;
  const [inventory, setInventory] = useState<KqPostHarvestRoomView | "unavailable" | null>(null);
  useEffect(() => {
    if (!postHarvestKind) return;
    const controller = new AbortController();
    void api.request(`/api/arena/placard/warehouse?layout=${postHarvestKind}`, { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error("Matériel indisponible");
      const data = await response.json() as KqPostHarvestRoomView;
      if (data.kind !== postHarvestKind || !Array.isArray(data.zones)) throw new Error("Réponse incomplète");
      if (!controller.signal.aborted) setInventory(data);
    }).catch(() => { if (!controller.signal.aborted) setInventory("unavailable"); });
    return () => controller.abort();
  }, [api, postHarvestKind]);
  const equipment = inventory !== "unavailable" && inventory?.kind === postHarvestKind ? inventory : null;
  const room = useMemo(() => createInteriorRoom(id, null, equipment), [id, equipment]);
  const destinations = useMemo(() => room.objects.flatMap(object => object.href
    ? [{ ...object, href: `${object.href}&fromRoom=${id}` }] : []), [room, id]);
  const firstAction = ROOM_FIRST_ACTION[id];
  const primary = destinations.find(object => object.id === firstAction?.object);
  const related = destinations.filter(object => object !== primary);
  const relatedId = useId();
  const [relatedOpen, setRelatedOpen] = useState(false);
  const entry = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const runtime = useRef<ReturnType<typeof createBuildingIsometricRenderer> | null>(null);
  const [paused, setPaused] = useState(false);
  const [sceneView, setSceneView] = useState({ angle: 0, zoom: 1 });
  const sceneViewRef = useRef(sceneView);
  const changeSceneView = (angle: number, zoom: number) => {
    const next = { angle: ((angle % 360) + 360) % 360, zoom: Math.min(1.35, Math.max(.85, Math.round(zoom * 100) / 100)) };
    sceneViewRef.current = next;
    setSceneView(next);
    runtime.current?.setView(next.angle, next.zoom);
  };
  const playback = useRef(true);
  const nightRef = useRef(night);
  useEffect(() => {
    nightRef.current = night;
    runtime.current?.setNight(night);
  }, [night]);
  useEffect(() => {
    playback.current = !paused;
    runtime.current?.setMotion(!paused);
  }, [paused]);

  useEffect(() => {
    if (!entry.current?.contains(document.activeElement)) entry.current?.focus({ preventScroll: true });
    const node = canvas.current;
    if (!node) return;
    let mounted = true;
    const section = entry.current;
    let highlighted: HTMLElement | null = null;
    const highlight = (id: string | null) => {
      if (!section) return;
      section.dataset.roomHighlight = id ?? "";
      highlighted?.removeAttribute("data-highlighted");
      highlighted = id ? section.querySelector(`[data-building-object="${CSS.escape(id)}"]`) : null;
      highlighted?.setAttribute("data-highlighted", "");
    };
    const hover = (objectId: string | null) => {
      if (section) section.dataset.roomHover = objectId ?? "";
      if (id !== "market") highlight(objectId);
    };
    const unavailable = () => { node.dataset.live = "false"; hover(null); highlight(null); };
    void import("./building-isometric-renderer").then(({ createBuildingIsometricRenderer }) => {
      if (!mounted) return;
      runtime.current = createBuildingIsometricRenderer(node, room, {
        ready: () => { node.dataset.live = "true"; },
        unavailable,
        hover,
        highlight: id === "market" ? highlight : undefined,
        choose: objectId => {
          const href = objectId === "exit" ? VILLAGE_HREF : destinations.find(object => object.id === objectId)?.href;
          if (href) onNavigate(href);
        },
      });
      runtime.current.setMotion(playback.current);
      runtime.current.setView(sceneViewRef.current.angle, sceneViewRef.current.zoom);
      runtime.current.setNight(nightRef.current);
      runtime.current.setOutside(outdoorRef.current);
      runtime.current.setFocus(section?.querySelector<HTMLElement>("a:focus-visible")?.dataset.buildingObject ?? null);
    }).catch(() => { if (mounted) unavailable(); });
    return () => { mounted = false; runtime.current?.dispose(); runtime.current = null; unavailable(); };
  }, [id, room, destinations, onNavigate]);

  const focusStation = (objectId: string | null) => {
    runtime.current?.setFocus(objectId);
    // The accessible links are also the fallback controls. The poster uses the
    // same geometry captured with the matching station lit, rather than a marker.
    if (id !== "market" || canvas.current?.dataset.live === "true" || !entry.current) return;
    entry.current.dataset.roomHighlight = objectId ?? "";
    entry.current.querySelector("[data-highlighted]")?.removeAttribute("data-highlighted");
    if (objectId) entry.current.querySelector(`[data-building-object="${CSS.escape(objectId)}"]`)?.setAttribute("data-highlighted", "");
  };
  const renderSign = (object: (typeof destinations)[number], emphasis?: string) =>
    <a className={styles.sign} key={object.id} href={object.href} data-building-object={object.id} data-room-primary={emphasis !== undefined || undefined}
      onFocus={() => focusStation(object.id)} onBlur={() => focusStation(null)}
      onPointerEnter={event => { if (event.pointerType === "mouse") focusStation(object.id); }}
      onPointerLeave={event => { if (!event.currentTarget.matches(":focus-visible")) focusStation(null); }}
      onPointerDown={() => { if (id === "market") focusStation(object.id); runtime.current?.activate(object.id); }}
      onKeyDown={event => { if (event.key === "Enter") runtime.current?.activate(object.id); }}>
      <span><strong>{emphasis ?? object.label}</strong>{object.detail && <small>{object.detail}</small>}</span><ArrowRight size={18} aria-hidden="true" />
    </a>;

  return <section ref={entry} tabIndex={-1} aria-labelledby="building-room-title" data-building-room={id} className={styles.room}>
    <KqChapterHeading title={harbour ? portName("shop", lang) : room.name} titleId="building-room-title" level={1} />
    {postHarvestKind && <KqFarmRoomSwitch current={postHarvestKind} />}
    <div className={styles.layout}>
      <nav aria-label={`Activités · ${room.name}`} className={styles.signs}>
        {harbour && <h2 className={styles.harbourSection}>Cartes et packs</h2>}
        {primary && renderSign(primary, firstAction?.label ?? primary.label)}
        {id === "bank" && <a className={styles.sign} href={KQ_BANK_INVOICES_HREF} data-bank-invoices>
          <span><strong>Mes factures</strong><small>Factures et solde disponible</small></span><ArrowRight size={18} aria-hidden="true" />
        </a>}
        {!harbour && primary && related.length > 0 && <button type="button" className={styles.disclosure} data-room-more
          aria-expanded={relatedOpen} aria-controls={relatedId} onClick={() => setRelatedOpen(open => !open)}>
          {postHarvestKind ? "Équipements installés" : "Autres actions"} ({related.length}) <ChevronDown size={17} aria-hidden="true" />
        </button>}
        <div id={relatedId} className={styles.related} data-collapsible={!harbour && !!primary || undefined} data-open={relatedOpen || undefined}>
          {related.map(object => renderSign(object))}
        </div>
        {postHarvestKind && (inventory !== "unavailable" && !equipment ? <KqGameLoading className={styles.roomStatus}>Chargement du matériel…</KqGameLoading> : <p className={styles.roomStatus} role="status">{inventory === "unavailable" ? "Le matériel n’a pas pu être chargé."
          : !equipment || equipment.capacityGrams === null ? "Salle non aménagée."
          : equipment.legacy ? `${equipment.capacityGrams.toLocaleString("fr-FR")} g de capacité historique · aucun emplacement enregistré`
          : `${equipment.zones.length} poste${equipment.zones.length > 1 ? "s" : ""} · ${equipment.capacityGrams.toLocaleString("fr-FR")} g de capacité`}</p>)}
        {harbour && <details className={styles.harbourRoutes} data-harbour-routes>
          <summary>Se repérer dans le village <ChevronDown size={17} aria-hidden="true" /></summary>
          <div className={styles.harbourRouteGrid}>{HARBOUR_DESTINATIONS.map(placeId => {
            const place = VILLAGE_PLACES.find(item => item.id === placeId)!;
            return <a className={styles.sign} key={placeId} href={place.href} data-harbour-destination={placeId}>
              <KqPrintedArt kind={PORT_ART[placeId]} variant="destination" />
              <span>{portName(placeId, lang)}</span><ArrowRight size={17} aria-hidden="true" />
            </a>;
          })}</div>
        </details>}
        <div className={styles.utility}>
          <a className={styles.exit} href={VILLAGE_HREF}><DoorOpen size={18} aria-hidden="true" /> Sortir au village</a>
          <button type="button" className={`${styles.exit} ${styles.motion}`} aria-pressed={paused} onClick={() => setPaused(value => !value)}>
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />} Pause des animations
          </button>
        </div>
      </nav>
      <div className={styles.scene}>
      <div className={styles.stage} role="img" aria-label={night ? `${room.name} · le comptoir de nuit` : ROOM_DESCRIPTIONS[id]}>
        {!isPostHarvestRoom(id) && <div className={styles.poster} style={{ backgroundImage: `url("/placard/building-rooms/${id === "market" ? "market-commerce-overview" : id + (night ? "-night" : "")}.webp")` }} />}
        <canvas ref={canvas} aria-hidden="true" data-live="false" />
      </div>
      {id === "market" && <p className={styles.sceneFallback}>Vue de secours · illustration de jour. Les six espaces restent accessibles par leurs boutons.</p>}
      {id === "market" && <div className={styles.sceneControls} role="group" aria-label="Commandes de la scène 3D">
        <button type="button" className={styles.exit} aria-label="Faire pivoter à gauche" onClick={() => changeSceneView(sceneView.angle - 45, sceneView.zoom)}><RotateCcw size={17} aria-hidden="true" /></button>
        <button type="button" className={styles.exit} aria-label="Faire pivoter à droite" onClick={() => changeSceneView(sceneView.angle + 45, sceneView.zoom)}><RotateCw size={17} aria-hidden="true" /></button>
        <span className={styles.sceneView} aria-live="polite">{sceneView.angle}° · {Math.round(sceneView.zoom * 100)} %</span>
        <button type="button" className={styles.exit} aria-label="Réduire le zoom" disabled={sceneView.zoom <= .85} onClick={() => changeSceneView(sceneView.angle, sceneView.zoom - .15)}><Minus size={17} aria-hidden="true" /></button>
        <button type="button" className={styles.exit} aria-label="Agrandir le zoom" disabled={sceneView.zoom >= 1.35} onClick={() => changeSceneView(sceneView.angle, sceneView.zoom + .15)}><Plus size={17} aria-hidden="true" /></button>
        <button type="button" className={styles.exit} aria-label="Recentrer la scène" onClick={() => changeSceneView(0, 1)}><Scan size={17} aria-hidden="true" /></button>
      </div>}
      </div>
    </div>
  </section>;
}
