import type { KqCultureCycle } from "./kanab-quest-culture-cycle";
import { isKqBedResources } from "./kq-bed-resources";
import type { KqRootNitrogen } from "./kq-root-nitrogen";

export const KQ_DIAL_MINERALS = [
  { id: "n", symbol: "N", name: "Azote", angle: -90 },
  { id: "p", symbol: "P", name: "Phosphore", angle: 0 },
  { id: "k", symbol: "K", name: "Potassium", angle: 90 },
  { id: "mg", symbol: "Mg", name: "Magnésium", angle: 180 },
] as const;
export type KqDialMineral = typeof KQ_DIAL_MINERALS[number];
export type KqDialReadings = Partial<Record<KqDialMineral["id"], KqRootNitrogen>>;

export const KQ_DIAL_STATUS = {
  covered: "Besoin couvert",
  recovering: "Besoin à nouveau couvert",
  "access-limited": "Absorption freinée",
  short: "Apport insuffisant",
  deficient: "Carence simulée",
  unknown: "Pas de bilan de ce stade",
} as const;

export function getKqDialReadings(cycle: KqCultureCycle | undefined, running: boolean): KqDialReadings {
  const event = running ? cycle?.events.find(item => item.kind === cycle.stage) : undefined;
  return { n: event?.rootNitrogen, p: event?.rootPK?.p, k: event?.rootPK?.k, mg: event?.rootMg };
}

export function getKqDialSoilStock(readings: KqDialReadings, resources: unknown) {
  if (KQ_DIAL_MINERALS.some(({id}) => readings[id] !== undefined)) return null;
  if (!isKqBedResources(resources)) return null;
  return {available: resources.available, projected: resources.projected === true};
}

export function getKqDialAttention(readings: KqDialReadings) {
  const order = ["deficient", "access-limited", "short"] as const;
  for (const status of order) {
    const minerals = KQ_DIAL_MINERALS.filter(({id}) => readings[id]?.status === status);
    if (minerals.length) return {
      status,
      first: minerals[0].id,
      label: status === "access-limited" ? KQ_DIAL_STATUS[status]
        : `${KQ_DIAL_STATUS[status]} · ${minerals.map(item => item.symbol).join(", ")}`,
    };
  }
  return null;
}
