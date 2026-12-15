"use client";

import { useState } from "react";
import { KQ_MANUAL_WATER_PLAN, type KqWarehouseCareCommand, type KqWarehouseCareMission } from "@/lib/kanab-quest-warehouse-care";
import { irrigationDate, irrigationKey } from "./KqWarehouseStationLinks";
import styles from "./KqWarehouseCareOrders.module.css";

type Operator = { actorId: string; name: string };
const labels = {
  queued: "Prévu", travel: "En chemin", working: "En cours", completed: "Effectué", blocked: "Non effectué", cancelled: "Annulé",
};
const options = (length: number) => Array.from({ length }, (_, i) => i + 1);

export function KqManualWaterPlan({ zoneId, location, missions, operators, disabled, onAct }: {
  zoneId: string; location: string; missions: readonly KqWarehouseCareMission[]; operators: readonly Operator[];
  disabled: boolean; onAct: (command: KqWarehouseCareCommand) => Promise<boolean>;
}) {
  const [actor, setActor] = useState("player");
  const [count, setCount] = useState(3);
  const [intervalDays, setIntervalDays] = useState(1);
  const [confirmCancel, setConfirmCancel] = useState<string>();
  const [editingOrder, setEditingOrder] = useState<string>();
  const series = missions.find(m => m.status === "queued")?.orderId
    ?? missions.find(m => m.status === "travel" || m.status === "working")?.orderId;
  const recentOrder = series ?? missions.reduce<string | undefined>((latest, item) => latest ?? item.orderId, undefined);
  const entries = missions.filter(item => item.orderId === recentOrder)
    .sort((a, b) => Date.parse(a.plannedAt!) - Date.parse(b.plannedAt!));
  const remaining = entries.filter(m => m.status === "queued").length;
  const editing = !!series && editingOrder === series && remaining > 0;
  const startEditing = () => {
    const next = entries.find(m => m.status === "queued");
    const previousActor = next?.actorId ?? "player";
    setActor(operators.some(op => op.actorId === previousActor) ? previousActor : "player");
    setCount(remaining);
    setConfirmCancel(undefined);
    setEditingOrder(series);
  };
  return <section className={styles.stack} data-manual-water-plan={zoneId} aria-label="Arrosages planifiés">
    <strong>{location} · Arrosages planifiés</strong>
    {entries.length > 0 && <ul className={styles.rows} data-water-plan-dates>
      {entries.map(item => <li key={item.id}>
        <div><time dateTime={item.plannedAt!}>{irrigationDate(item.plannedAt!)}</time>
          <small>{operators.find(op => op.actorId === (item.actorId ?? "player"))?.name ?? "Ancien intervenant"}</small></div>
        <span>{labels[item.status]}{item.status === "blocked" && item.reason && <small>{item.reason}</small>}</span>
      </li>)}
    </ul>}
    {series && remaining > 0 && !editing && (confirmCancel === series ? <div className={styles.actions} role="group" aria-label="Confirmer l’annulation">
      <button type="button" disabled={disabled} onClick={() => void onAct({ action: "cancel-water-plan", zoneId, orderId: series, ...irrigationKey() })}>Confirmer l’annulation</button>
      <button type="button" onClick={() => setConfirmCancel(undefined)}>Garder les passages</button>
    </div> : <button type="button" disabled={disabled} onClick={() => setConfirmCancel(series)}>Annuler les passages à venir ({remaining})</button>)}
    {series && remaining > 0 && !editing && confirmCancel !== series &&
      <button type="button" disabled={disabled} onClick={startEditing}>Modifier les passages à venir</button>}
    {(!series || editing) && <form className={styles.stack} onSubmit={event => {
      event.preventDefault();
      if (!disabled && operators.some(op => op.actorId === actor)) void onAct({
        action: "schedule-water", zoneId, actorId: actor, intervalDays, count, ...irrigationKey(),
        ...(editing ? { replacesOrderId: series } : {}),
      });
    }}>
      <fieldset className={styles.stack} disabled={disabled}>
        <label>Qui arrosera ? <select value={actor} onChange={event => setActor(event.target.value)}>
          {operators.map(op => <option key={op.actorId} value={op.actorId}>{op.name}</option>)}
        </select></label>
        <label>Nombre de passages <select value={count} onChange={event => setCount(Number(event.target.value))}>
          {options(KQ_MANUAL_WATER_PLAN.maxVisits).map(n => <option key={n} value={n}>{n}</option>)}
        </select></label>
        <label>Intervalle <select value={intervalDays} onChange={event => setIntervalDays(Number(event.target.value))}>
          {options(KQ_MANUAL_WATER_PLAN.maxIntervalDays).map(n => <option key={n} value={n}>{n === 1 ? "Tous les jours de jeu" : `Tous les ${n} jours de jeu`}</option>)}
        </select></label>
        <p>Premier passage dans {intervalDays} j de jeu. <strong>30 min de travail par passage commencé, jusqu’à {count * KQ_MANUAL_WATER_PLAN.minutesPerVisit} min au total.</strong></p>
        {editing && <p>Les nouvelles dates remplacent les passages à venir. Les passages déjà commencés ne changent pas.</p>}
        <p>Un passage est ignoré si le bac a assez d’eau. Si la personne n’est pas disponible, personne ne prend sa place.</p>
        <button type="submit" data-primary data-water-plan-confirm disabled={!operators.some(op => op.actorId === actor)}>
          {editing ? "Enregistrer les nouvelles dates" : count === 1 ? "Confirmer le passage" : `Confirmer ${count} passages`}
        </button>
        {editing && <button type="button" onClick={() => setEditingOrder(undefined)}>Garder les dates actuelles</button>}
      </fieldset>
    </form>}
  </section>;
}
