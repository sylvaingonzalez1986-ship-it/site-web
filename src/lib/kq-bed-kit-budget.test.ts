import { expect, it } from "vitest";
import { estimateBedWithKits } from "./kq-bed-kit-budget";
import type { KqBedMixQuote } from "./kq-medium-recipes";

const kit = { name:"Kit", sourceId:997, sourceVariant:3633, priceCents:1990,
  contents:{ TERREAUH10:10000, "KIT-COMPOST":2000, "KIT-STRUCTURE":2000 } };
const rows: KqBedMixQuote["rows"] = [
  { code:"KIT-COMPOST", required:3000, onHand:0, packSize:null, packs:0, packCents:null, unit:"mL" },
  { code:"KIT-STRUCTURE", required:5000, onHand:0, packSize:null, packs:0, packCents:null, unit:"mL" },
  { code:"TERREAUH10", required:236995, onHand:0, packSize:25000, packs:10, packCents:1290, unit:"mL" },
  { code:"VERMICULITE5", required:5000, onHand:0, packSize:5000, packs:1, packCents:790, unit:"mL" },
  { code:"BIOCHAR1", required:1, onHand:0, packSize:1000, packs:1, packCents:890, unit:"g" },
];

it("counts three whole kits once and credits 30 L before pricing 250 L",()=>{
  expect(estimateBedWithKits(rows,kit)).toEqual({quantity:3, kitCents:5970, fillCents:13290, totalCents:19260,
    packs:{TERREAUH10:9, VERMICULITE5:1, BIOCHAR1:1}});
  expect(rows[2].packs).toBe(10);
});
it("respects partial stocks and does not buy a pack at the exact boundary",()=>{
  const partial=rows.map((row,i)=>({...row,onHand:[1000,3000,226995,5000,1][i]}));
  expect(estimateBedWithKits(partial,kit)).toMatchObject({quantity:1,fillCents:0,totalCents:1990});
  partial[2].onHand--;
  expect(estimateBedWithKits(partial,kit)?.fillCents).toBe(1290);
});
it("never guesses missing prices or kit-only coverage",()=>{
  expect(estimateBedWithKits(rows)).toBeNull();
  expect(estimateBedWithKits(rows,{...kit,contents:{}})).toBeNull();
  expect(estimateBedWithKits([...rows.slice(0,4),{...rows[4],packCents:null}],kit)).toBeNull();
  expect(estimateBedWithKits(rows.slice(2),kit)).toBeNull();
});
