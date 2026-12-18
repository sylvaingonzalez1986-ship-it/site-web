import type { KqGameState } from "./kanab-quest-game";

export type KqBedFlowerProfile = {
  zoneId: string; area: number; slots: number; favorable: number; active: number;
  terpenes: number; cannabinoids: number;
};
export function kqBedFlowerProfile(value: unknown, zone: string | null | undefined, area: number | undefined): KqBedFlowerProfile | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value) || !zone || !area) return;
  const x = value as KqBedFlowerProfile;
  const valid = (n: unknown, max: number) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (x.zoneId !== zone || x.area !== area || !valid(x.slots, 1_000_000) || x.slots < 8 ||
      !valid(x.favorable, x.slots) || !valid(x.active, x.favorable) ||
      !valid(x.terpenes, Math.floor(6*x.favorable/x.slots)) ||
      !valid(x.cannabinoids, Math.floor(4*x.active/x.slots))) return;
  return { zoneId: x.zoneId, area: x.area, slots: x.slots, favorable: x.favorable, active: x.active,
    terpenes: x.terpenes, cannabinoids: x.cannabinoids };
}
export function applyKqBedFlowerProfile(state: KqGameState, raw: unknown): KqGameState {
  if (state.campaign || state.rulesVersion !== 3 || state.stageIndex !== 4 || state.phase !== "resolved" ||
      !state.care || state.cultureDead || state.livingBedFlowerProfile) return state;
  const result = kqBedFlowerProfile(raw, state.warehouse?.zoneId, state.warehouse?.activeAreaM2);
  if (!result) return state;
  const care = {...state.care, terpenes: Math.min(99, state.care.terpenes + result.terpenes),
    cannabinoidExpression: Math.min(99, state.care.cannabinoidExpression + result.cannabinoids)};
  return {...state, care, livingBedFlowerProfile: {...result, terpenes: care.terpenes - state.care.terpenes,
    cannabinoids: care.cannabinoidExpression - state.care.cannabinoidExpression}};
}
