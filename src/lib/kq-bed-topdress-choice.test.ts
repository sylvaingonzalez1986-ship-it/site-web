import {describe,expect,it} from "vitest";
import {getKqTopdressChoices,recommendKqTopdress} from "./kq-bed-topdress-choice";
import type {KqMulchCode,KqMulchOption} from "./kq-bed-mulch";

const rule=(n:number,p:number,k:number,priceCents:number|null,days=8):KqMulchOption=>({
 nutrients:{n,p,k},priceCents,days,slow:5,matter:1,food:1,collectMinutes:null,
});
const options:Partial<Record<KqMulchCode,KqMulchOption>>={
 "terralba-comfrey":rule(5,4,8,825),"terralba-nettle":rule(7,2,6,590),
 "kitchen-compost":rule(8,6,7,650),jute:rule(0,0,0,950),
 "coffee-compost":{...rule(9,2,3,null),collectMinutes:90},
};
describe("apport ciblé du bac",()=>{
 it("calcule au tarif serveur, garde le stock même si le tarif de référence diverge",()=>{
  const choices=getKqTopdressChoices(options,{"terralba-comfrey":2},2,2500,240);
  expect(choices.find(x=>x.code==="terralba-comfrey")?.offers).toEqual([
   {origin:"stock",cents:0,minutes:30,blocked:null},{origin:"buy",cents:1650,minutes:60,blocked:null},
  ]);
  expect(choices.map(x=>x.code)).not.toContain("jute");
  expect(recommendKqTopdress(choices,"k",8)?.choice.code).toBe("terralba-comfrey");
  expect(recommendKqTopdress(choices,"p",6)?.choice.code).toBe("kitchen-compost");
 });
 it("ne conseille ni une commande bloquée ni un apport quand rien ne manque",()=>{
  const choices=getKqTopdressChoices(options,{"terralba-comfrey":1},2,100,30);
  expect(choices.find(x=>x.code==="terralba-comfrey")?.offers[0]).toMatchObject({origin:"buy",blocked:"Budget insuffisant"});
  expect(recommendKqTopdress(choices,"n",4)).toBeNull();
  expect(recommendKqTopdress(choices,"n",0)).toBeNull();
 });
});
