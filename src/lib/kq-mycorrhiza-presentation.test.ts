import {describe,expect,it} from "vitest";
import {getKqMycorrhizaStatus,KQ_MYCORRHIZA_REASONS} from "./kq-mycorrhiza-presentation";
describe("mycorrhiza availability as reported by the game",()=>{
 it.each(Object.keys(KQ_MYCORRHIZA_REASONS).filter(reason=>reason!=="ready") as Exclude<keyof typeof KQ_MYCORRHIZA_REASONS,"ready">[])("explains %s even with stock",reason=>{
  expect(getKqMycorrhizaStatus({eligible:false,reason,stock:1})).toEqual({available:false,message:KQ_MYCORRHIZA_REASONS[reason]});
 });
 it("does not grant access or invent a cause on old responses",()=>{
  expect(getKqMycorrhizaStatus({eligible:false,stock:1}).message).toBe(KQ_MYCORRHIZA_REASONS.unconfirmed);
  expect(getKqMycorrhizaStatus({eligible:undefined,reason:"ready",stock:1}).available).toBe(false);
 });
 it("requires a confirmed available reserve",()=>{
  expect(getKqMycorrhizaStatus({eligible:true,stock:1}).available).toBe(true);
  for(const stock of [NaN,Infinity,-1,0.5])expect(getKqMycorrhizaStatus({eligible:true,stock}).available).toBe(false);
  expect(getKqMycorrhizaStatus({eligible:true,stock:1,stockUnconfirmed:true}).available).toBe(false);
  expect(getKqMycorrhizaStatus({eligible:true,stock:0,delivery:"2026-12-26"}).message).toMatch(/livraison/);
  expect(getKqMycorrhizaStatus({eligible:true,stock:0}).message).toMatch(/Aucune dose/);
  expect(getKqMycorrhizaStatus({eligible:true,stock:1,blocked:true}).available).toBe(false);
  expect(getKqMycorrhizaStatus({eligible:true,stock:1,applied:true}).message).toMatch(/déjà/);
 });
});
