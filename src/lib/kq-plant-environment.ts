import type { KqCultureCycle } from "./kanab-quest-culture-cycle";
import type { KqRootNitrogen } from "./kq-root-nitrogen";

type Mineral = "N" | "P" | "K" | "Mg";
type Signals = Partial<Record<Mineral, KqRootNitrogen["status"]>>;
type Environment = {vigor:number; rootVigor:number; signals:Signals; observed:boolean; vitality?:number; directLight?:boolean};

/** Reuse authorized root receipts, never spend their points again.
 * The numbers below are simulation weights, not agronomic thresholds.
 */
export function kqPlantEnvironment(cycle: KqCultureCycle, at: number): Environment {
  let latest: KqCultureCycle["events"][number] | undefined;
  for (const event of cycle.events) {
    if (!event.openedAt || Date.parse(event.openedAt) > at || !Number.isFinite(at)) continue;
    if (!latest || Date.parse(event.openedAt) > Date.parse(latest.openedAt!)) latest = event;
  }
  const signals: Signals = {};
  const byMineral = { N: latest?.rootNitrogen, P: latest?.rootPK?.p, K: latest?.rootPK?.k, Mg: latest?.rootMg };
  let mineralFactor = 1;
  for (const mineral of Object.keys(byMineral) as Mineral[]) {
    const reading = byMineral[mineral];
    if (!reading || Date.parse(reading.at) > at) continue;
    signals[mineral] = reading.status;
    const share = Math.max(0, Math.min(1, reading.taken / reading.demand));
    const impeded = reading.deficiencyActive ? .58 : .72;
    const factor = reading.status === "access-limited" ? impeded + (1-impeded)*share
      : reading.status === "deficient" ? .48 + .42 * share
      : reading.status === "short" ? .84 + .16 * share
      : reading.status === "recovering" ? .95 : 1;
    mineralFactor = Math.min(mineralFactor, factor);
  }
  const water = latest?.irrigation?.waterPercent;
  const waterFactor = water === undefined ? 1 : water < 42 ? .52 + .48 * water / 42 : water >= 90 ? .75 : 1;
  const rootVigor=Math.min(mineralFactor,waterFactor);
  const vitality=latest?.plantVitality;
  const health=vitality===undefined||vitality>=75?1:.4+.6*vitality/75;
  // Use the tighter constraint for shared capture. Blocked absorption, dry roots and their signs
  // are not three separate penalties. Harvest compares two plants exposed to the same observations.
  return { vigor:Math.min(rootVigor,health), rootVigor, signals,
    observed: water !== undefined || Object.keys(signals).length > 0, ...(vitality===undefined?{}:{vitality}) };
}
