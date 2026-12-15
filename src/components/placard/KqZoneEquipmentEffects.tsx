"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { ChevronRight, CircleAlert, Droplets, Fan, Gauge, Lightbulb, MapPin, Snowflake } from "lucide-react";
import { getKqZoneEquipmentEffects, type KqZoneEquipmentEffect } from "@/lib/kq-zone-equipment-effects";
import type { KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import type { KqWarehouseCondition } from "@/lib/kanab-quest-warehouse-condition";
import type { KqWarehouseIrrigationNetwork } from "@/lib/kanab-quest-warehouse-care";
import type { RoomLifeAdapter, RoomLifeReport } from "@/lib/kq-room-life-contract";
import styles from "./KqWarehouse.module.css";
import board from "./KqWarehousePilotage.module.css";

const format = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const describeNumber = (n: number, unit: string) => n && n < 0.005 ? `< 0,01 ${unit}` : `${n ? "+" : ""}${format(n)} ${unit}`;
const families = {
  climate: { label:"Climat", icon:Snowflake },
  control: { label:"Pilotage", icon:Gauge },
  air: { label:"Ventilation", icon:Fan },
  light: { label:"Éclairage", icon:Lightbulb },
  water: { label:"Irrigation", icon:Droplets },
} as const;
const statuses = { verified:"En service", plan:"Plan enregistré", unknown:"État non confirmé", broken:"En panne", off:"Inactif" };
const isInterrupted = (device:KqZoneEquipmentEffect) => device.status === "broken" || device.status === "off";

function Coverage({device}: {device:KqZoneEquipmentEffect}) {
  const patternId = useId();
  if (device.area === undefined || device.zoneArea === undefined) return null;
  const stopped = isInterrupted(device);
  const caption = stopped ? "Couverture prévue, sans service" : device.status === "verified" ? "Surface desservie" : "Couverture estimée du plan";
  const map = device.map;
  return <figure className={styles.effectCoverage}>
    <figcaption><strong>{device.area}/{device.zoneArea} m²</strong><span>{caption}</span></figcaption>
    {map && <svg viewBox={`0 0 ${map.width} ${map.height}`} aria-hidden="true" focusable="false" className={styles.effectPlot}>
      <defs><pattern id={patternId} width="1" height="1" patternUnits="userSpaceOnUse">
        <path d="M 1 0 H 0 V 1" fill="none" stroke="#173a32" strokeOpacity=".36" strokeWidth=".085" />
      </pattern></defs>
      <rect width={map.width} height={map.height} fill="#efe2be" />
      {map.cells.map(cell => <g key={`${cell.x}:${cell.y}`}>
        <rect x={cell.x} y={cell.y} width="1" height="1" fill={stopped ? "#e1b5a2" : "#7ebcb0"} />
        {stopped && <path d={`M${cell.x+.2} ${cell.y+.8}l.6 -.6`} stroke="#843e2d" strokeWidth=".08" />}
      </g>)}
      <rect width={map.width} height={map.height} fill={`url(#${patternId})`} />
    </svg>}
  </figure>;
}

export function KqZoneEquipmentEffects({state, zoneId, condition, network, adapter, reports, onReport, powerOutage, inProgress, canInspectPlaced, onInspectPlaced}: {
  state: KqWarehouseState; zoneId: string; condition?: KqWarehouseCondition | null; network?: KqWarehouseIrrigationNetwork;
  adapter?: RoomLifeAdapter; reports: Readonly<Record<string, RoomLifeReport>>; onReport: (report:RoomLifeReport) => void;
  powerOutage?: boolean; inProgress: boolean; canInspectPlaced?: (device: KqZoneEquipmentEffect) => boolean; onInspectPlaced?: (device: KqZoneEquipmentEffect) => void;
}) {
  const id = useId();
  const [picked, setPicked] = useState<string>();
  const {effects,readAssets} = useMemo(() => getKqZoneEquipmentEffects(state,zoneId,{
    condition,network,metered:!!adapter,reports,powerOutage,
  }),[state,zoneId,condition,network,adapter,reports,powerOutage]);
  const key = readAssets.join("|");
  useEffect(() => {
    if (!adapter || !key) return;
    let live = true;
    const ids = key.split("|");
    let i = 0;
    const read = async () => {
      while (live && i < ids.length) {
        try {
          const report = await adapter.read(ids[i++]);
          if (live) onReport(report);
        } catch { /* Leave the planned effect labeled as unconfirmed. */ }
      }
    };
    void Promise.all(Array.from({length:Math.min(3,ids.length)},read));
    return () => { live = false; };
  },[adapter,key,onReport]);

  const device = effects.find(item => item.id === picked) ?? effects[0];
  const stopped = device && isInterrupted(device);
  const summary = device?.family === "water" ? device.role : "Aucun bonus chiffré";
  return <section className={styles.zoneEquipmentEffects} aria-labelledby={`${id}-heading`} data-zone-equipment-effects>
    <header className={styles.effectHeader}>
      <h3 id={`${id}-heading`}>Effets du matériel</h3>
      <span>{effects.length} appareil{effects.length === 1 ? "" : "s"}</span>
    </header>
    {!device ? <p>Aucun appareil ne dessert ce bac sur le plan enregistré.</p> : <>
      <div className={styles.effectDevices} role="group" aria-label="Choisir un appareil">
        {effects.map(item => {
          const {icon: Icon,label} = families[item.family];
          const similar = effects.filter(effect => effect.family === item.family);
          const title = similar.length > 1 ? `${label} ${similar.indexOf(item) + 1}` : label;
          const chosen = item.id === device.id;
          return <button key={item.id} type="button" aria-pressed={chosen} aria-controls={`${id}-detail`}
            aria-label={`${title} : ${item.name}, ${statuses[item.status]}`} data-zone-effect-device={item.id} data-zone-effect-status={item.status}
            className={styles.effectTile} onClick={() => setPicked(item.id)}>
            <Icon aria-hidden="true" size={18} />
            <span>{title}<small>{isInterrupted(item) ? statuses[item.status] : item.area !== undefined ? `${item.area}/${item.zoneArea} m²` : item.family === "water" ? "Raccordement" : "Installé"}</small></span>
            <ChevronRight className={styles.effectTileArrow} aria-hidden="true" size={16} />
          </button>;
        })}
      </div>
      <div className={styles.effectDetail} id={`${id}-detail`} data-zone-effect-detail={device.id} data-state={device.status}>
        <div className={styles.effectIdentity}>
          <div className={styles.effectOperating}>{stopped && <CircleAlert aria-hidden="true" size={14} />}{statuses[device.status]}</div>
          <strong>{device.name}</strong>
        </div>
        <div className={styles.effectReading}>
          <Coverage device={device} />
          {stopped ? <p className={styles.effectNone}>Aucun effet actuel sur le bac.</p>
            : device.yieldPercent || device.qualityPoints ? <dl className={styles.effectMetrics}>
                {device.yieldPercent ? <div><dt>Rendement potentiel</dt><dd>{describeNumber(device.yieldPercent,"%")}</dd></div> : null}
                {device.qualityPoints ? <div><dt>Qualité au départ</dt><dd>{describeNumber(device.qualityPoints,"pt")}</dd></div> : null}
              </dl> : <p className={styles.effectNone}>{summary}</p>}
        </div>
        {device.planTarget && onInspectPlaced && canInspectPlaced?.(device) ? <button type="button" className={board.control} aria-haspopup="dialog"
          data-zone-effect-inspect={device.id} onClick={() => onInspectPlaced(device)}>
          <MapPin size={16} aria-hidden="true" /> {device.planTarget === "lighting" ? "Voir l’éclairage sur le plan" : "Voir l’appareil sur le plan"}
        </button> : !device.planTarget && <p className={styles.effectNone}>{
          device.family === "water" ? "La centrale n’est pas localisée sur ce plan."
            : "Équipement associé au bac, sans emplacement distinct sur le plan."}</p>}
      </div>
      <details className={styles.effectHelp}>
        <summary>{inProgress ? "Plan actuel, pas le bilan de la culture" : "Comment lire les effets ?"}</summary>
        <p>Les effets sont estimés pour la surface desservie. Le bilan dépend des plafonds du jeu et du temps de fonctionnement.</p>
      </details>
    </>}
  </section>;
}
