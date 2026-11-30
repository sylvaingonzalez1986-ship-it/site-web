"use client";

import { useContext, useMemo } from "react";
import type { KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import type { KqWarehouseCareNeed } from "@/lib/kanab-quest-warehouse-care";
import { QuarterCharacterContext } from "../contest/QuarterCharacterContext";
import { KqGrowRoom, type KqGrowRoomWarehouseEditor } from "./KqGrowRoom";
import type { KqWarehouseCultureSummary } from "./KqWarehouseCulture";
import { getWarehouseRoomZones } from "./culture-room-state";
import type { KqGrowRoomEvent } from "./KqGrowRoomModel";

export function KqWarehouseCultureRoom({ plan, runs, reservedZoneId, onSelect, stockGrams, event, warehouseEditor, careNeeds }: {
  plan: KqWarehouseState; runs: readonly KqWarehouseCultureSummary[]; reservedZoneId?: string; stockGrams?: number | null; event?: KqGrowRoomEvent | null;
  onSelect: (id: string) => void;
  warehouseEditor: KqGrowRoomWarehouseEditor;
  careNeeds?: readonly KqWarehouseCareNeed[];
}) {
  const character = useContext(QuarterCharacterContext);
  const zones = useMemo(() => getWarehouseRoomZones(plan, runs, reservedZoneId, stockGrams).map(zone => {
    const need = careNeeds?.find(n => n.zoneId === zone.id && runs.some(run => run.runId === n.runId));
    if (!need) return zone;
    const label = need.pending ? "Soin prévu" : need.status === "care" ? "À arroser" : need.status === "watch" ? "À surveiller" : "Eau suffisante";
    const attention = need.status === "good" ? zone.attention
      : [zone.attention, label + " · " + need.waterPercent + " % d’eau"].filter(Boolean).join(" · ");
    return { ...zone, waterLabel: label, attention };
  }), [plan, runs, reservedZoneId, stockGrams, careNeeds]);
  const affected = useMemo(() => runs.flatMap(run => run.roomCare?.affectedPlants?.filter(p => p.zoneId === run.zoneId) ?? []), [runs]);
  const { cleaning, cleaningPlayer, cleaningStartedAt } = warehouseEditor;
  const cleaningEvent = useMemo<KqGrowRoomEvent | null>(() => cleaning && cleaningPlayer && cleaningStartedAt ? {
    id: `${cleaning}-${cleaningStartedAt}`, zoneId: "warehouse-cleaning", gesture: "sweep",
  } : null, [cleaning, cleaningPlayer, cleaningStartedAt]);
  return <KqGrowRoom plan={plan} zones={zones} playerProfile={character} onSelectZone={onSelect} event={cleaningEvent ?? event} affectedPlants={affected} warehouseEditor={warehouseEditor} />;
}
