import type { KqStorageSnapshot } from "./kanab-quest-api";

type Lot = KqStorageSnapshot["lots"][number];
export type KqStorageLotIdentity = { harvestedAt: string | null; dateLabel: string; reference?: string };
export const kqStorageVarietyKey = (name: string) => name.trim().toLocaleLowerCase("fr-FR");

function dateFor(lot: Lot): KqStorageLotIdentity {
  const harvestedAt = lot.projection.harvestedAt;
  const date = new Date(harvestedAt ?? "");
  return Number.isFinite(date.getTime())
    ? { harvestedAt, dateLabel: date.toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }
    : { harvestedAt: null, dateLabel: "Date de récolte inconnue" };
}

/** Show harvest dates only to separate names. If the printed date cannot tell
 * two harvests apart, use the same unique ID fragment in the plan and the lot. */
export function getKqStorageLotIdentities(lots: readonly Lot[]): Map<string, KqStorageLotIdentity> {
  const byName = new Map<string, Lot[]>();
  for (const lot of lots) {
    const key = kqStorageVarietyKey(lot.varietyName);
    const matches = byName.get(key) ?? [];
    matches.push(lot);
    byName.set(key, matches);
  }
  const identities = new Map<string, KqStorageLotIdentity>();
  for (const homonyms of byName.values()) {
    if (homonyms.length < 2) continue;
    const byDate = new Map<string, string[]>();
    for (const lot of homonyms) {
      const identity = dateFor(lot);
      const group = byDate.get(identity.dateLabel) ?? [];
      group.push(lot.flowerId);
      byDate.set(identity.dateLabel, group);
      identities.set(lot.flowerId, identity);
    }
    for (const sameDate of byDate.values()) {
      if (sameDate.length < 2) continue;
      for (const id of sameDate) {
        const identity = identities.get(id)!;
        let width = 4;
        while (width < id.length && sameDate.some(other => other !== id && other.slice(-width) === id.slice(-width))) width++;
        identity.reference = id.slice(-width);
      }
    }
  }
  return identities;
}
