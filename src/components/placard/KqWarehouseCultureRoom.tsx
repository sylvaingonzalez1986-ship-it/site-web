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
  const cycles = warehouseEditor.irrigationNetwork?.cycles;
  const zones = useMemo(() => getWarehouseRoomZones(plan, runs, reservedZoneId, stockGrams).map(zone => {
    const need = careNeeds?.find(n => n.zoneId === zone.id && runs.some(run => run.runId === n.runId));
    if (!need) return zone;
    const distributing = cycles?.some(cycle => cycle.zoneId === zone.id && cycle.status === "running");
    const label = distributing ? "Cycle en cours" : need.pending === "working" ? "Soin en cours" : need.pending ? "Soin prévu"
      : { care: "À arroser", watch: "À surveiller", excess: "Trop humide", good: "Eau suffisante" }[need.status];
    const attention = label === "Eau suffisante" ? zone.attention
      : [zone.attention, label + " · " + need.waterPercent + " % d’eau"].filter(Boolean).join(" · ");
    return { ...zone, waterLabel: label, attention };
  }), [plan, runs, reservedZoneId, stockGrams, careNeeds, cycles]);
  const affected = useMemo(() => runs.flatMap(run => run.roomCare?.affectedPlants?.filter(p => p.zoneId === run.zoneId) ?? []), [runs]);
  const { cleaning, cleaningPlayer, cleaningStartedAt } = warehouseEditor;
  const cleaningEvent = useMemo<KqGrowRoomEvent | null>(() => cleaning && cleaningPlayer && cleaningStartedAt ? {
    id: `${cleaning}-${cleaningStartedAt}`, zoneId: "warehouse-cleaning", gesture: "sweep",
  } : null, [cleaning, cleaningPlayer, cleaningStartedAt]);
  return <KqGrowRoom plan={plan} zones={zones} playerProfile={character} onSelectZone={onSelect} event={cleaningEvent ?? event} affectedPlants={affected} warehouseEditor={warehouseEditor} />;
}
