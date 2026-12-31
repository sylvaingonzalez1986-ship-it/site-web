"use client";
import { useEffect, useRef } from "react";
import { CalendarClock, ArrowRight } from "lucide-react";
import { KQ_CULTIVATION_EVENTS } from "@/lib/kanab-quest-buddie-cultivation";
import { getKqCultureEventWindow } from "@/lib/kanab-quest-culture-cycle";
import type { KqWarehouseCultureSummary } from "./KqWarehouseCulture";
import type { CycleAlert } from "./kq-warehouse-cycle-alerts";
import { formatKqCultureRealDelay } from "./KqCultureTimeline";
import board from "./KqWarehousePilotage.module.css";

export function KqWarehouseDiceQueue({ runs, alerts, zoneNames, now, blocked, refresh, open }: {
  runs: readonly KqWarehouseCultureSummary[]; alerts: readonly CycleAlert[]; zoneNames: Record<string, string>; now: number; blocked: boolean;
  refresh: () => Promise<boolean>; open: (alert: CycleAlert) => void;
}) {
  const next = runs.reduce((ms, run) => {
    const cycle = run.cultureCycle;
    if (!cycle || cycle.harvestedAt || run.bedReleasedForDrying || run.stageIndex >= 5) return ms;
    const index = cycle.events.findIndex(event => event.status === "upcoming" || event.status === "available");
    if (index < 0) return ms;
    const window = getKqCultureEventWindow(cycle, index);
    return Math.min(ms, cycle.events[index].status === "upcoming" ? window.opensAt : window.closesAt);
  }, Infinity);
  const nowRef = useRef(now);
  useEffect(() => { nowRef.current = now; }, [now]);
  useEffect(() => {
    if (!Number.isFinite(next) || !Number.isFinite(nowRef.current) || blocked) return;
    let timer: number;
    let stopped = false;
    const schedule = (delay: number) => {
      timer = window.setTimeout(async () => {
        if (!document.hidden) await refresh().catch(() => false);
        if (!stopped) schedule(5000);
      }, Math.min(2_000_000_000, delay));
    };
    schedule(Math.max(100, next - nowRef.current + 100));
    const resume = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", resume);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener("visibilitychange", resume); };
  }, [next, refresh, blocked]);
  return alerts.length ? <section className={board.cycleAlertQueue} aria-label="Cultures demandant ton attention" data-warehouse-cycle-alerts>
    <strong role="status"><CalendarClock size={18} aria-hidden="true" /> {alerts.length} {alerts.length === 1 ? "culture demande ton attention" : "cultures demandent ton attention"}</strong>
    {alerts.map(alert => <button key={alert.zoneId + alert.eventId} type="button" className={board.control} disabled={blocked}
      data-warehouse-cycle-queue={alert.zoneId} onClick={() => open(alert)}>
      <span><b>{alert.label}</b><small>{zoneNames[alert.zoneId] ?? "Zone"} · {KQ_CULTIVATION_EVENTS.find(item => item.id === alert.stage)?.label}{alert.deadline && <span> · encore {formatKqCultureRealDelay(alert.deadline - now)}</span>}</small></span><ArrowRight size={18} aria-hidden="true" />
    </button>)}
  </section> : null;
}
