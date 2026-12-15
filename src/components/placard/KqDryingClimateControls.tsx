"use client";

import { useId, useState } from "react";
import { Droplets, Fan, Thermometer, Wind } from "lucide-react";
import {
  KQ_DRYER_AMBIENT_C, KQ_DRYER_MAX_C, KQ_DRYER_MINUTES_PER_GAME_DAY, projectKqDryingClimate,
  type KqDryingClimateSettings,
} from "@/lib/kanab-quest-drying-climate";
import { kqGameDeadlineMs } from "@/lib/kanab-quest-game-clock";
import { realHoursLabel } from "./kq-duration-label";
import { getKqDryerAppliance, normalizeKqDryerSwitches } from "@/lib/kq-dryer-appliances";
import type { KqDryerMoveConfirmation } from "./KqDryerAirPlan";
import { KqDryerDisclosureHeading } from "./KqDryerDisclosureHeading";
import styles from "./KqWarehousePostHarvest.module.css";

const controls = [
  { key: "airflow", label: "Brassage", Icon: Fan },
  { key: "exhaust", label: "Extraction", Icon: Wind },
  { key: "dehumidify", label: "Déshumidificateur", Icon: Droplets },
] as const;
const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

export function KqDryingClimateControls({ clock, draft, installed, initial, hasRack, capacityGrams, roomM3, estimatedDryGrams, appliances, availableAppliances = appliances, heatCoveragePermille, trialGrams, disabled, onChange, confirmation }: {
  clock?: { serverTime: number; cutoverAt?: string | null };
  draft?: KqDryingClimateSettings;
  installed?: KqDryingClimateSettings;
  initial: KqDryingClimateSettings;
  appliances?: readonly string[];
  availableAppliances?: readonly string[];
  heatCoveragePermille?: number;
  trialGrams?: number;
  capacityGrams: number;
  roomM3: number;
  estimatedDryGrams: number;
  hasRack: boolean;
  disabled: boolean;
  confirmation?: KqDryerMoveConfirmation;
  onChange: (settings: KqDryingClimateSettings) => void;
}) {
  const settings = normalizeKqDryerSwitches(draft ?? initial, appliances);
  const temperatureId = useId();
  const loadId = useId();
  const [pickedGrams, setPickedGrams] = useState<number>();
  const limit = Math.max(1, Math.round(capacityGrams));
  const defaultGrams = estimatedDryGrams > 0 ? Math.round(estimatedDryGrams) : Math.round(limit / 2);
  const grams = Math.max(1, Math.min(limit, trialGrams ?? pickedGrams ?? defaultGrams));
  const hasHeater = appliances === undefined || appliances.some(code => getKqDryerAppliance(code)?.control === "heat");
  // Keep the installed switches in the player's draft. A fault only changes the preview.
  const available = (control: string) => availableAppliances === undefined || availableAppliances.some(code => getKqDryerAppliance(code)?.control === control);
  const target = hasHeater && settings.heat ? settings.temperatureC ?? KQ_DRYER_AMBIENT_C : KQ_DRYER_AMBIENT_C;
  const trial = { ...settings, temperatureC: target };
  const load = { estimatedDryGrams: grams, capacityGrams: limit, roomM3 };
  const preview = projectKqDryingClimate(trial, load, availableAppliances, heatCoveragePermille);
  // Keep the saved thermostat absent for a legacy lot. Adding 18 °C selects a different time model.
  const baseline = installed && projectKqDryingClimate(installed, load, availableAppliances, heatCoveragePermille);
  const comparing = baseline && (baseline.version !== preview.version || baseline.baseMinutes !== preview.baseMinutes);
  const days = preview.baseMinutes / KQ_DRYER_MINUTES_PER_GAME_DAY;
  function realWait(baseMinutes: number) {
    // The warehouse clock is for new settings, never for committed lot deadlines.
    const cutover = clock?.cutoverAt ? Date.parse(clock.cutoverAt) : undefined;
    if (!clock || !Number.isFinite(clock.serverTime) || Number.isNaN(cutover)) return "Temps réel à confirmer";
    const end = kqGameDeadlineMs(clock.serverTime, baseMinutes * 60_000, cutover);
    return `≈ ${realHoursLabel((end - clock.serverTime) / 60_000)}`;
  }
  const pending = draft?.temperatureC !== undefined && (["temperatureC", "heat", ...controls.map(item => item.key)] as const)
    .some(key => installed?.[key] !== draft[key]);

  if (!hasRack) return <p className={styles.thermalNote}>Installe un support pour régler le séchage.</p>;
  return <section className={styles.dryingClimate} data-drying-climate aria-label="Climat du séchoir">
    <label className={styles.comparisonControl} htmlFor={temperatureId}>
      <span><span className={styles.thermalLabel}><Thermometer size={18} aria-hidden="true" />Température cible</span>
        <output htmlFor={temperatureId} data-drying-temperature>{target} °C</output></span>
      <input id={temperatureId} type="range" data-drying-thermostat min={KQ_DRYER_AMBIENT_C} max={KQ_DRYER_MAX_C} value={target} disabled={disabled || !hasHeater || !available("heat")}
        aria-valuetext={`${target} degrés dans le jeu`}
        aria-describedby={!hasHeater || !available("heat") ? `${temperatureId}-heater` : undefined}
        onChange={event => {
          const temperatureC = event.target.valueAsNumber;
          onChange({ ...trial, temperatureC, heat: temperatureC > KQ_DRYER_AMBIENT_C });
        }} />
      {hasHeater && !available("heat") && <small id={`${temperatureId}-heater`}>Chauffage en panne. La consigne est conservée mais ne chauffe plus.</small>}
      {!hasHeater && <small id={`${temperatureId}-heater`}>Installe un chauffage pour régler la température.</small>}
    </label>
    <dl className={styles.dryingForecast} aria-label="Prévision de séchage" aria-live="polite">
      <div><dt>{comparing ? "Durée proposée" : "Durée estimée"}</dt><dd data-drying-duration={days}>{decimal.format(days)} j de jeu<small> {realWait(preview.baseMinutes)}</small></dd></div>
      <div><dt>Arômes perdus par chauffe</dt><dd data-drying-heat-loss={preview.version === 5 ? preview.heatAromaLoss : 0}>
        {`${preview.version === 5 ? preview.heatAromaLoss : 0} pts / 100`}</dd></div>
    </dl>
    {comparing && <p className={styles.thermalNote} data-drying-comparison aria-live="polite">
      Réglage enregistré : <strong>{decimal.format(baseline.baseMinutes / KQ_DRYER_MINUTES_PER_GAME_DAY)} j de jeu {realWait(baseline.baseMinutes)}</strong> à charge et équipement identiques, hors effet du support.
      {baseline.version !== 5 && preview.version === 5 && " Adopter une consigne change le calcul de durée, même sans chauffage."}
      {" "}Les lots déjà au séchage gardent leur échéance.
    </p>}
    <p className={styles.thermalNote}>{trialGrams !== undefined ? `Lot d’essai : ${decimal.format(grams)} g · ` : ""}Repère : 14–20 jours de jeu, hors effet du support.</p>
    {pending && <p className={styles.thermalNote} role="status">À enregistrer · prochains lots uniquement</p>}
    {draft?.temperatureC === undefined && <button type="button" className={styles.secondary} disabled={disabled}
      onClick={() => onChange({ ...trial, heat: trial.temperatureC > KQ_DRYER_AMBIENT_C && trial.heat })}>Adopter ce réglage</button>}
    {confirmation && <div className={styles.dryerFanConfirm}>
      {confirmation.error && <p role="alert">{confirmation.error}</p>}
      <button type="button" className={styles.primary} data-dryer-climate-save disabled={confirmation.disabled || confirmation.pending} onClick={confirmation.onSave}>
        {confirmation.pending ? "Enregistrement…" : confirmation.uncertain ? "Vérifier l’enregistrement" : "Enregistrer · 0 €"}
      </button>
      {!confirmation.uncertain && <button type="button" className={styles.secondary} disabled={confirmation.pending} onClick={confirmation.onCancel}>Annuler</button>}
    </div>}
    <details className={styles.dryerDetails}>
      <KqDryerDisclosureHeading kind="trial" title={trialGrams === undefined ? "Appareils et charge d’essai" : "Appareils"} value={trialGrams === undefined ? `${decimal.format(grams)} g` : undefined} />
      <div className={styles.dryingControls} role="group" aria-label="Appareils du séchoir">{controls.filter(({ key }) =>
        appliances === undefined ? key !== "exhaust" : appliances.some(code => getKqDryerAppliance(code)?.control === key)
      ).map(({ key, label, Icon }) =>
        <button key={key} type="button" className={settings[key] ? styles.selectedButton : styles.primary} data-drying-control={key}
          aria-pressed={settings[key] === true} disabled={disabled || !available(key)} onClick={() => onChange({ ...trial, [key]: !settings[key] })}>
          <Icon size={16} aria-hidden="true" />{label}{!available(key) && " · En panne"}
        </button>
      )}</div>
      {trialGrams === undefined && <label className={styles.comparisonControl} htmlFor={loadId}>
        <span>Charge d’essai <output htmlFor={loadId}>{decimal.format(grams)} / {decimal.format(limit)} g secs éq.</output></span>
        <input id={loadId} type="range" min={1} max={limit} value={grams} onChange={event => setPickedGrams(event.target.valueAsNumber)}
          aria-valuetext={`${decimal.format(grams)} grammes secs équivalents`} data-drying-load />
      </label>}
    </details>
  </section>;
}
