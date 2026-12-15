"use client";

import { useEffect, useRef } from "react";
import { CalendarClock } from "lucide-react";
import { KQ_BUDDIES } from "@/lib/kanab-quest-game";
import { KQ_CULTIVATION_EVENTS } from "@/lib/kanab-quest-buddie-cultivation";
import { getKqCultureEventWindow } from "@/lib/kanab-quest-culture-cycle";
import { warehouseCultureHref, type KqWarehouseCultureSummary } from "./KqWarehouseCulture";
import board from "./KqWarehousePilotage.module.css";

export function KqWarehouseDiceQueue({ runs, now, blocked, refresh, open }: {
  runs: readonly KqWarehouseCultureSummary[]; now: number; blocked: boolean;
  refresh: () => Promise<boolean>; open: (href: string) => void;
}) {
  const firstObservation = useRef(now);
  const seen = useRef(new Set<string>());
  const occurrences = runs.flatMap(run => {
    const cycle = run.cultureCycle;
    if (!run.zoneId || !cycle || cycle.harvestedAt) return [];
    const index = cycle.events.findIndex(event => event.status === "upcoming" || event.status === "available");
    if (index < 0) return [];
    const event = cycle.events[index], window = getKqCultureEventWindow(cycle, index);
    return [{ run, event, window, href: warehouseCultureHref(run.zoneId, run.runId) }];
  });
  const ready = occurrences.filter(({ event, window }) => event.status === "available" && window.closesAt > now);
  const next = occurrences.reduce((ms, { event, window }) =>
    Math.min(ms, event.status === "upcoming" ? window.opensAt : window.closesAt), Infinity);
  useEffect(() => {
    if (!Number.isFinite(next) || blocked) return;
    const remaining = next - now;
    // Retry an unconfirmed opening gently. The render clock cannot unlock a die.
    const timer = window.setTimeout(() => { if (!document.hidden) void refresh(); }, Math.min(2_000_000_000, remaining <= 0 ? 5000 : remaining + 100));
    const resume = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", resume);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", resume); };
  }, [next, now, refresh, blocked]);
  // On return the player gets the queue. Only a newly witnessed opening can interrupt idle viewing.
  useEffect(() => {
    const newlyReady = ready.find(({ event, run }) => Boolean(run.campaignId) && Date.parse(event.openedAt ?? event.opensAt) > firstObservation.current && !seen.current.has(run.runId + event.id));
    if (!newlyReady || blocked) return;
    const show = () => {
      if (document.hidden || document.querySelector('dialog[open],[popover]:popover-open') || seen.current.has(newlyReady.run.runId + newlyReady.event.id)) return;
      seen.current.add(newlyReady.run.runId + newlyReady.event.id);
      open(newlyReady.href);
    };
    const timer = window.setTimeout(show, 350);
    document.addEventListener("close", show, true);
    return () => { clearTimeout(timer); document.removeEventListener("close", show, true); };
  }, [blocked, ready, open]);
  return ready.length ? <details className={board.contextSection}><summary><CalendarClock size={16} aria-hidden="true" /> Étapes disponibles · {ready.length}</summary>
    {ready.map(({ run, event, href }) => <button key={run.runId + event.id} type="button" className={board.control} disabled={blocked}
      onClick={() => open(href)}>{KQ_BUDDIES.find(item => item.code === run.buddieCode)?.name ?? run.buddieCode} · {KQ_CULTIVATION_EVENTS.find(item => item.id === event.kind)?.label}</button>)}
  </details> : null;
}
