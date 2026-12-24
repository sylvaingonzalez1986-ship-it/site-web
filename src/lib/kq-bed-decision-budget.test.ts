import {describe,expect,it} from "vitest";
import {getKqBedDecisionQuote,getKqDecisionBalance,getKqDecisionStockAfter} from "./kq-bed-decision-budget";
import {getKqMulchQuote,getKqMulchMixQuote,type KqMulchOption} from "./kq-bed-mulch";

const rule:KqMulchOption={priceCents:500,collectMinutes:105,days:10,slow:12,matter:1,food:1};
describe("Compromis du jeu : budget, temps, stock (aucune mutation)",()=>{
 it("exhibe les trois compromis, même destination et ressources différentes",()=>{
  const results=["stock","buy","collect"].map(origin=>{
   const typed=origin as "stock"|"buy"|"collect";
   const quote=getKqMulchQuote(rule,1,typed)!;
   return {origin,...quote,stock:getKqDecisionStockAfter(1,origin==="stock"?1:0,0)};
  });
  expect(results).toEqual([
   {origin:"stock",cents:0,minutes:30,stock:0},
   {origin:"buy",cents:500,minutes:30,stock:1},
   {origin:"collect",cents:0,minutes:150,stock:1},
  ]);
  // An option only dominates another if at least as good in ALL resources,
  // and strictly better in at least one. None of the three dominates.
  const dominates=(a:typeof results[number],b:typeof results[number])=>
   a.cents<=b.cents&&a.minutes<=b.minutes&&a.stock!>=b.stock!&&
   (a.cents<b.cents||a.minutes<b.minutes||a.stock!>b.stock!);
  expect(results.every(a=>results.every(b=>!dominates(a,b)))).toBe(true);
 });
 it("distingue zéro, manque et relevé inconnu sans inventer de ressources",()=>{
  expect(getKqDecisionBalance(500,500)).toEqual({before:500,used:500,after:0,insufficient:false});
  expect(getKqDecisionBalance(499,500)?.after).toBeNull();
  expect(getKqDecisionBalance(499,500)?.insufficient).toBe(true);
  for(const n of [undefined,null,NaN,-1,Infinity])expect(getKqDecisionBalance(n,0)).toBeNull();
  expect(getKqDecisionStockAfter(undefined,0,0)).toBeNull();
  expect(getKqDecisionStockAfter(0,0,0)).toBe(0);
  expect(getKqDecisionStockAfter(.25,.5,0)).toBeNull();
 });
 it("reprend sans les modifier les deux moyens du devis validé et les reliquats fractionnaires",()=>{
  const parts=[{material:"leaves",percent:50,origin:"stock"},{material:"straw",percent:50,origin:"buy"}] as const;
  const quote=getKqMulchMixQuote({leaves:rule,straw:rule},1,parts)!;
  expect(quote.cents).toBe(500);expect(quote.minutes).toBe(30);
  expect(getKqDecisionStockAfter(1,quote.stockNeeded.leaves??0,quote.spare.leaves??0)).toBe(.5);
  expect(getKqDecisionStockAfter(.25,quote.stockNeeded.straw??0,quote.spare.straw??0)).toBe(.75);
  const cmd={action:"bed-mulch-mix",zoneId:"bac",expectedRevision:7,parts:[...parts],expectedCents:quote.cents,expectedMinutes:quote.minutes} as Parameters<typeof getKqBedDecisionQuote>[0];
  const before=JSON.stringify(cmd);expect(getKqBedDecisionQuote(cmd)).toEqual({cents:500,minutes:30});expect(JSON.stringify(cmd)).toBe(before);
  expect(getKqBedDecisionQuote({action:"bed-olla-refill",zoneId:"bac",expectedRevision:7})).toBeNull();
 });
});
