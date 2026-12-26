"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Hotel, MapPin, UserRound, Store, Home, Route } from "lucide-react";
import { KQ_BRITTANY_DEPARTMENTS, KQ_BRITTANY_MAP_SOURCE } from "@/data/kq-brittany-map";
import { KQ_STAFF_CITIES } from "@/lib/kanab-quest-prospecting";
import type { KqStaffSnapshot } from "@/lib/kanab-quest-staff-types";
import { KQ_TOUR_HOTELS } from "@/lib/kanab-quest-tour-quote";
import { groupKqTours, kqTourMapPosition, kqTourMapRoute, kqTourMapFrame, projectKqTourMap, type KqTourPhase } from "@/lib/kanab-quest-tour-map";
import styles from "./KqTourMapTracker.module.css";
import { getKqProspectedShops } from "@/lib/kanab-quest-prospected-shops";
import { useKqSceneMotion } from "./useKqSceneMotion";
import { KqTourVisualReceipt } from "./KqTourVisualReceipt";

const formatTime = (value: string) => new Date(value).toLocaleString("fr-FR", {
  weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris",
});
const phases: Record<KqTourPhase, string> = {
  before: "Départ prévu", outbound: "Trajet aller", appointment: "En rendez-vous", meal: "Pause repas",
  hotel: "Nuit à l’hôtel", return: "Trajet retour", arrived: "Retour à la ferme", local: "À destination",
};

type Props = {
  snapshot: KqStaffSnapshot; receivedAt?: number; inactive?: boolean; initialTourId?: string; showReceipt?: boolean; renderActor: (employeeId: string) => ReactNode;
};

export function KqTourMapTracker({ snapshot, receivedAt, inactive, initialTourId, showReceipt, renderActor }: Props) {
  const tours = useMemo(() => groupKqTours(snapshot.state.tasks), [snapshot.state.tasks]);
  const active = tours.filter(tour => tour.legs.some(leg => leg.status === "running"));
  const recent = tours.find(tour => tour.legs[tour.legs.length - 1].day >= snapshot.calendar.day - 1);
  const requested = tours.find(tour=>tour.id===initialTourId);
  const choices = requested ? [requested] : active.length ? active : recent ? [recent] : [];
  const [selection, select] = useState<{requested?:string;id:string}>({requested:initialTourId,id:initialTourId??""});
  const selected = choices.find(tour => tour.id === (selection.requested===initialTourId?selection.id:initialTourId)) ?? choices[0];
  const [sample, setSample] = useState<{ source: string; receivedAt?: number; clock: number } | null>(null);
  const [open, setOpen] = useState(true);
  const {ref:boardRef,status:motionState}=useKqSceneMotion<HTMLDivElement>(!!inactive||!open);
  const serverNow = snapshot.serverNow, hasActive = active.length > 0;
  useEffect(() => {
    if (!hasActive || inactive || !open) return;
    const base = Date.parse(serverNow), anchor = receivedAt ?? performance.now();
    const update = () => {
      if (!document.hidden) setSample({ source: serverNow, receivedAt, clock: base + Math.max(0, performance.now() - anchor) });
    };
    const timer = window.setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", update); };
  }, [hasActive, inactive, open, receivedAt, serverNow]);
  const clock = sample?.source === serverNow && sample.receivedAt === receivedAt ? sample.clock : Date.parse(serverNow);
  const view = selected && projectKqTourMap(selected.legs, clock);
  if (!view) return null;
  const route = kqTourMapRoute(view.cityId), city = KQ_STAFF_CITIES.find(row => row.id === view.cityId);
  if (!route || !city) return null;
  const name = (id: string) => id === "player" ? "Toi" : snapshot.state.employees.find(member => member.id === id)?.name ?? "Salarié";
  const position = kqTourMapPosition(route, view.progress);
  const { minX, minY, width: w, height: h } = kqTourMapFrame(view.cityId);
  const moving = view.phase === "outbound" || view.phase === "return";
  const direction = (route.end.x > route.start.x) !== (view.phase === "return" || view.phase === "arrived") ? "right" : "left";
  const cityContacts = getKqProspectedShops(snapshot.state.prospecting, []).filter(shop=>shop.id.startsWith(view.cityId+":")).length;
  const phaseIndex = view.phase==="before"||view.phase==="outbound"?0:view.phase==="return"||view.phase==="arrived"?2:1;
  const routePath = `M${route.start.x} ${route.start.y} Q${route.control.x} ${route.control.y} ${route.end.x} ${route.end.y}`;
  return <details className={styles.tracker} open={open} onToggle={event => setOpen(event.currentTarget.open)} data-kq-tour-tracker data-tour-phase={view.phase}>
    <summary><MapPin size={18} aria-hidden="true" /><strong>Tournée à {city.name}</strong><span>{phases[view.phase]}</span></summary>
    {choices.length > 1 ? <label className={styles.select}>Suivre le déplacement de<select value={selected.id} onChange={event => select({requested:initialTourId,id:event.target.value})}>{choices.map(tour => <option key={tour.id} value={tour.id}>{name(tour.legs[0].employeeId)} · {KQ_STAFF_CITIES.find(row => row.id === tour.legs[0].cityId)?.name}</option>)}</select></label> : null}
    <div className={styles.traveller}><span className={styles.travellerPortrait} aria-hidden="true"><span className={styles.fallback}><UserRound size={20}/></span>{renderActor(view.employeeId)}</span><p className={styles.status} role="status" aria-atomic="true">
      <strong>{name(view.employeeId)} · Jour {view.day}/{view.parts}</strong>
      <span>{view.label}{view.phase === "hotel" && view.hotel ? ` · ${KQ_TOUR_HOTELS[view.hotel].label}` : ""}{view.until ? ` · jusqu’à ${formatTime(view.until)} (heure réelle)` : ""}</span>
    </p></div>
    <figure className={styles.figure}>
      <div ref={boardRef} className={styles.board} data-motion-state={motionState} data-moving={moving} style={{ aspectRatio: `${w} / ${h}` }}>
        <svg viewBox={`${minX} ${minY} ${w} ${h}`} className={styles.map} aria-hidden="true">
          {KQ_BRITTANY_DEPARTMENTS.map(department => <path key={department.code} d={department.path} className={styles.land} />)}
          <path d={routePath} className={styles.shadow} />
          <path d={routePath} className={styles.route} />
          <path d={routePath} className={styles.routeProgress} pathLength={100} strokeDasharray={100} strokeDashoffset={100-(view.phase==="return"||view.phase==="arrived"?100:Math.round(view.progress*100))} />
          <circle cx={route.start.x} cy={route.start.y} r="9" className={styles.home} />
          <circle cx={route.end.x} cy={route.end.y} r="9" className={styles.city} />
        </svg>
        <span className={styles.marker} data-tour-marker data-direction={direction} aria-hidden="true" style={{ left: `${(position.x-minX) / w * 100}%`, top: `${(position.y - minY) / h * 100}%` }}>
          <CombiMarker />
        </span>
        {cityContacts>0&&<span className={styles.mapNetwork} data-city-contacts={cityContacts} aria-hidden="true" style={{left:`${(route.end.x-minX)/w*100}%`,top:`${(route.end.y-minY)/h*100}%`}}><Store size={13}/>{cityContacts}</span>}
        {view.phase === "hotel" ? <span className={styles.hotel} aria-hidden="true" style={{ left: `${(route.end.x-minX) / w * 100}%`, top: `${(route.end.y - minY) / h * 100}%` }}><Hotel size={15} /></span> : null}
      </div>
      <figcaption className={styles.legend}><span><i className={styles.home} />Ferme près de Rennes</span><span><i className={styles.city} />{city.name}{cityContacts>0? ` · ${cityContacts} contact${cityContacts===1?"":"s"} nommé${cityContacts===1?"":"s"}`:""}</span></figcaption>
    </figure>
    <ol className={styles.phaseStrip} aria-label="Étapes de la tournée">{[{label:"Aller",Icon:Route},{label:"Visites",Icon:Store},{label:"Retour",Icon:Home}].map(({label,Icon},i)=><li key={label} data-active={i===phaseIndex} data-past={i<phaseIndex} aria-current={i===phaseIndex?"step":undefined}><Icon size={18} aria-hidden="true"/>{label}</li>)}</ol>
    {showReceipt&&selected&&selected.id!==initialTourId&&<KqTourVisualReceipt tourId={selected.id} legs={selected.legs}/>}
    <p className={styles.note}>Position prévue · trajet schématique · <a href={KQ_BRITTANY_MAP_SOURCE.url} target="_blank" rel="noreferrer">Fond de carte IGN</a> sous <a href={KQ_BRITTANY_MAP_SOURCE.licenceUrl} target="_blank" rel="noreferrer">ODbL</a></p>
  </details>;
}

/** Compact vector marker matching the cream corrugated van with the green roof. */
function CombiMarker(){
  return <svg viewBox="0 0 96 62" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g stroke="#183d35" strokeWidth="2.4" strokeLinejoin="round">
      <path d="M9 49 14 29 24 11Q29 5 41 5H70Q82 5 87 16L90 48 85 51H12Z" fill="#f3cf83"/>
      <path d="M24 13Q29 5 41 5H70Q82 5 87 16L86 19H22Z" fill="#679888"/>
      <path d="M23 18 15 33H31L38 18Z" fill="#527e83"/>
      <path d="M42 20H54V34H37Z" fill="#527e83"/>
      <path d="M31 38 35 50M58 20V49M63 37H83M63 41H83M63 45H83M38 40H54M38 44H54" stroke="#ad8447" strokeWidth="1.8"/>
      <path d="M14 37 26 36 25 49H12Z" fill="#eac57b"/><path d="M15 39 22 38M14 43 23 42M14 47 23 46" stroke="#36564b" strokeWidth="1.4"/>
      <circle cx="30" cy="51" r="9" fill="#263d39"/><circle cx="30" cy="51" r="4" fill="#f6db9d"/><circle cx="76" cy="51" r="9" fill="#263d39"/><circle cx="76" cy="51" r="4" fill="#f6db9d"/>
      <circle cx="11" cy="36" r="3" fill="#fff0b8"/><path d="M8 49H23" stroke="#679888" strokeWidth="4" strokeLinecap="round"/>
    </g>
  </svg>;
}
