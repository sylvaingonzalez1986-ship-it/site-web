import type { KqDryingTransfer, KqDryingTransferReceipt, KqStaffPostHarvestLot, KqStorageSnapshot } from "./kanab-quest-api";

const mass = (units: number) => `${(units / 10).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g`;
const validUnits = (units: unknown): units is number => typeof units === "number" && Number.isSafeInteger(units);

/** This describes the current snapshot, not an authorization to transfer. */
export function getKqDryingBalance(lot: KqDryingTransfer, now: number, freeUnits: number | undefined) {
  const available = validUnits(freeUnits);
  const knownQuantity = validUnits(lot.units) && lot.units > 0;
  const quantity = knownQuantity ? mass(lot.units) : "Quantité à confirmer";
  const deadline = Date.parse(lot.readyAt);
  if (!knownQuantity || !Number.isFinite(deadline) || !Number.isFinite(now)) {
    return { kind: "check", quantity, label: "Lot à vérifier", detail: "Actualise la liste des lots au Séchoir." } as const;
  }
  if (deadline > now) {
    return { kind: "drying", quantity, label: "Séchage en cours", detail: "Tu pourras transférer le lot à la fin du séchage." } as const;
  }
  if (!available) {
    return { kind: "check", quantity, label: "Au Séchoir", detail: "La place au Stockage reste à confirmer." } as const;
  }
  const availableUnits = Math.max(0, freeUnits);
  const missingUnits = Math.max(0, lot.units - availableUnits);
  const capacity = { availableUnits, neededUnits: lot.units, available: mass(availableUnits), missingUnits };
  if (missingUnits > 0) {
    return { kind: "blocked", quantity, label: "Pas assez de place",
      detail: `Il manque ${mass(missingUnits)}. Le lot reste au Séchoir.`, capacity } as const;
  }
  return { kind: "ready", quantity, label: "Prêt à transférer", detail: "L’affinage commencera après le transfert.", capacity } as const;
}

export function getKqStaffPostHarvestStatus(lot: KqStaffPostHarvestLot, now: number) {
  const product = lot.route === "flower" ? "Fleurs" : lot.stage === "ready" ? "Hash tamisé" : "Pour le tamisage";
  const remainingUntil = (date: string | undefined) => {
    const ms = Date.parse(date ?? "") - now;
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  };
  if (lot.stage === "drying") {
    const remaining = remainingUntil(lot.readyAt);
    return { product, label: remaining ? "Séchage en cours" : "Fin du séchage à confirmer", remaining,
      detail: "Ensuite : trim par l’équipe." };
  }
  const action = lot.stage === "trim" ? "Trim" : lot.stage === "processing" ? "Tamisage" : "Vente";
  const segment = remainingUntil(lot.workEndsAt);
  const label = segment ? `${action} en cours` : lot.workEndsAt ? `${action} : bilan à confirmer`
    : lot.stage === "ready" ? "Prêt pour la vente" : `${action} à faire`;
  const detail = lot.stage === "ready" ? null : lot.stage === "trim" && lot.route === "dry-sift"
    ? "Ensuite : tamisage." : "Ensuite : stock de l’équipe.";
  return { product, label, remaining: null, detail };
}

/** Only an actual receipt belonging to this lot proves a transfer. */
export function findKqDryingTransferReceipt(
  lots: readonly Pick<KqStorageSnapshot["lots"][number], "flowerId" | "dryingTransfer">[] | undefined,
  flowerId?: string,
  expectedUnits?: number,
): KqDryingTransferReceipt | undefined {
  if (!flowerId) return;
  const receipt = lots?.find(lot => lot.flowerId === flowerId)?.dryingTransfer;
  if (receipt?.flowerId === flowerId && validUnits(receipt.units) && receipt.units > 0
    && (expectedUnits === undefined || expectedUnits === receipt.units)
    && typeof receipt.transferredAt === "string" && Number.isFinite(Date.parse(receipt.transferredAt))) return receipt;
}
