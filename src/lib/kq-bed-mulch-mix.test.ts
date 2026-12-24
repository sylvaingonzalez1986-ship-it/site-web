import {describe,it,expect} from "vitest";
import {getKqMulchMixQuote,isKqMulchMixParts} from "./kq-bed-mulch";
import {parseKqMediumRequest} from "./kq-medium-recipes";
const rule={days:10,slow:12,matter:2,food:2};
const options={leaves:{...rule,priceCents:500,collectMinutes:105},straw:{...rule,priceCents:450,collectMinutes:90},chips:{...rule,priceCents:650,collectMinutes:150}};
const parts=[{material:"leaves",percent:50,origin:"buy"},{material:"straw",percent:50,origin:"buy"}];
describe("player mulch mix quote",()=>{
 it("charges two whole units, covers exactly one square metre, and preserves both half units",()=>{
  expect(getKqMulchMixQuote(options,1,parts)).toEqual({cents:950,minutes:60,stockNeeded:{},spare:{leaves:0.5,straw:0.5}});
  expect(getKqMulchMixQuote(options,1,parts.map(p=>({...p,origin:"stock"})))).toEqual({cents:0,minutes:30,stockNeeded:{leaves:0.5,straw:0.5},spare:{}});
 });
 it("scales to five square metres without granting free material",()=>{
  expect(getKqMulchMixQuote(options,5,[{...parts[0],percent:75},{...parts[1],percent:25}])).toMatchObject({cents:2900,minutes:120,spare:{leaves:0.25,straw:0.75}});
 });
 it("rejects duplicated, noncanonical and incomplete recipes",()=>{
  for(const candidate of [[parts[0],parts[0]],parts.slice().reverse(),[{...parts[0],percent:25},parts[1]], [{...parts[0],origin:"invalid"},parts[1]]]){
   expect(isKqMulchMixParts(candidate)).toBe(false);expect(getKqMulchMixQuote(options,1,candidate)).toBeNull();
  }
 });
 it("validates the same command boundary and preserves the exact recipe on replay",()=>{
  const cmd={action:"bed-mulch-mix",zoneId:"bac",expectedRevision:2,parts,expectedCents:950,expectedMinutes:60};
  const requestKey="e2242019-37d1-4380-b91d-93b1a7f12f34";
  expect(parseKqMediumRequest({requestKey,...cmd})).toEqual({requestKey,command:cmd});
  expect(parseKqMediumRequest({requestKey,...cmd,parts:[parts[0],{...parts[1],percent:75}]})).toBeNull();
  expect(parseKqMediumRequest({requestKey,...cmd,unsafe:1})).toBeNull();
 });
});
