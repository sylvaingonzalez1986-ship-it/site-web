import type { KqStorageSnapshot } from "./kanab-quest-api";
import type { KqLotSummarySource } from "./kanab-quest-lot-summary";
import { normalizeKqFlowerTrim } from "./kanab-quest-flower-trim";
import { readKqIndividualJuryReceipt } from "./kanab-quest-storage";

export type KqLotPassportStep = "drying" | "storage" | "jury" | "commerce";
type Lot = KqStorageSnapshot["lots"][number];
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const units = (n: unknown): n is number => finite(n) && Number.isSafeInteger(n);
export function postHarvestReference(id: string) {
  return id.length > 16 ? `${id.slice(0,8)}…${id.slice(-4)}` : id;
}
/** Only explicit, same-lot evidence marks a stage as verified. Old saves may have gaps. */
export function postHarvestPassport(source: KqLotSummarySource): { flowerId: string; confirmed: KqLotPassportStep[] } {
  if (source.kind === "harvest") {
    if (source.row.lot) return postHarvestPassport({kind:"storage",lot:source.row.lot});
    const confirmed: KqLotPassportStep[] = [];
    if (!source.row.drying && source.row.flower?.storage) confirmed.push("storage");
    if (source.row.flower?.status === "burned") confirmed.push("jury");
    return {flowerId:source.row.id,confirmed};
  }
  if (source.kind === "storage") {
    const lot=source.lot;const confirmed: KqLotPassportStep[]=[];
    const transfer=lot.dryingTransfer;
    if (transfer?.flowerId===lot.flowerId && units(transfer.units) && transfer.units>0 && Number.isFinite(Date.parse(transfer.transferredAt))) confirmed.push("drying");
    if (lot.projection?.stage==="ready"||lot.projection?.stage==="curing") confirmed.push("storage");
    if (readKqIndividualJuryReceipt(lot.individualJury)||lot.flowerStatus==="burned") confirmed.push("jury");
    return {flowerId:lot.flowerId,confirmed};
  }
  // Existing market/raw and prepared lot records are themselves evidence of a saleable
  // jury result. A storage projection may be absent from older records.
  const row=source.kind==="raw"?source.lot:source.stock;const confirmed: KqLotPassportStep[]=[];
  if(row.storage?.stage==="curing"||row.storage?.stage==="ready") confirmed.push("storage");
  if(finite(row.juryScore)&&row.juryScore<=10) confirmed.push("jury");
  return {flowerId:row.flowerId,confirmed};
}
export function readLotPreparation(lot: Lot, serverNow?:string) {
  const capacity=lot.projection?.capacity;
  const total=capacity?.totalUnits, protectedUnits=capacity?.protectedUnits, overflow=capacity?.overflowUnits;
  const protectionKnown=units(total)&&total>0&&units(protectedUnits)&&protectedUnits<=total&&units(overflow)&&protectedUnits+overflow===total;
  const protectedDone=protectionKnown&&protectedUnits===total&&overflow===0;
  const trim=normalizeKqFlowerTrim(lot.trim);
  const affinity=lot.projection?.stage;
  const affinityDone=affinity==="ready";
  const progress=affinityDone?100:affinity==="curing"&&finite(lot.projection.progressPercent)?Math.min(99,lot.projection.progressPercent):undefined;
  const due=Date.parse(lot.projection?.readyAt??"");
  const now=Date.parse(serverNow??lot.projection?.serverNow??"");
  const awaiting=affinity==="curing"&&Number.isFinite(due)&&Number.isFinite(now)&&due<=now;
  const receipt=readKqIndividualJuryReceipt(lot.individualJury);
  return { protectionKnown, protectedDone, total:protectionKnown?total:undefined, protectedUnits:protectionKnown?protectedUnits:undefined,
    affinityDone, progress, awaiting, trim, eligible:lot.flowerStatus==="available"&&!receipt&&protectedDone&&affinityDone&&trim.status==="ready" };
}
/** A newly observed response may reveal only the exact requested lot. No
 * inferred grade, never an old/recovered award, and no animation for a retry. */
export function confirmedIndividualJury(before:KqStorageSnapshot,after:KqStorageSnapshot,flowerId:string,retry:boolean) {
  const previous=before.lots.find(l=>l.flowerId===flowerId);
  const next=after.lots.find(l=>l.flowerId===flowerId);
  const receipt=readKqIndividualJuryReceipt(next?.individualJury);
  if(!receipt)return null;
  const at=Date.parse(receipt.judgedAt), start=Date.parse(before.serverNow), end=Date.parse(after.serverNow);
  const fresh=!retry&&!!previous&&!readKqIndividualJuryReceipt(previous.individualJury)
    &&Number.isFinite(start)&&Number.isFinite(end)&&at>=start&&at<=end;
  return {receipt,fresh};
}
