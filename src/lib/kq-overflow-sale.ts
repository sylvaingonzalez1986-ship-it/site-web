import type { KqStorageSnapshot } from "./kanab-quest-api";
import { isKqHarvestBeforeJury } from "./kanab-quest-harvests";
import { getKqStorageLotIdentities } from "./kq-storage-lot-identity";

export function getOverflowQuote(snapshot: KqStorageSnapshot | null, flowerId: string) {
  const lot = snapshot?.lots.find(item => item.flowerId === flowerId);
  const offer = lot?.overflowOffer;
  if (!snapshot || !lot || !offer || isKqHarvestBeforeJury(lot) ||
      !Number.isSafeInteger(offer.units) || offer.units <= 0 ||
      !(offer.units <= (lot.projection.capacity?.overflowUnits ?? 0)) ||
      !Number.isSafeInteger(offer.payoutCents) || !Number.isSafeInteger(offer.netPayoutCents)) return null;
  const identity = getKqStorageLotIdentities(snapshot.lots).get(flowerId);
  const date = new Date(lot.projection.harvestedAt);
  const name = [lot.varietyName, lot.origin?.zoneName, Number.isFinite(date.getTime()) && date.toLocaleString("fr-FR", {dateStyle:"short", timeStyle:"short"}),
    identity?.reference && "Lot " + identity.reference].filter(Boolean).join(" · ");
  return { flowerId, name, ...offer };
}

// The storage endpoint exposes a lot ledger, not the command UUID. Never
// attribute an old, automatic or ambiguous entry to this manual operation.
export function newOverflowReceipt(before: KqStorageSnapshot, after: KqStorageSnapshot, flowerId: string) {
  if (!Array.isArray(before.overflowSales) || !Array.isArray(after.overflowSales)) return null;
  const receipts = after.overflowSales.filter(sale => sale.flowerId === flowerId && sale.automatic === false &&
    Date.parse(sale.soldAt) >= Date.parse(before.serverNow) && Date.parse(sale.soldAt) <= Date.parse(after.serverNow) &&
    !before.overflowSales.some(old => old.flowerId === flowerId && Date.parse(old.soldAt) === Date.parse(sale.soldAt)) &&
    Number.isSafeInteger(sale.units) && sale.units > 0 && Number.isSafeInteger(sale.payoutCents) && Number.isSafeInteger(sale.netPayoutCents));
  return receipts.length === 1 ? receipts[0] : null;
}
