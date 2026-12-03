"use client";

import { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronDown, DoorOpen, Pause, Play } from "lucide-react";
import type { IsometricBuilding } from "@/lib/kanab-quest-world-mode";
import { KqChapterHeading } from "../KqChapterHeading";
import { createInteriorRoom } from "./interior-rooms";
import type { createBuildingIsometricRenderer } from "./building-isometric-renderer";
import styles from "./BuildingRoom.module.css";
import { VillageNightContext, VillageOutdoorContext } from "./VillageNightContext";

const ROOM_DESCRIPTIONS: Record<IsometricBuilding, string> = {
  bank: "Le banquier reçoit les demandes de prêt. Une tirelire cochon repose sur son bureau, un panneau CAC 40 est accroché au mur et un ordinateur affiche le signe Bitcoin.",
  office: "Le personnel dispose d’un bureau, d’un plan de travail et d’un panneau de recrutement. Le comptable tient son registre près de la machine à calculer.",
  market: "Entre les herbes suspendues et les rayonnages de bocaux, Loïc prépare un colis. La réserve et le bureau de vente bordent son comptoir.",
  missions: "Deux tableaux à toit de bois présentent les défis et les missions de la communauté. Loïc accueille le joueur près du coffre aux packs.",
  arena: "Sous les fanions et les lanternes du kiosque, le juge examine trois bocaux sur une nappe rayée. La caisse de Fleurs se trouve à droite de l’estrade.",
  shop: "Dans la boutique de Loïc, les packs et l’album ouvert entourent le comptoir, sous la fenêtre en arcade et le drapeau breton.",
};
// Visiting the bank is not a recommendation to borrow or invest.
const ROOM_FIRST_ACTION: Partial<Record<IsometricBuilding, { object: string; label?: string }>> = {
  office: { object: "team", label: "Voir mon équipe" },
  market: { object: "sales" },
  missions: { object: "missions" },
  arena: { object: "jury" },
  shop: { object: "collection" },
};
const VILLAGE_HREF = "/arene/placard?view=hub";

export default function BuildingRoom({ id, onNavigate }: { id: IsometricBuilding; onNavigate: (href: string) => void }) {
  const night = useContext(VillageNightContext);
  const outdoors = useContext(VillageOutdoorContext);
  const outdoorRef = useRef(outdoors);
  useEffect(() => {
    outdoorRef.current = outdoors;
    runtime.current?.setOutside(outdoors);
  }, [outdoors]);
  const room = useMemo(() => createInteriorRoom(id), [id]);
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
    entry.current?.focus({ preventScroll: true });
    const node = canvas.current;
    if (!node) return;
    let mounted = true;
    const section = entry.current;
    let highlighted: HTMLElement | null = null;
    const hover = (id: string | null) => {
      if (!section) return;
      section.dataset.roomHover = id ?? "";
      highlighted?.removeAttribute("data-highlighted");
      highlighted = id ? section.querySelector(`[data-building-object="${id}"]`) : null;
      highlighted?.setAttribute("data-highlighted", "");
    };
    const unavailable = () => { node.dataset.live = "false"; hover(null); };
    void import("./building-isometric-renderer").then(({ createBuildingIsometricRenderer }) => {
      if (!mounted) return;
      runtime.current = createBuildingIsometricRenderer(node, room, {
        ready: () => { node.dataset.live = "true"; },
        unavailable,
        hover,
        choose: objectId => {
          const href = objectId === "exit" ? VILLAGE_HREF : destinations.find(object => object.id === objectId)?.href;
          if (href) onNavigate(href);
        },
      });
      runtime.current.setMotion(playback.current);
      runtime.current.setNight(nightRef.current);
      runtime.current.setOutside(outdoorRef.current);
      runtime.current.setFocus(section?.querySelector<HTMLElement>("a:focus-visible")?.dataset.buildingObject ?? null);
    }).catch(() => { if (mounted) unavailable(); });
    return () => { mounted = false; runtime.current?.dispose(); runtime.current = null; unavailable(); };
  }, [room, destinations, onNavigate]);

  const renderSign = (object: (typeof destinations)[number], emphasis?: string) =>
    <a className={styles.sign} key={object.id} href={object.href} data-building-object={object.id} data-room-primary={emphasis !== undefined || undefined}
      onFocus={() => runtime.current?.setFocus(object.id)} onBlur={() => runtime.current?.setFocus(null)}
      onPointerEnter={event => { if (event.pointerType === "mouse") runtime.current?.setFocus(object.id); }}
      onPointerLeave={event => { if (!event.currentTarget.matches(":focus-visible")) runtime.current?.setFocus(null); }}
      onPointerDown={() => runtime.current?.activate(object.id)}
      onKeyDown={event => { if (event.key === "Enter") runtime.current?.activate(object.id); }}>
      <span><strong>{emphasis ?? object.label}</strong>{object.detail && <small>{object.detail}</small>}</span><ArrowRight size={18} aria-hidden="true" />
    </a>;

  return <section ref={entry} tabIndex={-1} aria-labelledby="building-room-title" data-building-room={id} className={styles.room}>
    <KqChapterHeading title={room.name} titleId="building-room-title" level={1} />
    <div className={styles.layout}>
      <nav aria-label={`Activités · ${room.name}`} className={styles.signs}>
        {primary && renderSign(primary, firstAction?.label ?? primary.label)}
        {primary && related.length > 0 && <button type="button" className={styles.disclosure} data-room-more
          aria-expanded={relatedOpen} aria-controls={relatedId} onClick={() => setRelatedOpen(open => !open)}>
          Autres actions ({related.length}) <ChevronDown size={17} aria-hidden="true" />
        </button>}
        <div id={relatedId} className={styles.related} data-collapsible={!!primary || undefined} data-open={relatedOpen || undefined}>
          {related.map(object => renderSign(object))}
        </div>
        <div className={styles.utility}>
          <a className={styles.exit} href={VILLAGE_HREF}><DoorOpen size={18} aria-hidden="true" /> Sortir au village</a>
          <button type="button" className={`${styles.exit} ${styles.motion}`} aria-pressed={paused} onClick={() => setPaused(value => !value)}>
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />} Pause des animations
          </button>
        </div>
      </nav>
      <div className={styles.stage} role="img" aria-label={night ? `${room.name} · le comptoir de nuit` : ROOM_DESCRIPTIONS[id]}>
        <div className={styles.poster} style={{ backgroundImage: `url("/placard/building-rooms/${id}${night ? "-night" : ""}.webp")` }} />
        <canvas ref={canvas} aria-hidden="true" data-live="false" />
      </div>
    </div>
  </section>;
}
