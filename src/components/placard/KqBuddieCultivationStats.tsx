import { Clock3, Gauge, Scale } from "lucide-react";
import { getKqBuddieCultivationProfile, getKqCultivationSelection, type KqCultivationClock } from "@/lib/kanab-quest-buddie-cultivation";
import { getKqWarehouseRunSnapshot, isKqWarehouseZoneOperational, type KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import styles from "./KqBuddieCultivationStats.module.css";

export type KqBuddieSelectionContext = {
  plantedOn: string;
  clock?: KqCultivationClock;
  zoneLabel: string;
  controlledLighting: boolean;
  areaM2: number;
  estimatedHarvestGrams?: number;
};

const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const displayDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const referenceContext = { mode: "indoor", plantedOn: "2024-01-01", controlledLighting: true } as const;

export function getKqBuddieSelectionContext(warehouse: KqWarehouseState, zoneId: string, plantedOn: string, zoneLabel: string, clock?: KqCultivationClock): KqBuddieSelectionContext | undefined {
  const zone = warehouse.zones.find(item => item.id === zoneId);
  if (!zone) return;
  const operational = isKqWarehouseZoneOperational(zone);
  return {
    plantedOn, zoneLabel, clock, controlledLighting: operational, areaM2: zone.width * zone.height,
    estimatedHarvestGrams: operational ? getKqWarehouseRunSnapshot(warehouse, 0, zoneId).estimatedHarvestGrams : undefined,
  };
}

export function KqBuddieCultivationStats({ code, context, detailed = false }: {
  code: string;
  context?: KqBuddieSelectionContext;
  detailed?: boolean;
}) {
  const profile = getKqBuddieCultivationProfile(code, 2);
  const reference = getKqCultivationSelection(profile, referenceContext);
  const estimate = context?.controlledLighting && getKqCultivationSelection(profile, { ...context, mode: "indoor" },
    context.estimatedHarvestGrams === undefined ? undefined : { areaM2: context.areaM2, estimatedHarvestGrams: context.estimatedHarvestGrams });
  const simulatedPlanting = context ? Date.parse(context.plantedOn) : Number.NaN;
  const estimatedHarvestDate = estimate && Number.isFinite(simulatedPlanting)
    ? displayDay.format(simulatedPlanting + estimate.durationDays * 86_400_000)
    : undefined;

  return <div className={styles.profile} data-buddie-cultivation-profile={code}>
    <dl className={styles.metrics}>
      <div><dt><Clock3 size={15} aria-hidden="true" /> Durée</dt><dd>{(estimate || reference).durationDays} j de jeu</dd></div>
      <div><dt><Scale size={15} aria-hidden="true" /> Potentiel</dt><dd>{number.format(reference.referenceDryGramsPerM2)} g secs/m²</dd></div>
      <div><dt><Gauge size={15} aria-hidden="true" /> Exigence</dt><dd>{reference.demand}</dd></div>
    </dl>
    <p className={styles.traits}><span>{reference.strength}</span><span>À surveiller · {reference.sensitivity.toLowerCase()}</span></p>
    {context && estimate && <p className={styles.context}>{context.zoneLabel} · {number.format(context.areaM2)} m²
      {estimate.estimatedDryGrams !== undefined ? ` · ≈ ${number.format(estimate.estimatedDryGrams)} g secs` : " · rendement à estimer"}</p>}
    {estimate && context?.clock && <p className={styles.context} data-cultivation-delay>
      Récolte dans ≈ {number.format(estimate.realHours)} h réelles après le semis.
    </p>}
    {context && !context.controlledLighting && <p className={styles.context}>{context.zoneLabel} · Éclairage à équiper</p>}
    {detailed && <details className={styles.details}>
      <summary>Hypothèses du profil</summary>
      <p>Référence en intérieur éclairé · {reference.durationDays} jours de jeu et {number.format(reference.referenceDryGramsPerM2)} g secs/m² dans les conditions de référence.</p>
      {context && estimate && estimatedHarvestDate && <p>{context.zoneLabel} · Récolte prévue à partir du {estimatedHarvestDate} en jeu.</p>}
      <p>Les valeurs sont des paramètres du jeu. Les conditions de la zone et les soins feront évoluer le potentiel du lot.</p>
    </details>}
  </div>;
}
