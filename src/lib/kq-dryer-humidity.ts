/** Relative humidity of the air, not the lot's moisture. Fictional game balance. */
export const KQ_DRYER_RH_TARGET = { min: 55, max: 60 } as const;
export type KqDryerHumidity = { start: number; peak: number; mid: number; end: number };

export function projectKqDryerHumidity(grams: number, capacity: number, roomM3: number, dehumidify: boolean, exhaust: boolean): KqDryerHumidity {
  const full = Math.min(150, Math.floor(100 * grams / capacity));
  const density = Math.min(12, Math.floor(grams * 2 / roomM3));
  const removal = (dehumidify ? Math.min(16, Math.floor(3200 / roomM3)) : 0)
    + (exhaust ? Math.min(9, Math.floor(2000 / roomM3)) : 0);
  const end = Math.max(KQ_DRYER_RH_TARGET.min, 58 + Math.ceil(full / 12) - Math.floor(removal * 3 / 4));
  const peak = Math.min(96, Math.max(59, end + 1, 58 + Math.ceil(full / 4) + density - removal));
  const mid = end + Math.floor((peak - end) * 45 / 100);
  return { start: 58, peak, mid, end };
}

/** Game-only drop near warmed supports. The early moisture peak remains a separate risk. */
export function projectKqDryerHeatedHumidity(room: KqDryerHumidity, heatAromaLoss: number): KqDryerHumidity {
  return { ...room, mid: Math.max(38, room.mid - Math.floor(heatAromaLoss * 3 / 4)),
    end: Math.max(38, room.end - heatAromaLoss) };
}

/** Game-only lingering humidity in unventilated areas, without creating a second peak. */
export function projectKqDryerStagnantHumidity(room: KqDryerHumidity, still: number, cells: number): KqDryerHumidity {
  const lag = Math.floor((8 * still + Math.floor(cells / 2)) / cells);
  const mid = Math.min(room.peak, room.mid + lag);
  return { ...room, mid, end: Math.min(mid, room.end + lag) };
}

/** Penalty applies only to the fraction of support cells without mixing. */
export function kqDryerHumidityRisk(humidity: KqDryerHumidity) {
  return Math.min(200, Math.max(0, humidity.peak - 65) * 8 + Math.max(0, humidity.mid - 60) * 4);
}

export function isKqDryerHumidity(value: unknown): value is KqDryerHumidity {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { start, peak, mid, end } = value as KqDryerHumidity;
  return start === 58 && [peak, mid, end].every(Number.isSafeInteger) && peak > start && peak <= 96
    && peak >= mid && mid >= end && end >= KQ_DRYER_RH_TARGET.min;
}

export const KQ_DRYER_RH_STAGES = { start: 0, peak: 0.15, mid: 0.55, end: 1 } as const;

export function estimateKqDryerRhAt(humidity: KqDryerHumidity, fraction: number): number {
  const keys = ["start", "peak", "mid", "end"] as const;
  const ratio = Math.min(1, Math.max(0, fraction));
  for (let i = 1; i < keys.length; i++) {
    const from = keys[i - 1], to = keys[i];
    if (ratio <= KQ_DRYER_RH_STAGES[to]) {
      const t = (ratio - KQ_DRYER_RH_STAGES[from]) / (KQ_DRYER_RH_STAGES[to] - KQ_DRYER_RH_STAGES[from]);
      return Math.round(humidity[from] + t * (humidity[to] - humidity[from]));
    }
  }
  return humidity.end;
}
