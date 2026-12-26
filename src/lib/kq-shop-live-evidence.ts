import type { KqCommerceSnapshot } from "./kanab-quest-commerce";
import { getKqShopActivity, type KqShopActivityReceipt } from "./kanab-quest-shop-activity";
import { getKqOnlineListingViewState } from "./kanab-quest-online-listing-state";

export function getKqLiveShopEvidence(data: KqCommerceSnapshot) {
  const activity = getKqShopActivity(data), online = data.online;
  const time = Date.parse(online?.serverNow ?? "");
  // Only current, dated receipts can be depicted. An incomplete/legacy stream
  // is not evidence that there were no sales or customers.
  const receipts = activity.receipts.filter(sale => Number.isFinite(time) && Date.parse(sale.soldAt) <= time);
  return { time, revision: data.revision, scope: JSON.stringify([data.business?.startedAt??null,online?.site.createdAt??null]),
    flowerOrders: activity.flowers.orders, merchUnits: activity.merch.unitsSold,
    receipts, receiptsComplete: activity.receiptsComplete && receipts.length === activity.receipts.length,
    open: online?.site.active === true,
    flowers: Array.isArray(online?.listings)?online.listings.filter(listing => listing && getKqOnlineListingViewState(listing, online.site.active) === "active" &&
      Number.isSafeInteger(listing.remainingPackets) && listing.remainingPackets > 0):[],
    merchandise: online?.site.active ? activity.merch.active ?? [] : [],
    flowerStock: activity.flowers.activePackets, merchStock: activity.merch.activeUnits };
}
export type KqLiveShopEvidence = ReturnType<typeof getKqLiveShopEvidence>;

/** No replay on mount/old history, and no fabricated event when only an
 * aggregate changes. A receipt must be novel and backed by the same counter. */
export function confirmedNewShopReceipts(previous: KqLiveShopEvidence | null, current: KqLiveShopEvidence): KqShopActivityReceipt[] {
  if (!previous || previous.scope!==current.scope || !Number.isFinite(previous.time) || !Number.isFinite(current.time) || current.time < previous.time ||
    (typeof previous.revision === "number" && typeof current.revision === "number" && current.revision < previous.revision)) return [];
  const old = new Set(previous.receipts.map(sale=>sale.id));
  const result: KqShopActivityReceipt[] = [];
  for (const kind of ["flower","merch"] as const) {
    const before = kind==="flower"?previous.flowerOrders:previous.merchUnits;
    const after = kind==="flower"?current.flowerOrders:current.merchUnits;
    if(before===null || after===null || after<=before) continue;
    const novel=current.receipts.filter(sale=>sale.kind===kind&&!old.has(sale.id)&&Date.parse(sale.soldAt)>=previous.time);
    // Receipts are capped and may arrive in batches: don't pretend that every
    // order is present; reject contradictory totals rather than guessing.
    if(novel.reduce((sum,sale)=>sum+sale.quantity,0)>after-before) continue;
    result.push(...novel);
  }
  return result.sort((a,b)=>Date.parse(b.soldAt)-Date.parse(a.soldAt)||a.id.localeCompare(b.id));
}
