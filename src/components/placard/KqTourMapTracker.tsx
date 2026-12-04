"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Hotel, MapPin, UserRound } from "lucide-react";
import { KQ_BRITTANY_DEPARTMENTS, KQ_BRITTANY_MAP_SOURCE } from "@/data/kq-brittany-map";
import { KQ_STAFF_CITIES } from "@/lib/kanab-quest-prospecting";
import type { KqStaffSnapshot } from "@/lib/kanab-quest-staff-types";
import { KQ_TOUR_HOTELS } from "@/lib/kanab-quest-tour-quote";
import { groupKqTours, kqTourMapPosition, kqTourMapRoute, kqTourMapViewport, projectKqTourMap, type KqTourPhase } from "@/lib/kanab-quest-tour-map";
import styles from "./KqTourMapTracker.module.css";

const formatTime = (value: string) => new Date(value).toLocaleString("fr-FR", {
  weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris",
});
const phases: Record<KqTourPhase, string> = {
  before: "Départ prévu", outbound: "Trajet aller", appointment: "En rendez-vous", meal: "Pause repas",
  hotel: "Nuit à l’hôtel", return: "Trajet retour", arrived: "Retour à la ferme", local: "À destination",
};

type Props = {
  snapshot: KqStaffSnapshot; receivedAt?: number; inactive?: boolean; renderActor: (employeeId: string) => ReactNode;
};

export function KqTourMapTracker({ snapshot, receivedAt, inactive, renderActor }: Props) {
  const tours = useMemo(() => groupKqTours(snapshot.state.tasks), [snapshot.state.tasks]);
  const active = tours.filter(tour => tour.legs.some(leg => leg.status === "running"));
  const recent = tours.find(tour => tour.legs[tour.legs.length - 1].day >= snapshot.calendar.day - 1);
  const choices = active.length ? active : recent ? [recent] : [];
  const [selectedId, select] = useState("");
  const selected = choices.find(tour => tour.id === selectedId) ?? choices[0];
  const [sample, setSample] = useState<{ source: string; receivedAt?: number; clock: number } | null>(null);
  const [open, setOpen] = useState(true);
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
  const { minY, width: w, height: h } = kqTourMapViewport(view.cityId);
  const moving = view.phase === "outbound" || view.phase === "return";
  const routePath = `M${route.start.x} ${route.start.y} Q${route.control.x} ${route.control.y} ${route.end.x} ${route.end.y}`;
  return <details className={styles.tracker} open={open} onToggle={event => setOpen(event.currentTarget.open)} data-kq-tour-tracker data-tour-phase={view.phase}>
    <summary><MapPin size={18} aria-hidden="true" /><strong>Tournée à {city.name}</strong><span>{phases[view.phase]}</span></summary>
    {choices.length > 1 ? <label className={styles.select}>Suivre le déplacement de<select value={selected.id} onChange={event => select(event.target.value)}>{choices.map(tour => <option key={tour.id} value={tour.id}>{name(tour.legs[0].employeeId)} · {KQ_STAFF_CITIES.find(row => row.id === tour.legs[0].cityId)?.name}</option>)}</select></label> : null}
    <p className={styles.status} role="status" aria-atomic="true">
      <strong>{name(view.employeeId)} · Jour {view.day}/{view.parts}</strong>
      <span>{view.label}{view.phase === "hotel" && view.hotel ? ` · ${KQ_TOUR_HOTELS[view.hotel].label}` : ""}{view.until ? ` · jusqu’à ${formatTime(view.until)} (heure réelle)` : ""}</span>
    </p>
    <figure className={styles.figure}>
      <div className={styles.board} data-moving={moving} style={{ aspectRatio: `${w} / ${h}` }}>
        <svg viewBox={`0 ${minY} ${w} ${h}`} className={styles.map} aria-hidden="true">
          {KQ_BRITTANY_DEPARTMENTS.map(department => <path key={department.code} d={department.path} className={styles.land} />)}
          <path d={routePath} className={styles.shadow} />
          <path d={routePath} className={styles.route} />
          <circle cx={route.start.x} cy={route.start.y} r="9" className={styles.home} />
          <circle cx={route.end.x} cy={route.end.y} r="9" className={styles.city} />
        </svg>
        <span className={styles.marker} data-tour-marker aria-hidden="true" style={{ left: `${position.x / w * 100}%`, top: `${(position.y - minY) / h * 100}%` }}>
          <span className={styles.fallback}><UserRound size={20} /></span>{renderActor(view.employeeId)}
        </span>
        {view.phase === "hotel" ? <span className={styles.hotel} aria-hidden="true" style={{ left: `${route.end.x / w * 100}%`, top: `${(route.end.y - minY) / h * 100}%` }}><Hotel size={15} /></span> : null}
      </div>
      <figcaption className={styles.legend}><span><i className={styles.home} />Ferme près de Rennes</span><span><i className={styles.city} />{city.name}</span></figcaption>
    </figure>
    <p className={styles.note}>Trajet schématique · <a href={KQ_BRITTANY_MAP_SOURCE.url} target="_blank" rel="noreferrer">Fond de carte IGN</a> sous <a href={KQ_BRITTANY_MAP_SOURCE.licenceUrl} target="_blank" rel="noreferrer">ODbL</a></p>
  </details>;
}
