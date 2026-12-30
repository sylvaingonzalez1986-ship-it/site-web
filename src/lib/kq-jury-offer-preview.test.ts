import { describe, expect, it } from "vitest";
import { getKqJuryOfferPreview, getKqJuryReview } from "./kq-jury-offer-preview";
import type { KqMarketQuote } from "./kanab-quest-market";
const now=Date.parse("2026-12-30T00:00:00Z");
const base = {name:"Vrac",available:true,blockedReason:null,processedInputGrams:80,remainderGrams:20,market:{expiresAt:new Date(now+10000).toISOString(),progressionReason:null,offers:[{label:"Meilleure offre",accepted:true,payoutCents:4700,demand:80},{label:"Refus",accepted:false,payoutCents:5000,demand:40}]}} as unknown as KqMarketQuote;
const lot={flowerId:"f1",status:"ready",harvestGrams:100,storage:{capacity:{totalUnits:1000}},options:[base]};
describe("jury offer preview",()=>{
 it("selects only accepted and current offers, with the exact represented mass",()=>{
   expect(getKqJuryOfferPreview("f1",[lot],now)).toMatchObject({flowerId:"f1",units:1000,offer:{payoutCents:4700,inputGrams:80,remainderGrams:20,demand:80}});
 });
 it("does not substitute another lot, a sold lot or a stale quantity",()=>{
   expect(getKqJuryOfferPreview("f2",[lot],now)).toBeNull();
   expect(getKqJuryOfferPreview("f1",[{...lot,status:"sold"}],now)).toBeNull();
   expect(getKqJuryOfferPreview("f1",[{...lot,harvestGrams:200}],now)).toBeNull();
 });
 it("never quotes a blocked, expired, refused, or mismatched offer",()=>{
   for (const quote of [{...base,available:false},{...base,blockedReason:"atelier"},{...base,processedInputGrams:200},{...base,market:{...base.market!,expiresAt:new Date(now-1).toISOString()}},{...base,market:{...base.market!,offers:[base.market!.offers[1]]}}]) {
     expect(getKqJuryOfferPreview("f1",[{...lot,options:[quote]}],now)).toMatchObject({flowerId:"f1",offer:null});
   }
 });
 it("review reuses current quality bands, not invented sub-scores",()=>{
   expect(getKqJuryReview(83).label).toBe("Premium");expect(getKqJuryReview(50,"en").label).toBe("Biomass");
 });
});
