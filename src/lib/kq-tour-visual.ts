import type { KqStaffTask } from "./kanab-quest-staff-types";
import { getKqProspectedShopName } from "./kanab-quest-prospected-shops";

export type KqVisualVisit = { number: number; status: "pending" | "awaiting" | "success" | "miss"; shopId?: string; shopName?: string };
/** A schedule is not a result. Only a settled leg may reveal a visit outcome. */
export function kqVisualTourVisits(legs: readonly KqStaffTask[]): KqVisualVisit[] {
  const visits = new Map<number, KqVisualVisit>();
  for (const leg of legs) {
    for (const visit of leg.tour?.appointments ?? []) {
      if (!Number.isSafeInteger(visit.number) || visit.number < 1) continue;
      visits.set(visit.number, { number: visit.number, status: leg.status === "completed" ? "awaiting" : "pending" });
    }
    if (leg.status !== "completed" || leg.result?.version !== 1) continue;
    for (const visit of leg.result.tourVisits ?? []) {
      if (!Number.isSafeInteger(visit.number) || visit.number < 1 || typeof visit.success !== "boolean") continue;
      const shopName = visit.success && visit.shopId?.startsWith(leg.cityId + ":") ? getKqProspectedShopName(visit.shopId) : undefined;
      visits.set(visit.number, { number: visit.number, status: visit.success ? "success" : "miss", ...(shopName ? {shopId: visit.shopId, shopName} : {}) });
    }
  }
  return [...visits.values()].sort((a,b) => a.number-b.number);
}
export function kqVisualTourSummary(legs: readonly KqStaffTask[]) {
  const completed = legs.filter(leg => leg.status === "completed");
  const counts = completed.map(leg => leg.result);
  const known = counts.length > 0 && counts.every(r => r?.version === 1 &&
    Number.isSafeInteger(r.salesAttempts) && Number.isSafeInteger(r.partnersGained) &&
    r.salesAttempts! >= 0 && r.partnersGained! >= 0 && r.partnersGained! <= r.salesAttempts!);
  return { visits: kqVisualTourVisits(legs), contacts: known ? counts.reduce((sum,r)=>sum+r!.partnersGained!,0) : undefined,
    attempts: known ? counts.reduce((sum,r)=>sum+r!.salesAttempts!,0) : undefined,
    completed: legs.length > 0 && legs.every(l=>l.status==="completed") };
}
