"use client";

import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Dices, Droplets, Flower2, Leaf, Package, Snowflake, Sun, Wind, Wrench } from "lucide-react";
import { AppDialog } from "@/components/ui/AppDialog";
import { getKqFarmDate, KQ_MONTH_NAMES, KQ_SEASON_NAMES } from "@/lib/kanab-quest-farm-calendar";
import { getKqCultureEventWindow } from "@/lib/kanab-quest-culture-cycle";
import { KQ_CULTIVATION_EVENTS } from "@/lib/kanab-quest-buddie-cultivation";
import { KQ_BUDDIES } from "@/lib/kanab-quest-game";
import type { KqWarehouseCareSnapshot } from "@/lib/kanab-quest-warehouse-care";
import type { KqWarehousePreparations } from "@/lib/kanab-quest-warehouse-preparations";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import type { KqWarehouseCultureSummary } from "./KqWarehouseCulture";
import board from "./KqWarehousePilotage.module.css";
import styles from "./KqFarmAgenda.module.css";

const icons = { dice: Dices, task: Wrench, equipment: Droplets, drying: Wind, lot: Package };
const seasons = { winter: Snowflake, spring: Flower2, summer: Sun, autumn: Leaf };
type Entry = { label: string; kind: keyof typeof icons; from: string; until: string; status?: "Prévision" | "Résolu" | "Expiré" | "Terminé" };
type Props = {
  origin: string; now: number; cutoverMs?: number; runs: readonly KqWarehouseCultureSummary[];
  preparations?: KqWarehousePreparations | null; care?: KqWarehouseCareSnapshot | null;
  lots?: KqStorageSnapshot["lots"]; labelZone: (id: string) => string; dryingCapacityGrams?: number;
};

function agendaEntries({ runs, preparations, care, lots, labelZone }: Props) {
  const entries: Entry[] = [];
  for (const run of runs) {
    const name = KQ_BUDDIES.find(item => item.code === run.buddieCode)?.name ?? run.buddieCode;
    if (run.cultureCycle?.harvestedAt && run.cultureCycle.dryingReadyAt) {
      entries.push({ label: "Séchoir · " + name, kind: "drying", from: run.cultureCycle.harvestedAt, until: run.cultureCycle.dryingReadyAt });
    }
    const cycle = run.cultureCycle;
    for (const [index, event] of (cycle?.events ?? []).entries()) {
      const phase = KQ_CULTIVATION_EVENTS.find(item => item.id === event.kind)!;
      const label = phase.label + " · " + name;
      if (event.status === "resolved" || event.status === "expired") {
        if (event.settledAt) entries.push({ label, kind: "dice", from: event.settledAt,
          until: new Date(Date.parse(event.settledAt) + 1).toISOString(), status: event.status === "resolved" ? "Résolu" : "Expiré" });
      } else if (cycle) {
        const window = getKqCultureEventWindow(cycle,index);
        entries.push({ label, kind: "dice", from: event.openedAt ?? new Date(window.opensAt).toISOString(), until: new Date(window.closesAt).toISOString(),
          status: event.status === "upcoming" ? "Prévision" : undefined });
      }
    }
  }
  for (const mission of care?.missions ?? []) {
    if (mission.startsAt && mission.endsAt && ["queued", "travel", "working", "completed"].includes(mission.status)) {
      entries.push({ label: (mission.kind === "water" ? "Arrosage" : "Apport") + " · " + labelZone(mission.zoneId),
        kind: "task", from: mission.startsAt, until: mission.endsAt, status: mission.status === "completed" ? "Terminé" : undefined });
    }
  }
  for (const cycle of care?.network?.cycles ?? []) {
    if (cycle.status !== "blocked") entries.push({ label: "Centrale · " + labelZone(cycle.zoneId),
      kind: "equipment", from: cycle.startsAt, until: cycle.endsAt, status: cycle.status === "completed" ? "Terminé" : undefined });
  }
  for (const step of Object.values(preparations?.cleaning ?? {})) {
    if (step.pending) entries.push({ label: "Nettoyage", kind: "task", from: step.pending.startsAt, until: step.pending.endsAt });
  }
  for (const lot of lots ?? []) {
    if (lot.projection.stage === "curing") entries.push({ label: "Affinage · " + lot.varietyName, kind: "lot",
      from: lot.projection.curingStartedAt, until: lot.projection.readyAt });
  }
  return entries.filter(e => Number.isFinite(Date.parse(e.from)) && Date.parse(e.until) > Date.parse(e.from))
    .sort((a,b) => Date.parse(a.from) - Date.parse(b.from));
}

function AgendaMonth(props: Props) {
  const today = getKqFarmDate(props.origin, props.now, props.cutoverMs);
  const [offset, setOffset] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const first = new Date(Date.UTC(today.year, today.month - 1 + offset, 1));
  const year = first.getUTCFullYear(), month = first.getUTCMonth();
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const dateOf = (ms: number) => getKqFarmDate(props.origin, ms, props.cutoverMs);
  const entries = agendaEntries(props).map(entry => ({
    ...entry, start: dateOf(Date.parse(entry.from)), end: dateOf(Date.parse(entry.until) - 1),
  }));
  const shown = chosen ? entries.filter(e => e.start.isoDate <= chosen && e.end.isoDate >= chosen)
    : entries.filter(e => Date.parse(e.until) > props.now && (!e.status || e.status === "Prévision")).slice(0, 5);
  const historical = props.runs.filter(run => run.campaignId && !run.cultureCycle && Number.isFinite(Date.parse(run.startedAt)));
  const harvests = props.runs.flatMap(run => run.cultureCycle?.harvestedAt ? [] : run.cultureCycle?.events.filter(e => e.kind === "harvest") ?? []);
  const overlap = harvests.some((event,i) => harvests.slice(i + 1).some(other =>
    Date.parse(event.opensAt) < Date.parse(other.closesAt) && Date.parse(other.opensAt) < Date.parse(event.closesAt)));
  function move(value: number) { setOffset(value); setChosen(null); }
  return <div className={styles.agenda}>
    {overlap && <p><Wind size={16} aria-hidden="true" /> Récoltes prévues sur la même période. {typeof props.dryingCapacityGrams === "number"
      ? "Capacité du séchoir · " + props.dryingCapacityGrams.toLocaleString("fr-FR") + " g secs équivalents." : "Vérifie la capacité du séchoir."}</p>}
    <h3>{chosen ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(chosen)) : "Prochains rendez-vous"}</h3>
    {shown.length ? <ul>{shown.map(entry => {
      const Icon = icons[entry.kind];
      return <li key={entry.kind + entry.label + entry.from}><Icon size={18} aria-hidden="true" /><div><strong>{entry.label}</strong><small>
        {entry.status ?? "Confirmé"} · {entry.start.dayOfMonth} {KQ_MONTH_NAMES[entry.start.month - 1]}{entry.start.isoDate !== entry.end.isoDate && <> – {entry.end.dayOfMonth} {KQ_MONTH_NAMES[entry.end.month - 1]}</>}
      </small></div></li>;
    })}</ul> : <p>Aucune opération annoncée{chosen ? " ce jour-là" : ""}.</p>}
    {historical.length > 0 && <details><summary>Campagne en cours · journal partagé</summary><ul>
      {historical.map(run => {
        const start = dateOf(Date.parse(run.startedAt));
        return <li key={run.runId}><Leaf size={16} aria-hidden="true" /><div>
          <strong>{KQ_BUDDIES.find(item => item.code === run.buddieCode)?.name ?? run.buddieCode}</strong>
          <small>Semis · {start.dayOfMonth} {KQ_MONTH_NAMES[start.month - 1]} {start.year} · {run.stageIndex + Number(run.phase === "resolved")} étapes validées</small>
        </div></li>;
      })}
    </ul></details>}
    <div className={styles.navigation}>
      <button type="button" className={board.control} disabled={year === dateOf(Date.parse(props.origin)).year && month === 0} aria-label="Mois précédent" onClick={() => move(offset - 1)}><ChevronLeft /></button>
      <select aria-label="Mois de l’exploitation" value={month} onChange={event => move(offset + Number(event.target.value) - month)}>
        {KQ_MONTH_NAMES.map((name, i) => <option value={i} key={name}>{name} {year}</option>)}
      </select>
      <button type="button" className={board.control} aria-label="Mois suivant" onClick={() => move(offset + 1)}><ChevronRight /></button>
    </div>
    <div className={styles.days} aria-label={KQ_MONTH_NAMES[month] + " " + year}>
      {["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"].map(day => <b key={day}>{day}</b>)}
      {Array.from({ length }, (_, index) => {
        const day = index + 1;
        const iso = new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
        const active = entries.filter(e => e.start.isoDate <= iso && e.end.isoDate >= iso);
        const kinds = [...new Set(active.map(e => e.kind))];
        return <button key={iso} type="button" aria-label={day + " " + KQ_MONTH_NAMES[month] + ", " + active.length + " opération(s)"}
          aria-current={iso === today.isoDate ? "date" : undefined} aria-pressed={chosen === iso}
          style={index === 0 ? { gridColumnStart: (first.getUTCDay() + 6) % 7 + 1 } : undefined} onClick={() => setChosen(iso)}>
          {day}<span>{kinds.map(kind => { const Icon = icons[kind]; return <Icon size={10} key={kind} aria-hidden="true" />; })}</span>
        </button>;
      })}
    </div>
    <button type="button" className={board.control} onClick={() => move(0)}>Aujourd’hui · {today.dayOfMonth} {KQ_MONTH_NAMES[today.month - 1]}</button>
  </div>;
}

export function KqFarmAgenda(props: Props) {
  const [open, setOpen] = useState(false);
  const today = getKqFarmDate(props.origin, props.now, props.cutoverMs);
  const Season = seasons[today.season];
  return <><button type="button" className={board.control + " " + board.clock} aria-haspopup="dialog" onClick={() => setOpen(true)}>
    <Season size={16} aria-hidden="true" />{today.dayOfMonth} {KQ_MONTH_NAMES[today.month - 1]} {today.year} · {KQ_SEASON_NAMES[today.season]} <CalendarDays size={14} aria-hidden="true" />
  </button><AppDialog open={open} onClose={() => setOpen(false)} title={`Calendrier · Jour ${today.day} en jeu`} className={styles.dialog}><AgendaMonth {...props} /></AppDialog></>;
}
