import { getKqTerralbaEffect } from "./kq-terralba-effects";

/** Must match the variants in the warehouse delivery migration. */
export const KQ_CARE_DELIVERY_HOURS = 48;
// Keep in sync with kq_inputs_delivery. Only consumable care products, never
// equipment, standard irrigation recipes, or other live auxiliaries.
const otherDelayedInputs = new Set([
  "CARE-TERRALBA-RI1", "CARE-COMPOST-TEA", "CARE-ORGANIC-FEED", "CARE-SEAWEED", "CARE-SHADE", "CARE-BLUE-TRAPS",
]);
// The equivalent perlite blend and compost belong to the existing soil workflow.
const soilPreparationProducts = new Set(["CARE-PERLITE", "CARE-TERRALBA-LC1", "CARE-VERMICOMPOST"]);
export function isKqSoilPreparationProduct(code: string): boolean {
  return soilPreparationProducts.has(code);
}
export function isKqInputDelivery(code: string): boolean {
  return code === "CARE-IRON" || !!getKqTerralbaEffect(code) || otherDelayedInputs.has(code);
}
export function hasKqCareDelivery(code: string): boolean {
  return code === "CARE-STRATIOLAELAPS" || isKqInputDelivery(code);
}
export function formatKqCareDelivery(delivery: string): string {
  return new Date(delivery).toLocaleString("fr-FR", {dateStyle:"short", timeStyle:"short"});
}
