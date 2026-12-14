"use client";
import { useState } from "react";
import type { RoomLifeAdapter, RoomLifeReport } from "@/lib/kq-room-life-contract";
import { KqRoomEquipmentLifeCard } from "./KqRoomEquipmentLifeCard";
import styles from "./KqWarehousePostHarvest.module.css";

export type PostHarvestMaintenance = {
  adapter: RoomLifeAdapter;
  onReport: (report: RoomLifeReport) => void;
  disabled: boolean;
};

export function KqPostHarvestMaintenance({ asset, name, maintenance }: {
  asset: { assetId: string; paidCents: number };
  name: string;
  maintenance: PostHarvestMaintenance;
}) {
  const [visited, setVisited] = useState(false);
  // No network traffic before opening this exact device. Closing a disclosure must
  // not throw away the key of a payment whose response may have been lost.
  return <details className={styles.maintenance} data-postharvest-life={asset.assetId}
    onToggle={event => { if (event.currentTarget.open) setVisited(true); }}>
    <summary className={styles.primary} aria-label={`État et réparation : ${name}`}>État et réparation</summary>
    {visited && <KqRoomEquipmentLifeCard key={asset.assetId}
      assetId={`postharvest:${asset.assetId}`} postHarvestPaidCents={asset.paidCents} deviceName={name}
      adapter={maintenance.adapter} disabled={maintenance.disabled} buttonClass={styles.primary} onReport={maintenance.onReport} />}
  </details>;
}
