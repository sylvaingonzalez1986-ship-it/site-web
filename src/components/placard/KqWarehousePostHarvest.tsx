"use client";

import { KqHelpGrid, KqHelpNote } from "./KqHelpDashboard";
import { KqPrintedArt } from "./KqPrintedArt";
import Image from "next/image";
import { useId, useState, type ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Check, Grid2X2, Package, Plus, ShieldCheck, Snowflake, Sparkles, Wind, Zap } from "lucide-react";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { formatKqPostHarvestService, type KqPostHarvestService } from "@/lib/kq-postharvest-service";
import { failedDryers, operationalDryerView, postHarvestAsset } from "@/lib/kq-postharvest-maintenance";
import { KqPostHarvestMaintenance, type PostHarvestMaintenance } from "./KqPostHarvestMaintenance";
import type { KqStorageClimateBilling } from "@/lib/kanab-quest-business";
import { KQ_DRYER_AMBIENT_C, KQ_DEFAULT_DRYING_CLIMATE, KQ_DRYING_ROOM_HEIGHT_M, type KqDryingClimateSettings } from "@/lib/kanab-quest-drying-climate";
import { KqDryingClimateControls } from "./KqDryingClimateControls";
import { getKqPostHarvestDeviceBenefits, getKqPostHarvestTierBenefits, getKqWarehousePostHarvestProfile } from "@/lib/kanab-quest-post-harvest";
import { getKqPostHarvestDimensions, KQ_DRYER_MAX_BAYS, KQ_DRYER_BAY_COST_CENTS, KQ_DRYER_BAY_WIDTH_M, getKqWarehouseServiceZoneQuote, getKqWarehouseStorageClimateQuote, getKqWarehouseSummary, KQ_STORAGE_CLIMATE_KWH_PER_M2_MONTH, KQ_WAREHOUSE_SIMULATION, type KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import { KQ_WAREHOUSE_CATALOG, KQ_WAREHOUSE_TIERS, getKqWarehouseDevice, type KqWarehouseDevice } from "@/lib/kanab-quest-warehouse-catalog";
import { getKqWarehouseProductArtwork } from "@/lib/kanab-quest-warehouse-product-artwork";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import { getKqStorageProtectionPreview, KQ_STORAGE_PROTECTION_DEMO_DAYS } from "@/lib/kq-storage-protection-preview";
import { getKqDryingSupportCapacity } from "@/lib/kq-dryer-airflow";
import { getKqInstalledDryingMethods, type KqDryingMethod } from "@/lib/kq-drying-method";
import { getKqDryerHeatCoveragePermille } from "@/lib/kq-dryer-heat";
import { getKqDryerAppliance, getKqDryerAppliances } from "@/lib/kq-dryer-appliances";
import { KqDryerDisclosureHeading } from "./KqDryerDisclosureHeading";
import { KqDryerMachineThumbnail } from "./KqDryerMachineDrawing";
import type { KqDryerRoomForecast } from "@/lib/kq-dryer-room-forecast";
import type { KqDryerCell } from "@/lib/kq-dryer-plan-placement";
import { KqDryerAirPlan, type KqDryerMoveConfirmation } from "./KqDryerAirPlan";
import styles from "./KqWarehousePostHarvest.module.css";

type Props = {
  kind: "drying" | "storage";
  state: KqWarehouseState;
  installedState?: KqWarehouseState;
  billing?: KqStorageClimateBilling;
  serviceReadout?: KqPostHarvestService;
  maintenance?: PostHarvestMaintenance;
  onInspectFailed?: (assetId: string) => void;
  storageFreeUnits?: number;
  storage?: KqStorageSnapshot | null;
  storageReadFailed?: boolean;
  onOpenStorageLot?: (id: string, cellId: string) => void;
  storagePlanView?: ReturnType<typeof import("@/lib/kq-storage-cell-view").getKqStorageCellView>;
  locateStorageCell?: { id: string };
  disabled: boolean;
  onPlaceDevice: (device: KqWarehouseDevice) => void;
  onEditZone: (id: string) => void;
  onUpgradeZone: (id: string, deviceCode: string) => void;
  onMoveDryerObject?: (id: string, cell: KqDryerCell) => boolean;
  dryerClimateConfirmation?: KqDryerMoveConfirmation;
  dryerMoveConfirmation?: KqDryerMoveConfirmation;
  onExpandDryer?: () => void;
  onSetDryingClimate?: (settings: KqDryingClimateSettings) => void;
  onSetStorageClimate?: (code: string | null) => void;
  beforeConfiguration?: ReactNode;
  afterOverview?: ReactNode;
  roomActions?: ReactNode;
  roomForecast?: KqDryerRoomForecast;
  dryingClock?: { serverTime: number; cutoverAt?: string | null };
  roomControls?: boolean;
  view?: "room" | "shop" | "all";
};

const number = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const mass = (grams: number) => grams >= 1_000 ? `${number(grams / 1_000)} kg` : `${number(grams)} g`;
const tierIndex = (device: KqWarehouseDevice) => KQ_WAREHOUSE_TIERS.findIndex(tier => tier.code === device.tier);
const tierLabel = (device: KqWarehouseDevice) => KQ_WAREHOUSE_TIERS.find(tier => tier.code === device.tier)?.label ?? device.name;
// Both existing higher-capacity SKUs are priced from modular tray references, not branch hangers.
const dryingSupportNames: Record<string, string> = {
  "SJ-DRYIT90": "Filet suspendu",
  "SIM-DRYING-02": "Claies compactes",
  "SIM-DRYING-03": "Claies grande capacité",
};
const storageSupportNames: Record<string, string> = {
  "LP-SUPER-1L": "Bocaux en verre Le Parfait",
  "BROR-JARS-48": "Étagère de bocaux",
  "CURTEC-60L": "Fûts étanches CurTec",
};
const fixtureLabel = (device: KqWarehouseDevice) => dryingSupportNames[device.code] ?? storageSupportNames[device.code] ?? tierLabel(device);
const capacityPerM2 = (device: KqWarehouseDevice) => (device.zoneLayout?.unitsPerM2 ?? 0) * (device.zoneLayout?.capacityGramsPerUnit ?? 0);
const electricityCentsPerKwh = KQ_WAREHOUSE_SIMULATION.electricityCentsPerKwh;

function DeviceArt({ device, className, sizes = "180px" }: { device: KqWarehouseDevice; className?: string; sizes?: string }) {
  const artwork = getKqWarehouseProductArtwork(device.code);
  return artwork ? <Image src={artwork.src} alt="" width={512} height={512} sizes={sizes} className={className} /> : <Package size={64} aria-hidden="true" className={className} />;
}

function QualityBar({ value, max, label }: { value: number; max: number; label: string }) {
  return <div className={styles.qualityBar} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(max, Math.max(0, value))} aria-valuetext={`+${number(value)} point sur 10`}>
    <span style={{ width: `${Math.max(0, Math.min(100, value / max * 100))}%` }} />
  </div>;
}

function QualityComparison({ kind }: { kind: "drying" | "storage" }) {
  const [startingQuality, setStartingQuality] = useState(6);
  const inputId = useId();
  const drying = kind === "drying";
  return <section className={styles.comparison} aria-label="Comparer les gains de qualité" data-postharvest-comparison={kind}>
    <div className={styles.comparisonHeading}><div><h4>{drying ? "Le séchage fait la différence" : "Ce que chaque gamme apporte"}</h4><p>{drying ? "Compare le gain de chaque salle de séchage, pour la même qualité de départ." : "Compare les contenants et le climatiseur pour un lot déjà séché."}</p></div>
      <label className={styles.comparisonControl} htmlFor={inputId}><span>Qualité de départ <output htmlFor={inputId}>{number(startingQuality)} / 10</output></span><input id={inputId} type="range" min={0} max={10} step={.1} value={startingQuality} onChange={event => setStartingQuality(Number(event.target.value))} aria-valuetext={`${number(startingQuality)} sur 10`} data-quality-start /><small>Déplace le curseur pour comparer</small></label>
    </div>
    <div className={styles.comparisonTiers}>{KQ_WAREHOUSE_TIERS.map(tier => {
      const benefits = getKqPostHarvestTierBenefits(tier.code);
      const bonus = drying ? benefits.dryingQualityBonus : Math.round((benefits.storageQualityBonus + benefits.climateQualityBonus) * 100) / 100;
      const score = Math.min(10, Math.round((startingQuality + bonus) * 100) / 100);
      return <article className={styles.comparisonTier} key={tier.code} data-quality-tier={tier.code} data-result-score={score} data-quality-bonus={bonus} data-retention-percent={drying ? 0 : benefits.retentionPercent}>
        <h5>{tier.label}</h5><div className={styles.comparisonScore}><strong>{number(score)}<small> / 10</small></strong><span>{bonus > 0 ? `+${number(bonus)} ${bonus > 1 ? "points" : "point"} max.` : "Sans bonus"}</span></div>
        <div className={styles.comparisonTrack} role="meter" aria-label={`Qualité simulée, gamme ${tier.label}`} aria-valuemin={0} aria-valuemax={10} aria-valuenow={score}><span className={styles.comparisonBase} style={{ width: `${startingQuality * 10}%` }} /><span className={styles.comparisonGain} style={{ width: `${Math.max(0, score - startingQuality) * 10}%` }} /></div>
        <p>{drying ? "À la sortie du séchage" : "Après un affinage complet"}{startingQuality + bonus > 10 && <b>Plafond de 10 atteint</b>}</p>
        {!drying && <span className={styles.comparisonProtection}><ShieldCheck size={15} aria-hidden="true" /><strong>{benefits.retentionPercent} %</strong> de pertes en moins</span>}
      </article>;
    })}</div>
    <div className={styles.comparisonLegend}><span><i className={styles.comparisonBase} />Qualité de départ</span><span><i className={styles.comparisonGain} />Gain d’équipement</span></div>
    <p className={styles.comparisonFootnote}>{drying ? "Simulation pour les prochaines cultures, avec une salle entièrement équipée dans la gamme choisie." : "Simulation avant vieillissement, pour un lot entièrement protégé pendant tout l’affinage. Hors bonus des contenants individuels. Les protections du stockage et du climat se combinent ; leurs pourcentages ne s’additionnent pas."} La qualité finale reste plafonnée à 10.</p>
  </section>;
}

function DryerClimateFold({ fold, value, children }: { fold: boolean; value: string; children: ReactNode }) {
  return fold ? <details className={styles.dryerDetails} data-dryer-climate-details>
    <KqDryerDisclosureHeading kind="climate" title="Réglages du séchage" value={value} />
    {children}
  </details> : <>{children}</>;
}

function DryerEquipmentFold({ fold, count, failed, children }: { fold: boolean; count: number; failed: number; children: ReactNode }) {
  return fold ? <details className={`${styles.dryerDetails} ${styles.dryerUtility}`} data-dryer-equipment-details>
    <KqDryerDisclosureHeading kind="equipment" title="Matériel installé" value={failed ? `${failed} en panne` : String(count)} />
    <div className={styles.dryerEquipment}>{children}</div>
  </details> : <>{children}</>;
}

function StorageClimateFold({ fold, installed, failed, children }: { fold: boolean; installed: boolean; failed?: boolean; children: ReactNode }) {
  return fold ? <details className={`${styles.dryerDetails} ${styles.dryerUtility}`} data-storage-climate-details>
    <KqDryerDisclosureHeading kind="climate" title="Climatisation" value={failed ? "En panne" : installed ? "Installée" : "Non installée"} />
    {children}
  </details> : <>{children}</>;
}

export function KqWarehousePostHarvest({ kind, state, installedState = state, billing, serviceReadout, maintenance, onInspectFailed, storageFreeUnits, storage, storageReadFailed, onOpenStorageLot, storagePlanView, locateStorageCell, disabled, onPlaceDevice, onEditZone, onUpgradeZone, onSetStorageClimate, onSetDryingClimate, onExpandDryer, onMoveDryerObject, dryerMoveConfirmation, dryerClimateConfirmation, beforeConfiguration, afterOverview, roomActions, roomForecast, dryingClock, roomControls = false, view = "all" }: Props) {
  const [pickedMethod, setPickedMethod] = useState<KqDryingMethod>();
  const [pickedGrams, setPickedGrams] = useState<number>();
  const drying = kind === "drying";
  const showRoom = view !== "shop", showShop = view !== "room";
  const saleItems = KQ_WAREHOUSE_CATALOG.filter(device => device.kind === kind && device.zoneLayout && device.purchasable !== false);
  const devices = saleItems.filter(device => !getKqDryerAppliance(device.code));
  const applianceDevices = saleItems.filter(device => getKqDryerAppliance(device.code));
  const stopped = failedDryers(installedState, serviceReadout);
  const effective = operationalDryerView(state, stopped);
  const appliances = getKqDryerAppliances(effective);
  const zones = (state.serviceZones ?? []).filter(zone => zone.kind === kind);
  const listedZones = roomControls ? (installedState.serviceZones ?? []).filter(zone => zone.kind === kind) : zones;
  const summary = getKqWarehouseSummary(state);
  const cooler = installedState.storageClimateCode
    ? postHarvestAsset(serviceReadout, "storage:" + installedState.storageClimateCode) : undefined;
  const coolerFailed = cooler?.failed && installedState.storageClimateCode === state.storageClimateCode;
  const forecast = coolerFailed ? { ...effective, storageClimateCode: undefined } : effective;
  const profile = getKqWarehousePostHarvestProfile(forecast);
  const capacity = drying ? summary.dryingCapacityGrams : summary.storageCapacityGrams;
  const installedCapacity = drying ? getKqWarehouseSummary(installedState).dryingCapacityGrams : capacity;
  const installedMethods = drying && roomControls ? getKqInstalledDryingMethods(installedState) : [];
  const method = pickedMethod && installedMethods.includes(pickedMethod) ? pickedMethod : installedMethods[0];
  const methodCapacity = method ? getKqDryingSupportCapacity(installedState, method) : 0;
  const trial = method && methodCapacity > 0 ? {
    method, methods: installedMethods, capacity: methodCapacity,
    grams: Math.max(1, Math.min(methodCapacity, pickedGrams ?? (Math.round(summary.estimatedHarvestGrams) || Math.round(methodCapacity / 2)))),
  } : undefined;
  const area = drying ? summary.dryingAreaM2 : summary.storageAreaM2;
  const { columns, rows } = getKqPostHarvestDimensions(state, kind);
  const qualityBonus = drying ? profile.dryingQualityBonus : profile.storageQualityBonus;
  const maxBonus = Math.max(.01, ...devices.map(device => getKqPostHarvestDeviceBenefits(device.code).qualityBonus));
  const dominantZone = [...zones].sort((a, b) => getKqWarehouseServiceZoneQuote(b).capacityGrams - getKqWarehouseServiceZoneQuote(a).capacityGrams)[0];
  const representative = getKqWarehouseDevice(dominantZone?.deviceCode ?? "") ?? devices[0];
  const climateDevices = KQ_WAREHOUSE_CATALOG.filter(device => device.room === "storage" && device.kind === "climate" && device.purchasable !== false);
  const currentClimate = climateDevices.find(device => device.code === state.storageClimateCode);
  const climateQuote = getKqWarehouseStorageClimateQuote(state);
  const installedClimate = getKqWarehouseStorageClimateQuote(installedState);
  const climateChanged = climateQuote.code !== installedClimate.code || climateQuote.areaM2 !== installedClimate.areaM2;
  const installedMonthlyCents = cooler?.failed ? 0 : billing?.monthlyCostCents ?? installedClimate.monthlyCents;
  const nextBilling = billing?.nextBillingAt ? new Date(billing.nextBillingAt) : null;
  const totalBonus = profile.storageQualityBonus + profile.climateQualityBonus;
  const climateProtection = !drying && view === "shop" && currentClimate
    ? getKqStorageProtectionPreview(forecast) : null;

  const climateControls = drying && onSetDryingClimate && <DryerClimateFold fold={roomControls} value={`${state.dryingClimate?.heat && (appliances === undefined || appliances.some(code => getKqDryerAppliance(code)?.control === "heat"))
      ? state.dryingClimate.temperatureC ?? KQ_DRYER_AMBIENT_C : KQ_DRYER_AMBIENT_C} °C`}>
      <KqDryingClimateControls clock={dryingClock} draft={state.dryingClimate} installed={installedState.dryingClimate}
        initial={KQ_DEFAULT_DRYING_CLIMATE} hasRack={capacity > 0} appliances={getKqDryerAppliances(state)} availableAppliances={appliances}
        heatCoveragePermille={state.dryingApplianceLayout === 1 ? getKqDryerHeatCoveragePermille(effective, { columns, rows }) : undefined}
        capacityGrams={trial?.capacity ?? capacity} trialGrams={trial?.grams} roomM3={columns * rows * KQ_DRYING_ROOM_HEIGHT_M} estimatedDryGrams={summary.estimatedHarvestGrams}
        disabled={disabled} onChange={onSetDryingClimate} confirmation={dryerClimateConfirmation} />
    </DryerClimateFold>;
  const composedDryer = roomControls && drying;
  const composedStorage = roomControls && !drying && view === "room";
  const installedStorageClimate = climateDevices.find(device => device.code === installedClimate.code);
  const roomStats = <dl className={styles.dryerStats}>
    <div><dt>Capacité installée</dt><dd>{mass(installedCapacity)}{drying ? " équiv. sec" : ""}</dd></div>
    {drying && installedCapacity !== capacity && <div><dt>Capacité au devis</dt><dd>{mass(capacity)} équiv. sec</dd></div>}
    <div><dt>Surface de sol disponible</dt><dd>{number(columns * rows - area)} m²</dd></div>
    <div><dt>Surface</dt><dd>{columns * rows} m²</dd></div>
  </dl>;

  return <section className={styles.section} data-post-harvest={kind} data-postharvest-room={kind} data-sylvain-target={kind} tabIndex={-1} data-postharvest-view={view} aria-label={view === "shop" ? drying ? "Boutique du Séchoir" : "Boutique du Stockage" : drying ? "Salle de séchage" : "Salle de stockage et affinage"}>
    {beforeConfiguration}
    {showRoom && <>
    {composedDryer ? <>
      {stopped.size > 0 && <p className={styles.dryerDraftNotice} role="status">En panne : {listedZones.filter(zone => stopped.has(zone.id)).map(zone => getKqDryerAppliance(zone.deviceCode)?.name).join(", ")}. Ouvre « Matériel installé » pour vérifier chaque appareil.</p>}
      <div className={styles.dryerWorkbench} data-dryer-workbench>
        <div className={styles.dryerWorkArea}>
          <div className={styles.dryerScene}>
            <KqDryerAirPlan actions={roomActions} state={state} failed={stopped} installedState={installedState} disabled={disabled} onMove={onMoveDryerObject} confirmation={dryerMoveConfirmation}
              roomForecast={roomForecast} trial={trial} onTrialMethod={setPickedMethod} onTrialGrams={setPickedGrams} />
          </div>
          <section className={styles.dryerConsole} aria-label="Capacité et réglages du séchoir" data-dryer-console>
            {roomStats}
            {state.dryerBays !== installedState.dryerBays && <p className={styles.dryerDraftNotice} role="status">Extension au devis</p>}
            {climateControls}
          </section>
        </div>
      </div>
      <div className={styles.dryerLots} data-dryer-lots tabIndex={-1}>
        {afterOverview ?? <p className={styles.dryerEmptyLots}><Package size={18} aria-hidden="true" />Aucun lot au séchoir</p>}
      </div>
    </> : composedStorage ? <div className={styles.dryerWorkbench} data-storage-workbench>
      <div className={styles.dryerWorkArea}>
        <div className={styles.dryerScene}>
          <KqDryerAirPlan actions={roomActions} kind="storage" state={state} installedState={installedState} disabled={disabled}
            onMove={onMoveDryerObject} confirmation={dryerMoveConfirmation} storage={storage} onOpenStorageLot={onOpenStorageLot} storagePlanView={storagePlanView} locateStorageCell={locateStorageCell} />
        </div>
        <section className={styles.dryerConsole} aria-label="Capacité et climat du stockage" data-storage-console data-loic-storage-status={storageReadFailed ? "unavailable" : !storage ? "loading" : "ready"} data-sylvain-target="storage-overview" tabIndex={-1}>
          <dl className={styles.dryerStats}>
            <div><dt>Place libre pour les lots</dt><dd>{typeof storageFreeUnits === "number" ? mass(storageFreeUnits / 10) : "À vérifier"}</dd></div>
            <div><dt>Sol libre</dt><dd>{number(columns * rows - area)} m²</dd></div>
            <div><dt>Surface</dt><dd>{columns * rows} m²</dd></div>
          </dl>
          <div className={styles.storageClimateSummary}>
            {installedStorageClimate && <DeviceArt device={installedStorageClimate} className={styles.storageClimateThumb} sizes="48px" />}
            <div><strong>{installedStorageClimate ? `Climatisation · ${tierLabel(installedStorageClimate)}` : "Sans climatisation"}</strong>
              {cooler?.failed ? <small data-storage-fault role="status">En panne · protection suspendue. Ouvre « Climatisation ».</small> : installedStorageClimate && <small>{formatKqCash(installedMonthlyCents)} / mois de jeu</small>}
            </div>
          </div>
        </section>
      </div>
    </div> : <>{afterOverview}{climateControls}</>}
    {composedDryer && <details className={`${styles.dryerDetails} ${styles.dryerUtility}`} data-dryer-extension>
      <KqDryerDisclosureHeading kind="extension" title="Agrandir le séchoir" value={`${columns * rows} m²`} />
      {onExpandDryer && state.floor && ((installedState.dryerBays ?? 0) < KQ_DRYER_MAX_BAYS
        ? <button type="button" className={styles.primary} onClick={onExpandDryer} disabled={disabled || state.dryerBays !== installedState.dryerBays}>
            Agrandir de {KQ_DRYER_BAY_WIDTH_M * rows} m² · {formatKqCash(KQ_DRYER_BAY_COST_CENTS)}
          </button>
        : <p>Surface maximale atteinte.</p>)}
    </details>}
    {roomControls && !drying && !composedStorage && state.postHarvestLayout === 1 && <p data-kq-room-floor>
      {number(area)} m² occupés sur {columns * rows} m² dans cette salle
    </p>}
    <DryerEquipmentFold fold={composedDryer || composedStorage} count={listedZones.length} failed={drying ? stopped.size : 0}>
    {!(composedDryer || composedStorage) && <div className={styles.sectionHeading}><div><h4>{drying ? "Mes zones de séchage" : "Mes zones de stockage"}</h4></div><span className={styles.count}>{zones.length} zone{zones.length > 1 ? "s" : ""}</span></div>}
    {listedZones.length > 0 ? <div className={styles.zones}>{listedZones.map(zone => {
      const identity = getKqZoneIdentity(drying && roomControls ? installedState : state, zone.id);
      const device = getKqWarehouseDevice(zone.deviceCode)!;
      const quote = getKqWarehouseServiceZoneQuote(zone);
      const appliance = getKqDryerAppliance(device.code);
      const benefit = getKqPostHarvestDeviceBenefits(device.code);
      const upgrades = view === "room" ? [] : devices.filter(candidate => tierIndex(candidate) > tierIndex(device));
      if (appliance) {
        const observed = serviceReadout?.drying;
        const installed = installedState.serviceZones?.some(item => item.kind === "drying" && item.id === zone.id && item.deviceCode === zone.deviceCode);
        const recordedAsset = installed ? postHarvestAsset(serviceReadout, "dry:" + zone.id) : undefined;
        const seconds = recordedAsset?.seconds ?? (installed && observed && Object.hasOwn(observed, zone.id) ? observed[zone.id] : undefined);
        return <article className={styles.zone} key={zone.id} data-post-harvest-zone={zone.id} data-drying-appliance-installed={device.code}>
          <div className={styles.zoneIdentity}><KqDryerMachineThumbnail code={device.code} /><div><h5>{device.name}</h5>
            <small>{device.watts.toLocaleString("fr-FR")} W · installé dans le Séchoir</small>
            {seconds !== undefined && <small data-postharvest-service="drying">Service relevé : {formatKqPostHarvestService(seconds)}{recordedAsset ? " (cet exemplaire)" : ""}</small>}
            {recordedAsset && stopped.has(zone.id) &&
              <small data-dryer-fault role="status">En panne · aucun effet sur les prochains lots</small>}</div>
            {!(roomControls && appliance.control === "airflow") && <button type="button" className={styles.iconButton} disabled={disabled} onClick={() => onEditZone(zone.id)}
              aria-label={`Emplacement : ${device.name}`}><Grid2X2 size={18} aria-hidden="true" /></button>}
          </div>
          {recordedAsset && maintenance && <KqPostHarvestMaintenance key={recordedAsset.assetId} asset={recordedAsset}
            name={device.name} maintenance={maintenance} />}
        </article>;
      }
      return <article className={styles.zone} key={zone.id} data-post-harvest-zone={zone.id}>
        <div className={styles.zoneIdentity}><DeviceArt device={device} className={styles.zoneArt} sizes="96px" /><div><small>{fixtureLabel(device)}</small><h5><b className={styles.zoneNumber} style={{ backgroundColor: identity?.color }} aria-label={identity?.label ?? "Zone"} data-zone-number={identity?.number}>{identity?.number ?? "Zone"}</b><span>{number(quote.areaM2)} m²</span></h5><span>{mass(quote.capacityGrams)}{drying ? " équiv. sec" : ""} de capacité</span></div><button className={styles.iconButton} type="button" disabled={disabled} onClick={() => onEditZone(zone.id)} aria-label={`Configurer la ${(identity?.label ?? "zone").toLowerCase()}`}><Grid2X2 size={18} aria-hidden="true" /></button></div>
        <div className={styles.zoneBonus}><Sparkles size={15} aria-hidden="true" /><span>Bonus de cette gamme</span><strong>+{number(benefit.qualityBonus)} / 10</strong></div>
        {view === "room" ? null : upgrades.length > 0 ? <div className={styles.upgrades}>{upgrades.map(upgrade => <button type="button" className={styles.upgradeButton} key={upgrade.code} disabled={disabled} onClick={() => onUpgradeZone(zone.id, upgrade.code)} data-postharvest-upgrade={zone.id} data-device-code={upgrade.code}><span><ArrowUp size={15} aria-hidden="true" />Améliorer · {fixtureLabel(upgrade)}</span><small>{mass(capacityPerM2(upgrade) * quote.areaM2)} · +{number(getKqPostHarvestDeviceBenefits(upgrade.code).qualityBonus)} / 10</small></button>)}</div> : <div className={styles.maximum}><Check size={16} aria-hidden="true" />Meilleure gamme installée sur le plan</div>}
      </article>;
    })}</div> : <div className={styles.empty}><Grid2X2 size={28} aria-hidden="true" /><div><strong>{drying ? "Ta salle de séchage reste à dessiner" : "Organise tes contenants dans une salle dédiée"}</strong><p>{state.serviceZones === undefined ? "Le matériel historique reste comptabilisé. Choisis une gamme ci-dessous pour organiser les salles sur le plan." : roomControls ? "Dans la boutique de la pièce, choisis le matériel du premier poste." : "Choisis une gamme ci-dessous, puis dessine la zone sur le plan."}</p></div><ArrowDown size={21} aria-hidden="true" /></div>}
    </DryerEquipmentFold>


    </>}
    {showShop && <>
    <div className={styles.sectionHeading}><div><h4>{drying ? "Supports de séchage" : "Contenants et rangements"}</h4><p>Compare la capacité, la qualité et le prix par m². L’achat se confirme dans le devis.</p></div></div>
    <div className={styles.catalog}>{devices.map(device => {
      const benefit = getKqPostHarvestDeviceBenefits(device.code);
      const owned = state.equipment.find(item => item.code === device.code)?.quantity ?? 0;
      const placed = zones.filter(zone => zone.deviceCode === device.code).reduce((sum, zone) => sum + getKqWarehouseServiceZoneQuote(zone).devices.reduce((total, line) => total + line.quantity, 0), 0);
      return <article className={styles.product} key={device.code} data-post-harvest-device={device.code}>
        <div className={styles.productVisual}><DeviceArt device={device} className={styles.productArt} /><span className={styles.tierBadge}>{tierIndex(device) + 1}<small>/ 3</small></span><span className={styles.productOwned}>{placed} sur le plan · {owned} possédé{owned > 1 ? "s" : ""}</span></div>
        <div className={styles.productBody}><h5>{fixtureLabel(device)}</h5><div className={styles.productCapacity}><Package size={17} aria-hidden="true" /><strong>{mass(capacityPerM2(device))}<small> / m²</small></strong></div><div className={styles.productQuality}><span><Sparkles size={14} aria-hidden="true" />Qualité à la sortie</span><strong>+{number(benefit.qualityBonus)} / 10</strong></div><QualityBar value={benefit.qualityBonus} max={maxBonus} label={`Bonus de qualité, ${device.name}`} />{!drying && <p className={styles.protection}><ShieldCheck size={14} aria-hidden="true" />{benefit.retentionPercent > 0 ? `${number(benefit.retentionPercent)} % de pertes en moins` : "Protection de base"}</p>}<p className={styles.productDescription}>{drying ? device.tier === "economy" ? "Une première salle à petit budget." : device.tier === "standard" ? "Plus de capacité et un premier gain de qualité." : "Le meilleur bonus de séchage de la gamme." : device.tier === "economy" ? "24 bocaux de 50 g pour les premiers lots." : device.tier === "standard" ? "48 bocaux de 50 g pour séparer les petits lots." : "4 fûts de 3 kg pour les gros lots. Un seul lot par fût."}</p></div>
        <footer className={styles.productFooter}><div><strong>{formatKqCash(device.priceCents * (device.zoneLayout?.unitsPerM2 ?? 1))}</strong><small>{drying ? "par m² de matériel · hors pose" : "prix du jeu par m² · hors pose"}</small></div><button type="button" className={styles.primary} disabled={disabled} onClick={() => onPlaceDevice(device)} data-warehouse-place-device={device.code}><Plus size={16} aria-hidden="true" />{roomControls ? "Ajouter un poste" : "Tracer cette zone"}</button></footer>
      </article>;
    })}</div>
    {drying && <><div className={styles.sectionHeading}><div><h4>Appareils du Séchoir</h4>
      <p>Un appareil par fonction. Les prix sont ceux du jeu. Le coût d’installation figure au devis.</p></div></div>
      <div className={styles.catalog}>{applianceDevices.map(device => {
        const appliance = getKqDryerAppliance(device.code)!;
        const instances = (installedState.serviceZones ?? []).filter(zone => zone.kind === "drying" && zone.deviceCode === device.code);
        const installed = instances.length > 0;
        const service = instances.length === 1 ? postHarvestAsset(serviceReadout, "dry:" + instances[0].id) : undefined;
        const quoted = !installed && zones.some(zone => zone.deviceCode === device.code);
        const replacing = zones.some(zone => getKqDryerAppliance(zone.deviceCode)?.control === appliance.control && zone.deviceCode !== device.code);
        const owned = state.equipment.some(item => item.code === device.code && item.quantity > 0);
        return <article className={styles.product} key={device.code} data-drying-appliance-product={device.code}>
          <div className={styles.productBody}><h5 className={styles.dryerProductTitle}><KqDryerMachineThumbnail code={device.code} />{device.name}</h5>
            <p>{device.watts.toLocaleString("fr-FR")} W{appliance.control === "dehumidify" ? " simulés" : ""} · 1 case
              {appliance.nominalAirflowM3h && <> · jusqu’à {appliance.nominalAirflowM3h} m³/h (fiche fabricant)</>}</p>
            <p className={styles.productDescription}>{device.specification}</p>
          </div>
          <footer className={styles.productFooter}><div><strong>{owned ? "Déjà possédé" : formatKqCash(device.priceCents)}</strong><small>Matériel · hors pose</small></div>
            {service?.failed && maintenance?.adapter.replace && onInspectFailed
              ? <button type="button" data-postharvest-inspect className={styles.primary} onClick={() => onInspectFailed(service.assetId)}>Réparer ou remplacer</button>
              : <button type="button" className={styles.primary} disabled={disabled || installed || quoted || capacity <= 0}
              onClick={() => onPlaceDevice(device)}>{installed ? "Installé" : quoted ? "Au devis" : replacing ? "Remplacer au devis" : "Installer au devis"}</button>}</footer>
        </article>;
      })}</div>{capacity <= 0 && <p>Installe d’abord un filet ou des claies.</p>}</>}
    </>}

    {!drying && onSetStorageClimate && <StorageClimateFold fold={composedStorage} installed={!!installedStorageClimate} failed={cooler?.failed}>
    <section className={styles.climate} aria-label="Climatisation du stockage" data-storage-climate-section>
      <div className={styles.climateIntro}><div className={styles.climateMark}><Snowflake size={29} aria-hidden="true" /></div><div><h4>Une température mieux régulée</h4><p>Le climatiseur complète les contenants : il soutient l’affinage et ralentit les pertes de qualité pendant la conservation. Son électricité se paie chaque mois, selon la surface de stockage.</p></div><span className={styles.climateStatus}>{currentClimate ? <><Check size={15} aria-hidden="true" />{tierLabel(currentClimate)} · sur le plan</> : "Sans climatiseur sur le plan"}</span></div>
      <div className={styles.climateBilling}>
        <div className={styles.climateCurrent} data-storage-climate-current data-monthly-cents={installedMonthlyCents} data-area-m2={billing?.areaM2 ?? installedClimate.areaM2}>
          <span className={styles.eyebrow}><Zap size={14} aria-hidden="true" />Installation actuelle</span>
          {cooler?.failed ? <strong>Climatisation en panne</strong> : <strong>{formatKqCash(installedMonthlyCents)}<small> / mois de jeu</small></strong>}
          <p>{cooler?.failed ? "Protection suspendue, consommation arrêtée. Seule l’électricité déjà consommée reste à payer." : installedClimate.code ? `${number(installedClimate.areaM2)} m² × ${formatKqCash(installedClimate.centsPerM2)} / m² · ${number(installedClimate.monthlyKwh)} kWh par mois` : "Aucun climatiseur installé : aucune consommation. Le matériel en réserve ne consomme pas."}</p>
          {serviceReadout?.storage && serviceReadout.storage.code===installedClimate.code && <small data-postharvest-service="storage">
            Service relevé : {formatKqPostHarvestService(cooler?.seconds ?? serviceReadout.storage.seconds)}{cooler ? " (cet exemplaire)." : " (relevé du modèle)."}
          </small>}
          {showRoom && cooler && installedStorageClimate && maintenance &&
            <KqPostHarvestMaintenance key={cooler.assetId} asset={cooler} name={installedStorageClimate.name} maintenance={maintenance} />}
          {billing && (installedClimate.code || billing.accruedCents > 0 || billing.outstandingCents > 0) && <div className={styles.climateDue}>
            <span>Consommation engagée <b>{formatKqCash(billing.accruedCents)}</b></span>
            {(billing.transitionCreditCents ?? 0) > 0 && <span>Crédit sur les prochaines factures <b>{formatKqCash(billing.transitionCreditCents!)}</b></span>}
            {nextBilling && Number.isFinite(nextBilling.getTime()) && <span>Prochaine facture <b>{nextBilling.toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</b></span>}
            {billing.outstandingCents > 0 && <span className={styles.climateDebt}>Factures restant à payer <b>{formatKqCash(billing.outstandingCents)}</b></span>}
          </div>}
        </div>
        {climateChanged && <div className={styles.climatePreview} data-storage-climate-preview data-monthly-cents={coolerFailed ? 0 : climateQuote.monthlyCents} data-area-m2={climateQuote.areaM2}>
          <span className={styles.eyebrow}>Après enregistrement du plan</span>
          <strong>{formatKqCash(coolerFailed ? 0 : climateQuote.monthlyCents)}<small> / mois de jeu</small></strong>
          <p>{coolerFailed ? "Changer la surface ne répare pas le climatiseur." : climateQuote.code ? `${number(climateQuote.areaM2)} m² × ${formatKqCash(climateQuote.centsPerM2)} / m² · ${number(climateQuote.monthlyKwh)} kWh par mois` : "Le retrait arrête la consommation à l’enregistrement. L’électricité déjà consommée reste à payer."}</p>
          <small>Prévision · les modifications ne sont pas encore installées.</small>
        </div>}
        <p className={styles.climateBillingNote}>Période comptable de 30 jours de jeu. La prochaine échéance est indiquée ci-dessus. Électricité : {formatKqCash(electricityCentsPerKwh)} / kWh. Facturation au prorata du temps en service, même sans culture active. Débit automatique à l’échéance ; tout impayé rejoint les charges d’électricité à régler.{(billing?.transitionCreditCents ?? 0) > 0 ? " Le crédit déduit la climatisation déjà incluse dans tes anciennes cultures en cours." : ""}</p>
      </div>
      {showShop && <>
      {zones.length === 0 && <p className={styles.climateRequirement}>Place d’abord une zone de stockage sur le plan pour y installer un climatiseur.</p>}
      <div className={styles.climateChoices}>{climateDevices.map(device => {
        const benefits = getKqPostHarvestDeviceBenefits(device.code);
        const selected = device.code === currentClimate?.code;
        const owned = (state.equipment.find(item => item.code === device.code)?.quantity ?? 0) > 0;
        const consumption = KQ_STORAGE_CLIMATE_KWH_PER_M2_MONTH[device.code];
        const monthly = getKqWarehouseStorageClimateQuote({ ...state, storageClimateCode: device.code });
        return <article className={styles.climateCard} data-selected={selected} data-storage-climate-card={device.code} data-monthly-cents={monthly.monthlyCents} data-area-m2={area} data-kwh-per-m2={consumption} data-cents-per-m2={consumption * electricityCentsPerKwh} key={device.code}>
          <DeviceArt device={device} className={styles.climateArt} sizes="110px" /><div><h5>{tierLabel(device)}</h5><span className={styles.climatePower}><Zap size={12} aria-hidden="true" />{number(consumption)} kWh / m² / mois</span></div>
          <div className={styles.climateBenefit}><span><Sparkles size={14} aria-hidden="true" />+{number(benefits.qualityBonus)} / 10</span><span><ShieldCheck size={14} aria-hidden="true" />{number(benefits.retentionPercent)} % de pertes en moins</span></div>
          <div className={styles.climateRunningCost}><span>Électricité · chaque mois de jeu</span><strong>{formatKqCash(consumption * electricityCentsPerKwh)}<small> / m²</small></strong><p>{area > 0 ? `${formatKqCash(monthly.monthlyCents)} pour tes ${number(area)} m²` : "Le total dépend de la surface à aménager"}</p></div>
          <strong className={styles.climatePrice}>{owned ? "Déjà possédé" : formatKqCash(device.priceCents)}<small>{owned ? "Réutilisable dans le plan" : "Matériel · hors pose"}</small></strong>
          {selected && coolerFailed && cooler && maintenance?.adapter.replace && onInspectFailed
            ? <button type="button" data-postharvest-inspect className={styles.primary} onClick={() => onInspectFailed(cooler.assetId)}>Réparer ou remplacer</button>
            : <button type="button" className={selected ? styles.selectedButton : styles.primary} aria-pressed={selected} disabled={disabled || selected || zones.length === 0} onClick={() => onSetStorageClimate(device.code)} data-storage-climate={device.code}>{selected ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{selected ? "Choisi sur le plan" : owned ? "Installer" : "Ajouter à la salle"}</button>}
        </article>;
      })}</div>
      </>}
      {climateProtection && <section className={styles.protectionExample} aria-label="Comparer le vieillissement du même lot" data-storage-protection-example>
        <h5>Le même lot après {KQ_STORAGE_PROTECTION_DEMO_DAYS} jours de jeu</h5>
        <dl>
          <div><dt>Sans climatisation</dt><dd>{number(climateProtection.withoutClimate.terpeneRetentionPercent)} % de l’indice aromatique conservés</dd></div>
          <div><dt>Avec la climatisation choisie</dt><dd>{number(climateProtection.planned.terpeneRetentionPercent)} % de l’indice aromatique conservés</dd></div>
        </dl>
        <p>Exemple simulé : 50 g dans le même bocal. Une installation ralentit les pertes futures ; elle ne récupère pas les arômes déjà perdus.</p>
      </section>}
      {showRoom && currentClimate && <button type="button" className={styles.removeClimate} disabled={disabled} onClick={() => onSetStorageClimate(null)} data-storage-climate-remove>Retirer le climatiseur du plan · conserver en réserve</button>}
    </section></StorageClimateFold>}
    {(drying ? showShop : composedStorage ? false : showRoom || roomControls && showShop) && <details className={styles.qualityGuide} data-postharvest-guide={kind}>
      <summary>Comprendre les gammes et les gains de qualité</summary>
      <div className={styles.qualityGuideBody}>
        <ol className={styles.journey} aria-label="Parcours après la récolte">
          <li><KqPrintedArt kind="harvest" className={styles.journeyArt} sizes="120px" /><div><strong>Récolte</strong><small>La qualité de départ</small></div><ArrowRight className={styles.journeyArrow} size={17} aria-hidden="true" /></li>
          <li aria-current={drying ? "step" : undefined} data-current={drying}><KqPrintedArt kind="help-culture" className={styles.journeyArt} sizes="120px" /><div><strong>Séchage</strong><small>Préparer la qualité</small></div><ArrowRight className={styles.journeyArrow} size={17} aria-hidden="true" /></li>
          <li aria-current={!drying ? "step" : undefined} data-current={!drying}><KqPrintedArt kind="warehouse" className={styles.journeyArt} sizes="120px" /><div><strong>Stockage · affinage</strong><small>Affiner et conserver</small></div><ArrowRight className={styles.journeyArrow} size={17} aria-hidden="true" /></li>
          <li><KqPrintedArt kind="help-quality" className={styles.journeyArt} sizes="120px" /><div><strong>Jury</strong><small>Évaluer le lot affiné</small></div><ArrowRight className={styles.journeyArrow} size={17} aria-hidden="true" /></li>
          <li><KqPrintedArt kind="help-workshop" className={styles.journeyArt} sizes="120px" /><div><strong>Atelier</strong><small>Transformer le lot</small></div></li>
        </ol>

        <div className={styles.hero}>
          <div className={styles.heroCopy}>
            <h3>{drying ? "Salle de séchage" : "Stockage & affinage"}</h3>
            <p>{drying ? "Améliore ta salle pour préparer des récoltes de meilleure qualité avant leur affinage." : "Des contenants adaptés et une salle climatisée pour développer la qualité pendant l’affinage, puis mieux la préserver."}</p>
          </div>
          <div className={styles.roomVisual} data-has-climate={!drying && !!currentClimate} aria-hidden="true">
            <span className={styles.wallSign}>{drying ? "SÉCHAGE" : "CONSERVATION"}</span>
            <div className={styles.window}><i /><i /></div>
            <div className={styles.floor} />
            {representative && <DeviceArt device={representative} className={styles.roomDevice} sizes="(max-width: 640px) 180px, 230px" />}
            {!drying && currentClimate ? <DeviceArt device={currentClimate} className={styles.roomClimate} sizes="110px" /> : <div className={styles.roomSymbol}>{drying ? <Wind size={27} /> : <Snowflake size={27} />}</div>}
            <span className={styles.visualCaption}>{zones.length > 0 ? `${zones.length} zone${zones.length > 1 ? "s" : ""} sur le plan` : "À aménager sur le plan"}</span>
          </div>
        </div>

        <div className={styles.metrics} aria-label="Configuration de la salle">
          <div><span><Grid2X2 size={15} aria-hidden="true" />Surface aménagée</span><strong>{number(area)} <small>m²</small></strong></div>
          <div><span><Package size={15} aria-hidden="true" />{drying ? "Capacité de séchage" : "Capacité des contenants"}</span><strong>{mass(capacity)}</strong><small>{drying ? "Équiv. sec · par passage en salle" : "Équivalent fleurs"}</small></div>
          <div><span><Sparkles size={15} aria-hidden="true" />{drying ? "Bonus de séchage" : "Bonus d’affinage"}</span><strong>+{number(qualityBonus)} <small>/ 10</small></strong><QualityBar value={qualityBonus} max={maxBonus} label={drying ? "Bonus de qualité du séchage" : "Bonus de qualité des contenants"} /></div>
        </div>

        <KqHelpGrid art="help-quality" items={[
          { label: "Qualité finale", value: "10 / 10 maximum", art: "help-quality" },
          { label: drying ? "Bonus de séchage" : "Gains d’affinage", value: drying ? "Cultures lancées après installation" : "Progressifs", detail: drying ? "Selon matériel et capacité de la salle." : "Gamme supérieure : meilleur bonus, pertes ralenties.", art: drying ? "help-culture" : "warehouse" },
          { label: "Lots déjà en cours", value: drying ? "Bonus conservé" : "Temps restant amélioré", detail: drying ? "Les cultures lancées gardent leur bonus de séchage." : "Effet dès l’installation.", art: "help-time" },
        ]} />
        <QualityComparison kind={kind} />
        {!drying && <>
          <div className={styles.qualityEquation} aria-label="Bonus de qualité de la configuration"><span><Package size={17} aria-hidden="true" />Stockage <b>+{number(profile.storageQualityBonus)}</b></span><i>+</i><span><Snowflake size={17} aria-hidden="true" />Climat <b>+{number(profile.climateQualityBonus)}</b></span><i>=</i><span className={styles.qualityTotal}>Bonus potentiel<strong>+{number(totalBonus)} / 10</strong></span></div>
          <KqHelpNote>Hors bonus des contenants individuels. Les protections du stockage et du climat se combinent sans additionner leurs pourcentages.</KqHelpNote>
        </>}
      </div>
    </details>}
  </section>;
}
