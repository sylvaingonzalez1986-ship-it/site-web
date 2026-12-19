import { getKqWarehousePlanQuote, getKqWarehouseSummary, validateKqWarehouseState, type KqWarehouseState } from "./kanab-quest-warehouse";

import { getKqWarehousePlanCultureBudget, getKqWarehousePlanPayment } from "./kanab-quest-warehouse-plan-review";
import { validateKqWarehouseSpatialTransition } from "./kanab-quest-warehouse-spatial";

export type KqFirstWarehouseArea = 1 | 5 | 10;

/** A draft for an empty, modern warehouse. Ownership and charges come from the normal quote. */
export function proposeFirstWarehousePlan(state: KqWarehouseState, area: KqFirstWarehouseArea = 1): KqWarehouseState | null {
  if (!state.floor || !state.airPlacements || !state.serviceZones || state.zones.length
    || state.serviceZones.length || state.airPlacements.length || state.partitions?.length
    || state.handlingPlacements?.length || state.stationPlacements?.length || state.preparedAreaM2) return null;
  const large = area !== 1;
  const height = area === 10 ? 2 : 1;
  const airCode = large ? "SIM-AIR-03" : "SIM-AIR-01";
  return {
    ...state,
    postHarvestLayout: 1,
    zones: [{ id: "premiere-zone", name: "Première zone", x: 1, y: 2, width: large ? 5 : 1, height,
      active: true, lightingCode: "SIM-LIGHT-02", airCode, optionCodes: ["SIM-SUBSTRATE-01"] }],
    airPlacements: [{ id: "premiere-extraction", code: airCode, x: 0, y: 2, mount: { kind: "wall", face: "east" } }],
    serviceZones: [
      { id: "premier-sechage", name: "Filet de séchage", x: 3, y: 5, width: large ? 2 : 1, height, kind: "drying", deviceCode: large ? "SIM-DRYING-03" : "SJ-DRYIT90" },
      { id: "premier-stockage", name: "Premiers bocaux", x: 5, y: 5, width: large ? 2 : 1, height, kind: "storage", deviceCode: "LP-SUPER-1L" },
    ],
  };
}

/** Keeps smaller starts available. Larger plans must fit the current wallet
 * after the normal quote and the first-cycle reserve, without assuming sales. */
export function getKqFirstWarehousePlanOptions(state: KqWarehouseState, cashCents: number, creditCents = 0) {
  return ([5, 1, 10] as const).flatMap(area => {
    const plan = proposeFirstWarehousePlan(state, area);
    if (!plan || validateKqWarehouseState(plan).length) return [];
    const quote = getKqWarehousePlanQuote(plan, state);
    if (validateKqWarehouseSpatialTransition(state, quote.nextState).length) return [];
    const budget = getKqWarehousePlanCultureBudget(quote.nextState);
    const payment = getKqWarehousePlanPayment(quote, cashCents, creditCents);
    if (area !== 1 && (!payment.affordable || payment.cashAfterCents === null
      || payment.cashAfterCents < budget.reserveCents)) return [];
    return [{ area, plan }];
  });
}

/** Installed capacity only, not a guarantee of how much free space a future lot will have. */
export function getKqFirstHarvestPreparation(state: KqWarehouseState) {
  const { dryingCapacityGrams: drying, storageCapacityGrams: storage } = getKqWarehouseSummary(state);
  return { drying, storage, missing: [
    ...(drying === 0 ? ["un espace de séchage"] : []),
    ...(storage === 0 ? ["des contenants de stockage"] : []),
  ] };
}
