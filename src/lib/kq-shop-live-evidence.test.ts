import { describe,it,expect } from "vitest";
import { createKqOnlinePreview,type KqOnlineSale,type KqOnlineListing } from "./kanab-quest-online";
import type { KqCommerceSnapshot } from "./kanab-quest-commerce";
import { confirmedNewShopReceipts,getKqLiveShopEvidence } from "./kq-shop-live-evidence";
const now=Date.parse("2026-12-25T10:00:00Z");
function sample(at=now){
 const online=createKqOnlinePreview(at);online.site.active=true;online.site.createdAt=new Date(now).toISOString();
 return {online,cashCents:10000,reputation:0,clients:1,revision:0,computerOwned:true,internetRenew:false,campaign:null,stocks:[],receipts:[],rawLots:[],electricityOutstandingCents:0,marketVolumes:{},ownVolumes:{},routeSales:{}} as KqCommerceSnapshot;
}
const sale=(id="R",when=now+1000,packets=2):KqOnlineSale=>({id,listingId:"L",name:"Lifter",soldAt:new Date(when).toISOString(),packets,formatGrams:5,packetPriceCents:1000,payoutCents:2000,netPayoutCents:1900,feesCents:100,packagingCostCents:10,satisfaction:90});
const listing=(id:string,status:KqOnlineListing["status"]="active",remainingPackets=8):KqOnlineListing=>({id,stockId:id,name:id,route:"raw",formatGrams:5,packagingCode:"kraft-5",packetPriceCents:1000,initialPackets:10,remainingPackets,soldPackets:2,status,qualityScore:9,baseUnitCents:180,createdAt:new Date(now).toISOString()});
describe("living shop receipt evidence",()=>{
 it("takes known stock and excludes paused and blocked listings, never mutates",()=>{
  const d=sample();d.online!.listings=[listing("active"),listing("paused","paused"),listing("quality","quality-blocked"),listing("sold","sold-out",0)];d.online!.merch!.inventory=[{code:"mug",quantity:3,priceCents:1600,active:true,sold:0,progress:0},{code:"cap",quantity:4,priceCents:1800,active:false,sold:1,progress:0}];
  const before=structuredClone(d),e=getKqLiveShopEvidence(d);
  expect(e.flowers.map(l=>l.id)).toEqual(["active"]);expect(e.merchandise.map(x=>x.code)).toEqual(["mug"]);expect(e.flowerStock).toBe(8);expect(e.merchStock).toBe(3);expect(d).toEqual(before);
  d.online!.site.active=false;expect(getKqLiveShopEvidence(d)).toMatchObject({flowers:[],merchandise:[],open:false});
 });
 it("only newly received complete actual receipts supported by count",()=>{
  const old=sample(), next=sample(now+2000);next.online!.stats.orders=2;next.online!.recentSales=[sale()];
  const b=getKqLiveShopEvidence(old),a=getKqLiveShopEvidence(next);
  expect(confirmedNewShopReceipts(null,a)).toEqual([]);
  expect(confirmedNewShopReceipts(b,a).map(x=>x.id)).toEqual(["flower:R"]);
  expect(confirmedNewShopReceipts(a,a)).toEqual([]);
  expect(confirmedNewShopReceipts(a,b)).toEqual([]);
 });
 it("does not animate historical receipts restored in a later snapshot or fabricated aggregate",()=>{
  const old=sample(),next=sample(now+2000);next.online!.stats.orders=2;next.online!.recentSales=[sale("old",now-1000)];
  expect(confirmedNewShopReceipts(getKqLiveShopEvidence(old),getKqLiveShopEvidence(next))).toEqual([]);
  next.online!.recentSales=[];expect(confirmedNewShopReceipts(getKqLiveShopEvidence(old),getKqLiveShopEvidence(next))).toEqual([]);
  next.online!.recentSales=[sale("over",now+1000,3)];expect(confirmedNewShopReceipts(getKqLiveShopEvidence(old),getKqLiveShopEvidence(next))).toEqual([]);
 });
 it("does not conflate merchandising receipts and flower order counts",()=>{
  const old=sample(),next=sample(now+2000);next.online!.stats.orders=2;next.online!.recentSales=[sale()];
  next.online!.merch!.stats.unitsSold=3;next.online!.merch!.recentSales=[{id:"R",code:"mug",quantity:3,soldAt:new Date(now+1000).toISOString(),priceCents:1600,netPayoutCents:4500,feesCents:300,costCents:1650}];
  const fresh=confirmedNewShopReceipts(getKqLiveShopEvidence(old),getKqLiveShopEvidence(next));
  expect(fresh.map(x=>x.id)).toEqual(["flower:R","merch:R"]);
  next.online!.merch!.stats.unitsSold=0;expect(confirmedNewShopReceipts(getKqLiveShopEvidence(old),getKqLiveShopEvidence(next)).map(x=>x.id)).toEqual(["flower:R"]);
 });
 it("keeps a different storefront baseline static",()=>{
  const old=sample(),next=sample(now+2000);next.online!.site.createdAt=new Date(now-100000).toISOString();next.online!.stats.orders=2;next.online!.recentSales=[sale()];
  expect(confirmedNewShopReceipts(getKqLiveShopEvidence(old),getKqLiveShopEvidence(next))).toEqual([]);
 });
 it("rejects future receipts and leaves unavailable fields unavailable",()=>{
  const d=sample();d.online!.recentSales=[sale()];delete d.online!.merch;
  expect(getKqLiveShopEvidence(d)).toMatchObject({receipts:[],receiptsComplete:false,merchStock:null});
 });
});
