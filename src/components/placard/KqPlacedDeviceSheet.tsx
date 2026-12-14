"use client";

import type { ReactNode } from "react";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { getKqRoomEquipmentOffer, type projectKqRoomEquipment } from "@/lib/kq-warehouse-room-equipment";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import type { KqWarehouseDimensions, KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import styles from "./KqWarehouse.module.css";
import { KqEquipmentConsumption, KqEquipmentWearGauge } from "./KqEquipmentVitals";

type Device = ReturnType<typeof projectKqRoomEquipment>["devices"][number];
const number = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

export function KqPlacedDeviceSheet({ device, state, dimensions, condition, wear, life }: {
  device: Device; state: KqWarehouseState; dimensions: KqWarehouseDimensions;
  condition: "available" | "broken" | "unknown"; wear?: number; life?: ReactNode;
}) {
  const offer = getKqRoomEquipmentOffer(device.code);
  if (!offer) return null;
  const served = new Map<string, number>();
  for (const cell of device.covered) served.set(cell.zoneId, (served.get(cell.zoneId) ?? 0) + 1);
  const x = Math.max(0, device.x - device.radiusM - 1), y = Math.max(0, device.y - device.radiusM - 1);
  const w = Math.min(dimensions.columns, device.x + device.radiusM + 2) - x;
  const h = Math.min(dimensions.rows, device.y + device.radiusM + 2) - y;
  const cells = new Set(device.covered.map(cell => `${cell.x},${cell.y}`));
  return <div className={styles.placedDeviceBody} data-room-machine-detail={device.id}>
    <div className={styles.placedDeviceFacts}>
      <section><h3>État et usure</h3>
        {life ?? <>
          {condition !== "unknown" && <strong>{condition === "broken" ? "En panne" : "En service"}</strong>}
          <KqEquipmentWearGauge remaining={condition === "broken" ? 0 : wear === undefined ? undefined : 100 - wear} />
        </>}
      </section>
      <section><h3>Consommation</h3>
        <KqEquipmentConsumption cost={offer.consumablesCentsPerM2 > 0 ? formatKqCash(offer.consumablesCentsPerM2) : null} />
      </section>
    </div>
    <section className={styles.placedDeviceMap}>
      <div>
        <h3>Zone d’action</h3>
        <p>{condition === "broken" ? "En panne : aucune zone desservie." : `Portée ${device.radiusM} m · ${device.covered.length} m² attribués`}</p>
        {condition === "unknown" && <p>Couverture prévue par le plan. Fonctionnement non confirmé.</p>}
        <p className={styles.placedDeviceLegend}><span><i className={styles.deviceRangeKey} aria-hidden="true" /> À portée</span><span><i className={styles.deviceServiceKey} aria-hidden="true" /> Culture desservie</span></p>
      </div>
      <svg viewBox={`${x} ${y} ${w} ${h}`} role="img" aria-label="Plan quadrillé : emplacement, portée et cultures desservies" data-device-grid={device.id}>
        <rect x={x} y={y} width={w} height={h} fill="#f1e9ce" />
        {device.footprint.map(c => <rect key={`${c.x},${c.y}`} x={c.x} y={c.y} width="1" height="1" fill={cells.has(`${c.x},${c.y}`) ? "#eabc59" : "#b5d7ce"} data-device-served-cell={cells.has(`${c.x},${c.y}`) || undefined} opacity={condition === "broken" ? .42 : 1} />)}
        {state.zones.map(z => <rect key={z.id} x={z.x + .04} y={z.y + .04} width={z.width - .08} height={z.height - .08} fill="none" stroke="#1b544a" strokeWidth=".08" />)}
        {Array.from({ length: w + 1 }, (_, i) => <path key={`x${i}`} d={`M${x+i} ${y}v${h}`} stroke="#31594e" strokeOpacity=".47" strokeWidth=".034" />)}
        {Array.from({ length: h + 1 }, (_, i) => <path key={`y${i}`} d={`M${x} ${y+i}h${w}`} stroke="#31594e" strokeOpacity=".47" strokeWidth=".034" />)}
        <circle cx={device.x + .5} cy={device.y + .5} r=".29" fill="#184e46" stroke="#fff3d4" strokeWidth=".09" />
      </svg>
    </section>
    <section><h3>Effets sur les cultures</h3>
      {condition === "broken" ? <p>Aucun effet actuel.</p> : served.size ? <ul>
        {state.zones.filter(z => served.has(z.id)).map(z => {
          const covered = served.get(z.id)!;
          const area = z.width * z.height, ratio = covered / area;
          return <li key={z.id} data-device-served-zone={z.id}>
            <strong>{getKqZoneIdentity(state, z.id)?.label ?? z.name} · {covered}/{area} m²</strong>
            <span>{[
              offer.yieldBonusPercent ? `+${number(offer.yieldBonusPercent * ratio)} % de rendement` : "",
              offer.qualityBonus ? `+${number(offer.qualityBonus * ratio)} pt de qualité` : "",
            ].filter(Boolean).join(" · ") || "Aucun bonus chiffré"}{!z.active && " à l’activation de la zone"}</span>
          </li>;
        })}
      </ul> : <p>Aucune culture desservie à cet emplacement.</p>}
      {condition !== "broken" && served.size > 0 && <p>Estimations du jeu au placement actuel, pas un bilan de récolte.</p>}
    </section>
  </div>;
}
