"use client";
import {kqZoneLiquidAdvice} from "@/lib/kq-bed-liquid-advice";

import { projectKqRoomEquipment } from "@/lib/kq-warehouse-room-equipment";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Sprout } from "lucide-react";
import type { ReactNode } from "react";
import { KQ_BUDDIES, KQ_STAGES } from "@/lib/kanab-quest-game";
import { getBuddieArtwork } from "@/lib/buddie-artwork";
import { getKqBuddieRotationRemaining, type KqBuddieRotation } from "@/lib/kanab-quest-buddie-rotation";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { getKqWarehouseZoneQuote, getKqWarehouseDimensions, KQ_WAREHOUSE_UNLIT_CODE, type KqWarehouseState, type KqWarehouseZone } from "@/lib/kanab-quest-warehouse";
import { applyKqBuddieYield, getKqBuddieCultivationProfile, KQ_CULTIVATION_EVENTS } from "@/lib/kanab-quest-buddie-cultivation";
import type { KqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import type { KqWarehouseCondition } from "@/lib/kanab-quest-warehouse-condition";
import { getKqWarehouseStationCoverage } from "@/lib/kanab-quest-warehouse-stations";
import { getKqWarehouseAirCoverage } from "@/lib/kanab-quest-warehouse-air";
import { getKqWarehouseDevice, KQ_WAREHOUSE_TIERS } from "@/lib/kanab-quest-warehouse-catalog";
import { getKqWarehouseOption, KQ_WAREHOUSE_OPTION_FAMILIES } from "@/lib/kanab-quest-warehouse-options";
import type { KqWarehouseCareNeed, KqWarehouseIrrigationNetwork } from "@/lib/kanab-quest-warehouse-care";
import { hasActiveIrrigationCare, nutritionNeedReason } from "@/lib/kq-warehouse-care-presentation";
import styles from "./KqWarehouse.module.css";
import { KqPrintedArt } from "./KqPrintedArt";
import type { KqProductionReservation } from "@/lib/kanab-quest-production-reservation";

export type { KqWarehouseActiveRun as KqWarehouseCultureSummary } from "@/lib/supabase/kanab-quest-warehouse-backend";
import type { KqWarehouseActiveRun as KqWarehouseCultureSummary } from "@/lib/supabase/kanab-quest-warehouse-backend";
export type KqWarehouseBuddies = { ownedBuddieCodes: string[]; buddieRotation?: KqBuddieRotation };
export const warehouseCultureHref = (zoneId: string, runId?: string) => `/arene/placard?view=game&zone=${encodeURIComponent(zoneId)}${runId ? `&run=${encodeURIComponent(runId)}` : "&campaign=1"}`;
export const warehouseCampaignHref = (runId?: string, chooseVariety = false, zoneId?: string) => `/arene/placard?view=game&campaign=1${runId ? `&run=${encodeURIComponent(runId)}` : chooseVariety ? "&focus=variety" : ""}${zoneId ? `&zone=${encodeURIComponent(zoneId)}` : ""}`;
export function warehouseCultureStage(run: KqWarehouseCultureSummary) {
  if (run.cultureCycle && run.stageIndex < 5) {
    return KQ_CULTIVATION_EVENTS.find(event => event.id === run.cultureCycle?.stage)?.label ?? "En culture";
  }
  return KQ_STAGES[run.stageIndex]?.replace("Séchage & affinage", "Séchage") ?? "En cours";
}

const tierLabel = (tier: (typeof KQ_WAREHOUSE_TIERS)[number]["code"]) =>
  KQ_WAREHOUSE_TIERS.find(level => level.code === tier)?.label;

export function KqZoneInstalledEquipment({ state, zoneId, network, onAir, compact = false }: {
  state: KqWarehouseState; zoneId: string; network?: KqWarehouseIrrigationNetwork; onAir?: () => void; compact?: boolean;
}) {
  const zone = state.zones.find(item => item.id === zoneId);
  if (!zone) return <p>Matériel au devis, pas encore installé.</p>;
  const light = getKqWarehouseDevice(zone.lightingCode);
  const air = getKqWarehouseAirCoverage(state);
  const coverage = air?.zones[zoneId];
  const airCodes = Array.from(new Set(air
    ? air.cells.flatMap(cell => cell.zoneId === zoneId && cell.code ? [cell.code] : [])
    : [zone.airCode]));
  const airModels = airCodes.flatMap(code => {
    const device = getKqWarehouseDevice(code);
    return device ? [`${device.name} · ${tierLabel(device.tier)}`] : [];
  });
  const link = network?.zones.find(item => item.zoneId === zoneId);
  const station = network?.stations.find(item => item.stationId === link?.stationId);
  const options = (zone.optionCodes ?? []).flatMap(code => {
    const option = getKqWarehouseOption(code);
    return option && option.family !== "water" ? [option] : [];
  });
  return <section className={styles.zoneEquipment} aria-label="Matériel installé" data-culture-zone-equipment={zoneId}>
    {!compact && <h4>Matériel installé</h4>}
    <dl>
      <div><dt>Éclairage</dt><dd>{light ? `${light.name} · ${tierLabel(light.tier)}` : zone.lightingCode === KQ_WAREHOUSE_UNLIT_CODE ? "Non installé" : "Modèle indisponible"}</dd></div>
      <div><dt>Ventilation</dt><dd>{coverage ? `${coverage.coveredAreaM2} / ${coverage.areaM2} m² desservis`
        : airModels.length ? "Extracteur de la zone" : "Aucun extracteur identifié"}
        {airModels.length > 0 && <small>{airModels.join(" ; ")}</small>}</dd></div>
      <div><dt>Arrosage</dt><dd>{!network && state.stationPlacements?.some(item => item.code === "SIM-WATER-03") ? "Non vérifié" : link?.status === "connected" && station
        ? station.status === "broken" ? "Centrale en panne" : (link.powerBlocked || station.status === "unpowered") ? "Centrale raccordée, hors tension" : "Centrale raccordée"
        : "Manuel"}</dd></div>
      {options.map(option => <div key={option.code}><dt>{KQ_WAREHOUSE_OPTION_FAMILIES.find(item => item.code === option.family)?.label}</dt>
        <dd>{option.name}<small>Gamme : {tierLabel(option.tier)}</small></dd></div>)}
    </dl>
    {onAir && coverage && <button className={styles.secondary} type="button" onClick={onAir}>Voir le flux d’air</button>}
  </section>;
}

export function KqZoneCareShortcut({ run, need, onCare, lastNutritionAt }: {
  lastNutritionAt?:string|null;
  run?: KqWarehouseCultureSummary; need?: KqWarehouseCareNeed; onCare?: (action: "water" | "nutrition" | "details") => void;
}) {
  if (!run) return null;
  const engaged = hasActiveIrrigationCare(need);
  const water = !engaged && need?.status === "care";
  const advice = kqZoneLiquidAdvice(run.cultureCycle,need,lastNutritionAt);
  const nutrition = !engaged && !nutritionNeedReason(need) && advice.actionable;
  const status = engaged ? "Soin déjà prévu"
    : need?.status === "excess" ? "Drainage à vérifier"
      : [water && "Arrosage à prévoir", nutrition && advice.label].filter(Boolean).join(" · ");
  return <div className={styles.zoneCareShortcut} data-culture-zone-status>
    <p><strong>{warehouseCultureStage(run)}</strong>{status ? ` · ${status}` : ""}</p>
    {onCare && <div className={styles.zoneCareActions}>
      {(water || !nutrition) && <button type="button" className={water ? styles.primary : styles.secondary}
        data-zone-care-action={water ? "water" : "details"} onClick={() => onCare(water ? "water" : "details")}>{water ? "Arroser" : "Voir les soins"}</button>}
      {nutrition && <button type="button" className={water ? styles.secondary : styles.primary}
        data-zone-care-action="nutrition" onClick={() => onCare("nutrition")}>Choisir un apport</button>}
    </div>}
  </div>;
}

export function KqWarehouseCulture({ zone, state, zoneIdentity, run, runs, buddies, disabled, dirty, legacy, onReviewPlan, onManage, onEquipment, completedRunId, previewBuddieCode, condition, productionReservation, prepareAction, showBuddieDock, installedState, network, need, onCare, onAir }: {
  state: KqWarehouseState; zone: KqWarehouseZone; run?: KqWarehouseCultureSummary; runs: KqWarehouseCultureSummary[];
  zoneIdentity: KqZoneIdentity | null;
  buddies: KqWarehouseBuddies | null; disabled: boolean; dirty: boolean; legacy: boolean;
  onReviewPlan: () => void; onManage: () => void; completedRunId?: string;
  onEquipment?: () => void;
  previewBuddieCode?: string | null;
  condition?: KqWarehouseCondition;
  productionReservation?: KqProductionReservation | null;
  prepareAction?: ReactNode;
  showBuddieDock?: boolean;
  installedState: KqWarehouseState;
  network?: KqWarehouseIrrigationNetwork;
  need?: KqWarehouseCareNeed;
  onCare?: (action: "water" | "nutrition" | "details") => void;
  onAir?: () => void;
}) {
  const air = state.airPlacements ? getKqWarehouseAirCoverage(state)?.zones[zone.id] : undefined;
  const room = state.roomEquipment?.length ? projectKqRoomEquipment(state, getKqWarehouseDimensions(state), state.roomEquipment).zones : undefined;
  const quote = getKqWarehouseZoneQuote(zone, 2, condition, air, getKqWarehouseStationCoverage(state)?.zones[zone.id], 1, room?.[zone.id]);
  if (productionReservation?.zoneId === zone.id) return <div className={styles.culturePanel} data-warehouse-production-zone={zone.id}>
    <KqPrintedArt kind="staff-production" sizes="320px" />
    <div className={styles.cultureIdentity}><small>{zoneIdentity?.label} · {zone.width * zone.height} m²</small><h3>Production autonome</h3></div>
    <KqZoneInstalledEquipment state={installedState} zoneId={zone.id} network={network} onAir={onAir} />
    <p className={styles.help}>{productionReservation.enabled ? "Cette zone est gérée par le personnel." : "Circuit en pause : la zone reste réservée aux lots ou tâches à terminer."} Elle ne participe pas aux campagnes ni aux concours.</p>
    <div className={styles.cultureCosts}><span>Potentiel matériel / cycle<strong>{quote.estimatedHarvestGrams.toLocaleString("fr-FR")} g</strong></span><span>Charges / cycle<strong>{formatKqCash(quote.operatingCostCents)}</strong></span></div>
    <p className={styles.help}>Bonus qualité du matériel : +{quote.qualityBonus} pts. La récolte dépend aussi de la compétence du salarié.{dirty ? " Aperçu du devis, avant installation." : ""}</p>
    {onEquipment && <button type="button" className={styles.secondary} disabled={disabled} data-warehouse-production-equipment onClick={onEquipment}>Choisir le matériel</button>}
    {dirty ? <button type="button" className={styles.primary} onClick={onReviewPlan}>Voir le devis du plan</button> : <Link className={styles.primary} aria-disabled={disabled || undefined} onClick={event => { if (disabled) event.preventDefault(); }} href="/arene/placard?view=staff">Voir le personnel<ArrowRight size={16} aria-hidden="true" /></Link>}
  </div>;
  const buddie = KQ_BUDDIES.find(item => item.code === (run?.buddieCode ?? previewBuddieCode ?? zone.buddieCode));
  const profile = buddie && !run ? getKqBuddieCultivationProfile(buddie.code) : null;
  const busy = (code: string) => runs.some(item => item.buddieCode === code && (item.zoneId !== zone.id || item.bedReleasedForDrying));
  const waiting = (code: string) => getKqBuddieRotationRemaining(code, buddies?.buddieRotation?.recentBuddieCodes ?? []);
  const canStart = !!buddie && !!buddies?.ownedBuddieCodes.includes(buddie.code) && !busy(buddie.code) && !waiting(buddie.code) && zone.active && !legacy && !runs.some(item => !item.bedReleasedForDrying && (!item.zoneId || item.zoneId === zone.id));
  const artwork = buddie ? getBuddieArtwork(buddie.code) : "";
  const identity = <div className={styles.cultureIdentity}><small><b className={styles.zoneNumber} style={{ background: zoneIdentity?.color }} aria-label={zoneIdentity?.label ?? "Zone"} data-zone-number={zoneIdentity?.number}>{zoneIdentity?.number ?? "Zone"}</b> · {zone.width * zone.height} m²</small><h3>{buddie?.name ?? "Choisis ton Buddie"}</h3></div>;
  return <div className={styles.culturePanel} data-warehouse-culture={zone.id}>
    {identity}
    <KqZoneCareShortcut run={run} need={need} lastNutritionAt={network?.zones.find(z=>z.zoneId===zone.id)?.lastNutritionAt} onCare={onCare} />
    {prepareAction}
    <KqZoneInstalledEquipment state={installedState} zoneId={zone.id} network={network} onAir={onAir} />
    <div className={styles.culturePortrait}>{artwork ? <Image src={artwork} alt={buddie!.name} width={320} height={240} /> : <Sprout size={48} />}{!run && <span>{zone.active ? "À préparer" : "En pause"}</span>}</div>
    {profile && <div className={styles.buddieProfile} data-warehouse-buddie-profile={profile.buddieCode}>
      <dl><div><dt>Rendement estimé</dt><dd>{(applyKqBuddieYield(quote.estimatedHarvestGrams, profile) / quote.areaM2).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g/m²</dd></div><div><dt>CBD potentiel</dt><dd>{profile.cannabinoidTargets.cbd.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %</dd></div><div><dt>Terpènes potentiels</dt><dd>{profile.terpenePotentialPercent.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %</dd></div></dl>
      <small>{profile.terpeneNotes.join(" · ")} · simulation{previewBuddieCode ? " · Choisis sa zone sur le plan" : ""}</small>
    </div>}
    {run ? <><progress aria-label="Progression de la culture" value={run.stageIndex + 1} max={KQ_STAGES.length} />{dirty ? <button type="button" className={styles.primary} data-warehouse-culture-action="review" onClick={onReviewPlan}>Voir le devis du plan</button> : disabled ? <button type="button" className={styles.primary} disabled>Reprendre</button> : <Link className={styles.primary} data-warehouse-culture-action="resume" href={warehouseCultureHref(zone.id, run.leaderRunId ?? run.runId)}>{run.campaignId ? "Reprendre la campagne" : "Reprendre"}<ArrowRight size={16} /></Link>}</> : <>
      {!buddie && showBuddieDock && <p className={styles.help}>{buddies?.ownedBuddieCodes.length === 0 ? "Ta collection est vide." : "Choisis une carte dans le carrousel des Buddies."}</p>}
      {buddie && !busy(buddie.code) && !!waiting(buddie.code) && <p className={styles.help}>Rotation : joue {waiting(buddie.code)} autre{waiting(buddie.code) > 1 ? "s" : ""} Buddie{waiting(buddie.code) > 1 ? "s" : ""} avant de le reprendre.</p>}
      {buddie && busy(buddie.code) && <p className={styles.help}>{runs.some(item => item.buddieCode === buddie.code && item.bedReleasedForDrying) ? "Son lot est au Séchoir. Choisis un autre Buddie pour semer maintenant." : "Ce Buddie est déjà dans une autre zone."}</p>}
      <div className={styles.cultureCosts}><span>Charges / cycle<strong>{formatKqCash(quote.operatingCostCents)}</strong></span><span>Par m²<strong>{formatKqCash(Math.round(quote.operatingCostCents / quote.areaM2))}</strong></span></div>
      {dirty ? <button type="button" className={styles.primary} data-warehouse-culture-action="review" onClick={onReviewPlan}>Voir le devis du plan</button> : canStart ? <p className={styles.help}>Prête pour la prochaine campagne.</p> : runs.some(item => !item.bedReleasedForDrying) ? <p className={styles.help}>La prochaine campagne commencera après les cultures en cours.</p> : null}
      {!zone.active && <p className={styles.help}>Active cette zone dans Aménager.</p>}
      {completedRunId && !dirty && !disabled && <Link className={styles.secondary} href={warehouseCultureHref(zone.id, completedRunId)}>Dernière récolte</Link>}
    </>}
    <button type="button" className={styles.secondary} disabled={disabled} onClick={onManage}>Aménager</button>
  </div>;
}
