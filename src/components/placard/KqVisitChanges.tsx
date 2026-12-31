"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { getKqVisitChange, projectKqVisitProgress, readKqEarlierVisit, readKqVisitCheckpoint } from "@/lib/kanab-quest-last-visit";
import type { KqVillageCultureActivity } from "@/lib/kanab-quest-village-activity";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import styles from "./KqPlacardLobby.module.css";

export function KqVisitChanges({ storageKey, storage, cashCents, readyLotCount, culture, primaryRunId, visibleFlowerIds, onCulture, onLot }: {
  storageKey: string; storage: KqStorageSnapshot; cashCents: number; readyLotCount: number;
  culture: KqVillageCultureActivity | null; primaryRunId?: string; visibleFlowerIds: readonly (string | undefined)[];
  onCulture: (runId: string) => void; onLot: (flowerId: string) => void;
}) {
  const current = useMemo(() => ({
    at: storage.serverNow, cashCents, readyLotCount,
    progress: projectKqVisitProgress(storage.serverNow, culture, storage.lots),
  }), [storage, cashCents, readyLotCount, culture]);
  const [previous] = useState(() => {
    try { return readKqEarlierVisit(localStorage.getItem(storageKey), current); }
    catch { return null; }
  });
  useEffect(() => {
    try {
      if (document.visibilityState === "hidden") return;
      const saved = readKqVisitCheckpoint(localStorage.getItem(storageKey));
      if (saved && Date.parse(saved.at) > Date.parse(current.at)) return;
      localStorage.setItem(storageKey, JSON.stringify(current));
    } catch { /* The current server summary still works when persistence is unavailable. */ }
  }, [storageKey, current]);

  const change = getKqVisitChange(previous, current, storage.lots);
  if (!change) return null;
  const showAction = change.kind === "culture" ? change.runId !== primaryRunId
    : change.kind === "affinage" && !visibleFlowerIds.includes(change.flowerId);
  return <section className={styles.visitChange} aria-label="Depuis ton dernier passage" data-visit-change={change.kind}>
    <p><strong>Depuis ton dernier passage</strong>
      <span>{change.kind === "culture" ? "Une étape de culture est disponible." : change.kind === "affinage"
        ? `${change.varietyName} a fini de s’affiner.`
        : `Ta caisse a ${change.deltaCents > 0 ? "augmenté" : "diminué"} de ${formatKqCash(Math.abs(change.deltaCents))}.`}</span></p>
    {showAction && change.kind !== "caisse" && <button type="button" onClick={() => change.kind === "culture" ? onCulture(change.runId) : onLot(change.flowerId)}>
      {change.kind === "culture" ? "Voir la culture" : "Voir le lot"}<ArrowRight size={15} aria-hidden="true" />
    </button>}
  </section>;
}
