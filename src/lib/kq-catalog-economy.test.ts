import {describe,expect,it} from "vitest";
import {breakEvenWholeGrams,catalogPurchasePlan,standaloneUseCost} from "./kq-catalog-economy";
const kit={key:"semis",cents:1990,contents:{soil:10000,compost:2000,mineral:2000,molasses:100}};
const singles={
 soil:{key:"soil",cents:1290,contents:{soil:25000}},
 verm:{key:"verm",cents:790,contents:{verm:5000}},
};
describe("catalogue purchase plan",()=>{
 it("counts a kit once, not once per missing ingredient",()=>{
  const plan=catalogPurchasePlan({soil:20000,compost:4000,mineral:4000},{},singles,kit,["compost","mineral"]);
  expect(plan).toEqual({items:[{key:"semis",count:2,cents:3980}],cashCents:3980,left:{soil:0,compost:0,mineral:0,molasses:200}});
 });
 it("uses remaining stock first and buys only whole packs",()=>{
  expect(catalogPurchasePlan({soil:18000,verm:2000},{soil:17000,verm:1000},singles,kit,["compost","mineral"]))
   .toMatchObject({cashCents:2080,left:{soil:24000,verm:4000}});
  expect(catalogPurchasePlan({soil:18000},{soil:18000},singles)?.cashCents).toBe(0);
 });
 it("keeps unavailable prices and missing configurations unknown",()=>{
  expect(catalogPurchasePlan({unknown:5},{},singles)).toBeNull();
  expect(breakEvenWholeGrams(1990,300)).toBe(7);
  expect(breakEvenWholeGrams(1990,800)).toBe(3);
  expect(breakEvenWholeGrams(1990,0)).toBeNull();
 });
});
it("distinguishes consumed inputs from cash spent on whole packs",()=>{
 expect(standaloneUseCost({soil:10000},singles)).toBe(516);
 expect(standaloneUseCost({soil:9000,verm:1000},singles)).toBe(622);
 expect(standaloneUseCost({soil:10000,compost:2000,mineral:2000},singles)).toBeNull();
});
