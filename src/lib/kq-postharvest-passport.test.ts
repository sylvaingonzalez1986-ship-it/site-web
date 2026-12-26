import { describe, expect, it } from "vitest";
import { getKqOperationsStorage, createKqOperationsLesson } from "./kanab-quest-operations-lesson";
import { confirmedIndividualJury, postHarvestPassport, postHarvestReference, readLotPreparation } from "./kq-postharvest-passport";
import type { KqStorageSnapshot } from "./kanab-quest-api";
const snapshot=():KqStorageSnapshot=>structuredClone(getKqOperationsStorage(createKqOperationsLesson("warehouse")));
function protectedLot(s:KqStorageSnapshot) {
 const lot=s.lots[0];
 lot.flowerStatus="available";lot.individualJury=undefined;lot.projection.stage="ready";
 lot.projection.capacity={totalUnits:1000,protectedUnits:1000,overflowUnits:0,allocations:[],reservedCapacityUnits:1000,overflowDeadlineAt:null,overflowDue:false};
 lot.trim={status:"ready",totalGrams:100,completedGrams:100};
 return lot;
}
describe("same-lot passport evidence",()=>{
 it("keeps a stable visible reference, distinct even on equal UUID prefixes",()=>{
   expect(postHarvestReference("aaaaaaaa-0000-4000-8000-000000000001")).not.toBe(postHarvestReference("aaaaaaaa-0000-4000-8000-000000000002"));
 });
 it("does not mark drying or jury complete for historical stored lots with absent receipts",()=>{
   const s=snapshot(),lot=protectedLot(s);
   delete lot.dryingTransfer;
   expect(postHarvestPassport({kind:"storage",lot})).toEqual({flowerId:lot.flowerId,confirmed:["storage"]});
 });
 it("only credits a transfer matched to the same flower and a valid jury",()=>{
   const s=snapshot(),lot=protectedLot(s);
   lot.dryingTransfer={flowerId:"wrong",units:1000,transferredAt:s.serverNow};
   expect(postHarvestPassport({kind:"storage",lot}).confirmed).toEqual(["storage"]);
   lot.dryingTransfer.flowerId=lot.flowerId;
   lot.individualJury={scoreTenths:83,units:1000,judgedAt:s.serverNow};
   expect(postHarvestPassport({kind:"storage",lot}).confirmed).toEqual(["drying","storage","jury"]);
 });
 it("requires all three verified conditions, not projected deadlines or partial trim",()=>{
   const s=snapshot(),lot=protectedLot(s);
   expect(readLotPreparation(lot).eligible).toBe(true);
   lot.projection.stage="curing";lot.projection.progressPercent=100;lot.projection.readyAt=s.serverNow;
   expect(readLotPreparation(lot,s.serverNow)).toMatchObject({eligible:false,progress:99,awaiting:true});
   lot.projection.stage="ready";lot.trim={status:"in-progress",totalGrams:100,completedGrams:40};
   expect(readLotPreparation(lot)).toMatchObject({eligible:false,trim:{status:"in-progress"}});
   lot.trim={status:"ready",totalGrams:100,completedGrams:100};
   lot.projection.capacity!.protectedUnits=999;
   expect(readLotPreparation(lot).eligible).toBe(false);
 });
 it("animates only the first exact received verdict, never a retry, unknown or older receipt",()=>{
   const before=snapshot(),lot=protectedLot(before);
   const after=structuredClone(before);
   const next=after.lots[0];next.individualJury={units:1000,scoreTenths:83,judgedAt:after.serverNow};
   expect(confirmedIndividualJury(before,after,lot.flowerId,false)).toMatchObject({fresh:true,receipt:{scoreTenths:83}});
   expect(confirmedIndividualJury(before,after,lot.flowerId,true)?.fresh).toBe(false);
   expect(confirmedIndividualJury(after,after,lot.flowerId,false)?.fresh).toBe(false);
   expect(confirmedIndividualJury(before,after,"other",false)).toBeNull();
   next.individualJury.scoreTenths=101;
   expect(confirmedIndividualJury(before,after,lot.flowerId,false)).toBeNull();
 });
});
