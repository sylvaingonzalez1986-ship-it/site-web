import { getKqTerralbaEffect } from "./kq-terralba-effects";

/** Must match the variants in the warehouse delivery migration. */
export const KQ_CARE_DELIVERY_HOURS = 48;
export function isKqDeficiencyOrder(code: string): boolean {
  return code === "CARE-IRON" || !!getKqTerralbaEffect(code);
}
export function hasKqCareDelivery(code: string): boolean {
  return code === "CARE-STRATIOLAELAPS" || isKqDeficiencyOrder(code);
}
export function formatKqCareDelivery(delivery: string): string {
  return new Date(delivery).toLocaleString("fr-FR", {dateStyle:"short", timeStyle:"short"});
}
