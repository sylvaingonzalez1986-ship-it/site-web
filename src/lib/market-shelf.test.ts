import { describe, expect, it } from "vitest";
import type { Product } from "@/data/products";
import { getProductRotationDay } from "./product-rotation";
import { getMarketShelfProducts, normalizeMarketShelf, marketShelfWeek, DEFAULT_MARKET_SHELF } from "./market-shelf";
const p=(id:string, extra:Partial<Product>={}):Product=>({id,name:id,category:"fleurs",price:3,vatRate:20,image:"/image.png",description:"",trackStock:true,stockQuantity:3,createdAt:"2026-01-01",updatedAt:"2026-01-01",...extra} as Product);
const all=Array.from({length:12},(_,i)=>p("p-"+String(i).padStart(2,"0")));
const day=(date:string)=>getProductRotationDay(new Date(date));
const monday=day("2026-12-28T00:00:00+01:00");
const ids=(products:Product[])=>products.map(p=>p.id);
describe("market weekly shelf",()=>{
 it("normalizes legacy and malformed CMS config",()=>{expect(normalizeMarketShelf(null)).toEqual(DEFAULT_MARKET_SHELF);expect(normalizeMarketShelf({mode:"manual",enabled:true,productIds:["a","a","b",null,"<>"],producerId:"bad id"})).toEqual({mode:"manual",enabled:true,productIds:["a","b"],producerId:null})});
 it("changes on Monday midnight Paris, not midnight UTC, including winter and summer",()=>{for(const [before,after] of [["2026-12-27T23:59:59+01:00","2026-12-28T00:00:00+01:00"],["2026-03-29T23:59:59+02:00","2026-03-30T00:00:00+02:00"]])expect(marketShelfWeek(day(after))-marketShelfWeek(day(before))).toBe(1)});
 it("keeps the selection for the entire week, independent of CMS order",()=>{const result=ids(getMarketShelfProducts(all,null,monday));expect(result).toHaveLength(4);for(let n=0;n<7;n++)expect(ids(getMarketShelfProducts([...all].reverse(),null,monday+n))).toEqual(result)});
 it("rotates the full shelf across 3 weeks for 12 products",()=>{const picks=Array.from({length:3},(_,i)=>ids(getMarketShelfProducts(all,null,monday+i*7)));expect(new Set(picks.flat()).size).toBe(12)});
 it("rotates the lead when fewer than five candidates",()=>{expect(ids(getMarketShelfProducts(all.slice(0,4),null,monday))).not.toEqual(ids(getMarketShelfProducts(all.slice(0,4),null,monday+7)))});
 it("manual keeps admin order, never adds outside selection",()=>{const c={mode:"manual",productIds:[all[7].id,all[0].id,all[3].id]};expect(ids(getMarketShelfProducts(all,c,monday+7))).toEqual(c.productIds);expect(getMarketShelfProducts(all,{mode:"manual",productIds:[]},monday)).toEqual([])});
 it("filters withdrawal, zero stock, deleted IDs, nonflower, packs; does not mutate badges",()=>{const bad=[p("sold",{stockQuantity:0}),p("notice",{stockNotice:"sold_out"}),p("backSoon",{stockNotice:"restocking"}),p("withdrawn",{withdrawnFromSale:true}),p("pack",{isPack:true}),p("oil",{category:"huiles"}),p("good",{featuredInPopup:true})];const before=JSON.stringify(bad);expect(ids(getMarketShelfProducts(bad,{mode:"manual",productIds:[...bad.map(x=>x.id),"missing"]},monday))).toEqual(["good"]);expect(JSON.stringify(bad)).toEqual(before)});
 it("uses the same canonical catalogue IDs in both surfaces, even with duplicates",()=>{
   const base=[p("a",{name:"same"}),p("b",{name:"same"}),p("c")];
   const config={mode:"manual",productIds:["b","a","c"]};
   expect(ids(getMarketShelfProducts(base,config,monday))).toEqual(["a","c"]);
 });
 it("does not display shelf when disabled; selected weekly pool remains exclusive",()=>{expect(getMarketShelfProducts(all,{enabled:false},monday)).toEqual([]);const pool=ids(all.slice(2,7));expect(getMarketShelfProducts(all,{productIds:pool},monday).every(x=>pool.includes(x.id))).toBe(true)});
});
