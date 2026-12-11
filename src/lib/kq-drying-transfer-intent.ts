/** A short-lived navigation hint; Storage remains the sole authority on a completed transfer. */
export type KqDryingTransferIntent = { flowerId: string; units: number; savedAt: number };

const MAX_AGE = 30 * 60 * 1000;
const key = (owner: string) => `kq:drying-transfer:v1:${encodeURIComponent(owner)}`;

export function readKqDryingTransferIntent(store: Pick<Storage, "getItem">, owner: string, now = Date.now()): KqDryingTransferIntent | null {
  try {
    const value = JSON.parse(store.getItem(key(owner)) ?? "null") as Partial<KqDryingTransferIntent> | null;
    if (value && typeof value.flowerId === "string" && value.flowerId.length > 0
      && typeof value.units === "number" && Number.isSafeInteger(value.units) && value.units > 0
      && typeof value.savedAt === "number" && Number.isSafeInteger(value.savedAt)
      && value.savedAt <= now && now - value.savedAt < MAX_AGE) {
      return { flowerId: value.flowerId, units: value.units, savedAt: value.savedAt };
    }
  } catch { /* The transfer itself works without browser storage. */ }
  return null;
}

export function writeKqDryingTransferIntent(store: Pick<Storage, "setItem" | "removeItem">, owner: string, value: KqDryingTransferIntent | null) {
  try {
    if (value) store.setItem(key(owner), JSON.stringify(value));
    else store.removeItem(key(owner));
  } catch { /* The transfer itself works without browser storage. */ }
}
