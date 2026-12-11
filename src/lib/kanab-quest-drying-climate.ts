import { getKqDryerAppliance, normalizeKqDryerSwitches } from "./kq-dryer-appliances";
/** Fictional thermostat and durations; not a real drying protocol. */
export const KQ_DRYER_AMBIENT_C = 18;
export const KQ_DRYER_MAX_C = 26;
export const KQ_DRYER_MINUTES_PER_GAME_DAY = 240;
export const isKqDryerTarget = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= KQ_DRYER_AMBIENT_C && value <= KQ_DRYER_MAX_C;
export type KqDryingClimateSettings = { heat: boolean; dehumidify: boolean; airflow: boolean; exhaust?: boolean; temperatureC?: number };

export type KqDryingLoad = { estimatedDryGrams: number; capacityGrams: number; roomM3: number };
type KqDryingClimateResult = KqDryingClimateSettings & {
  baseMinutes: number;
  qualityDeltaCenti: number;
  wattHours: number;
};

export type KqDryingClimateBatch = KqDryingClimateResult &
  ({ version: 1; load?: never; appliances?: never }
    | { version: 2; load: KqDryingLoad; appliances?: never }
    | { version: 3; load: KqDryingLoad; appliances: string[] }
    | { version: 4; load: KqDryingLoad; appliances: string[]; exhaust: boolean }
    | { version: 5; load: KqDryingLoad; appliances?: string[]; temperatureC: number; heatAromaLoss: number; heatCoveragePermille?: number });

// The room can hold more racks as it grows, but its air is not moved for free.
export const KQ_DRYING_ROOM_HEIGHT_M = 2.5;
// Keep in parity with the database authoring table. Durations use the game's
// original clock basis and must be accelerated only once for a sped-up run.
const balance = [
  [450, -15], // Passive: slow, some quality lost while the room stagnates.
  [360,   0], // Moving air alone.
  [330,   5], // Dehumidification alone.
  [300,  20], // Dehumidification and air, no heating.
  [360, -45], // Heat without moisture removal or air.
  [300, -20], // Warm air; faster, with a quality trade-off.
  [270, -25], // Heat plus dehumidification without circulation.
  [240,  -5], // All devices: quickest, not the best quality.
] as const;

export const KQ_DEFAULT_DRYING_CLIMATE: KqDryingClimateSettings = { heat: false, dehumidify: false, airflow: true };

export function isKqDryingClimateSettings(value: unknown): value is KqDryingClimateSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const entry = value as KqDryingClimateSettings;
  return Object.keys(value).every(key => ["heat", "dehumidify", "airflow", "exhaust", "temperatureC"].includes(key))
    && typeof entry.heat === "boolean" && typeof entry.dehumidify === "boolean" && typeof entry.airflow === "boolean"
    && (!Object.hasOwn(value, "exhaust") || typeof entry.exhaust === "boolean")
    && (!Object.hasOwn(value, "temperatureC") || isKqDryerTarget(entry.temperatureC));
}

function validLoad(load: KqDryingLoad): boolean {
  return [load.estimatedDryGrams, load.capacityGrams, load.roomM3].every(n => Number.isSafeInteger(n) && n > 0)
    && load.estimatedDryGrams <= 10_000_000 && load.capacityGrams <= 10_000_000 && load.roomM3 <= 2_500;
}

export function projectKqDryingClimate(settings: KqDryingClimateSettings, load?: KqDryingLoad, codes?: readonly string[], heatCoveragePermille?: number): KqDryingClimateBatch {
  settings = normalizeKqDryerSwitches(settings, codes);
  const thermostat = !!load && validLoad(load) && isKqDryerTarget(settings.temperatureC);
  const target = settings.temperatureC ?? KQ_DRYER_AMBIENT_C;
  const thermalSteps = thermostat && settings.heat ? target - KQ_DRYER_AMBIENT_C : 0;
  if (thermostat && thermalSteps === 0) settings = { ...settings, heat: false };
  const effective = thermostat ? { ...settings, heat: false } : settings;
  const idx = Number(effective.heat) * 4 + Number(settings.dehumidify) * 2 + Number(settings.airflow);
  let [baseMinutes, qualityDeltaCenti]: [number, number] = [...balance[idx]];
  if (load && validLoad(load)) {
    const { estimatedDryGrams: grams, capacityGrams: capacity, roomM3: volume } = load;
    const light = grams * 4 <= capacity && grams <= volume * 4;
    const crowded = grams * 4 >= capacity * 3;
    const vapor = grams >= volume * 6;
    if (light && settings.airflow && !effective.heat && !settings.dehumidify) qualityDeltaCenti += 15;
    if (light && settings.dehumidify) qualityDeltaCenti -= 20;
    if (crowded) {
      baseMinutes += settings.airflow ? 30 : 90;
      qualityDeltaCenti -= settings.airflow ? 5 : 20;
    }
    if ((crowded || vapor) && !settings.dehumidify) {
      baseMinutes += 60;
      qualityDeltaCenti -= 25;
    }
    // Air replacement relieves part of the humidity penalty, not the
    // separate crowding/circulation penalty. No second bonus with a dehumidifier.
    if (settings.exhaust && !settings.dehumidify && (crowded || vapor)) {
      const listedFlow = codes?.map(getKqDryerAppliance).find(item => item?.control === "exhaust")?.nominalAirflowM3h ?? 0;
      const relief = Math.min(45, Math.floor(listedFlow * 30 / volume));
      baseMinutes -= relief;
      qualityDeltaCenti += Math.floor(relief / 3);
    }
    if (volume > 350) {
      baseMinutes += settings.airflow ? 30 : 90;
      qualityDeltaCenti -= settings.airflow ? 5 : 15;
    }
  }
  let watts = (settings.heat ? 450 : 0) + (settings.dehumidify ? 200 : 0) + (settings.airflow ? 45 : 0);
  if (codes !== undefined) {
    watts = 0;
    for (const code of codes) {
      const device = getKqDryerAppliance(code);
      if (!device || !settings[device.control]) continue;
      watts += device.watts;
      if (!thermostat || device.control !== "heat") {
        baseMinutes += device.effectMinutes;
        qualityDeltaCenti += device.qualityCenti;
      }
    }
  }
  const { temperatureC: _target, ...switches } = settings;
  if (thermostat && load) {
    // Preserve load, circulation and room effects; replace legacy heating by the setpoint.
    // Earlier snapshots without coverage keep the original full-room thermostat.
    const coverage = thermalSteps > 0 ? heatCoveragePermille : undefined;
    const fraction = coverage ?? 1000;
    const minutes = 16 * KQ_DRYER_MINUTES_PER_GAME_DAY + (baseMinutes - 360) * 4
      - Math.floor(thermalSteps * KQ_DRYER_MINUTES_PER_GAME_DAY * fraction / 1000);
    return { ...switches, version: 5, load, temperatureC: target, heatAromaLoss: Math.floor(thermalSteps * 2 * fraction / 1000),
      ...(coverage !== undefined ? { heatCoveragePermille: coverage } : {}),
      baseMinutes: minutes, qualityDeltaCenti, wattHours: Math.round(watts * minutes / 60),
      ...(codes === undefined ? {} : { appliances: [...codes].sort() }) };
  }
  const result = { ...switches, baseMinutes, qualityDeltaCenti, wattHours: Math.round(watts * baseMinutes / 60) };
  return load && validLoad(load)
    ? codes !== undefined
      ? typeof settings.exhaust === "boolean"
        ? { ...result, version: 4, exhaust: settings.exhaust, load, appliances: [...codes].sort() }
        : { ...result, version: 3, load, appliances: [...codes].sort() }
      : { ...result, version: 2, load }
    : { ...result, version: 1 };
}

export function isKqDryingClimateBatch(value: unknown): value is KqDryingClimateBatch {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const batch = value as KqDryingClimateBatch;
  const { heat, dehumidify, airflow, exhaust } = batch;
  if (!isKqDryingClimateSettings({ heat, dehumidify, airflow }) || ![1, 2, 3, 4, 5].includes(batch.version)) return false;
  if (batch.version === 4 ? typeof exhaust !== "boolean" : batch.version !== 5 && Object.hasOwn(batch, "exhaust")) return false;
  if (batch.version === 5 ? !isKqDryerTarget(batch.temperatureC) || !Number.isSafeInteger(batch.heatAromaLoss)
    : Object.hasOwn(batch, "temperatureC") || Object.hasOwn(batch, "heatAromaLoss")) return false;
  if (Object.hasOwn(batch, "heatCoveragePermille") && (batch.version !== 5 || !heat || !Number.isInteger(batch.heatCoveragePermille)
    || batch.heatCoveragePermille! < 0 || batch.heatCoveragePermille! > 1000)) return false;
  if (batch.version !== 1 && (!batch.load || typeof batch.load !== "object" || Object.keys(batch.load).length !== 3 || !validLoad(batch.load))) return false;
  if (batch.version === 1 && batch.load !== undefined) return false;
  if (batch.version < 3 && batch.appliances !== undefined) return false;
  if ((batch.version === 3 || batch.version === 4 || batch.appliances !== undefined) && (!Array.isArray(batch.appliances) || !batch.appliances.every(code => getKqDryerAppliance(code))
    || new Set(batch.appliances.map(code => getKqDryerAppliance(code)?.control)).size !== batch.appliances.length)) return false;
  const projection = projectKqDryingClimate({ heat, dehumidify, airflow, ...(exhaust !== undefined ? { exhaust } : {}), ...(batch.version === 5 ? { temperatureC: batch.temperatureC } : {}) }, batch.load, batch.appliances, batch.version === 5 ? batch.heatCoveragePermille : undefined);
  return projection.version === batch.version && projection.heat === heat && projection.dehumidify === dehumidify && projection.airflow === airflow && projection.exhaust === exhaust
    && (batch.version !== 5 || projection.version === 5 && projection.heatAromaLoss === batch.heatAromaLoss)
    && ["baseMinutes", "qualityDeltaCenti", "wattHours"].every(key => projection[key as keyof KqDryingClimateBatch] === batch[key as keyof KqDryingClimateBatch]);
}
