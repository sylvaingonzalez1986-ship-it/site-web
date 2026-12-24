import {describe,expect,it} from "vitest";
import {estimateKqTopdressRelease,getKqTopdressAlternative,getKqTopdressSurface,getKqTopdressChoices,recommendKqTopdress} from "./kq-bed-topdress-choice";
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

describe("temps de culture et apports du bac",()=>{
 const catalogue={
  "kitchen-compost":{...rule(8,6,7,650,14),collectMinutes:60,releaseShape:.90},
  "garden-greens":{...rule(5,2,6,null),collectMinutes:45,releaseShape:.65},
 };
 const choices=getKqTopdressChoices(catalogue,{},1,2000,720);
 it("convertit le catalogue en jours de culture après l’arrondi du bonus des habitants",()=>{
  expect(choices.map(c=>c.days)).toEqual([84,48]);
  expect(getKqTopdressChoices(catalogue,{},1,2000,720,true).map(c=>c.days)).toEqual([66,36]);
 });
 it("compare les quantités libérables à temps avant de départager par le prix et la durée",()=>{
  expect(estimateKqTopdressRelease(choices[0],33)?.p).toBe(2);
  expect(estimateKqTopdressRelease(choices[1],33)?.p).toBe(1);
  expect(recommendKqTopdress(choices,"p",2,33)).toMatchObject({choice:{code:"kitchen-compost"},amount:2,
   offer:{origin:"collect",minutes:90,cents:0}});
  expect(recommendKqTopdress(choices,"p",2,48)?.choice.code).toBe("garden-greens");
  expect(recommendKqTopdress(choices,"p",2,33,true)).toBeNull();
 });
 it("ne conseille rien sans courbe, après le cycle ou sans temps utile",()=>{
  expect(recommendKqTopdress(choices,"k",2,null)).toBeNull();
  expect(recommendKqTopdress(choices,"k",2,0)).toBeNull();
  expect(recommendKqTopdress(getKqTopdressChoices(options,{},1,2000,720),"k",2,33)).toBeNull();
  expect(estimateKqTopdressRelease(choices[0],NaN)).toBeNull();
 });
});

describe("couverture des manques au prochain bilan",()=>{
 const catalogue={
  "kitchen-compost":{...rule(8,6,7,650,14),collectMinutes:60,releaseShape:.90},
  "garden-greens":{...rule(5,2,6,null),collectMinutes:45,releaseShape:.65},
  "terralba-horsetail":{...rule(1,1,3,690,15),releaseShape:1.3},
 };
 const choices=getKqTopdressChoices(catalogue,{},1,0,90,true);
 const gap={n:3,p:2,k:3};
 const primary=recommendKqTopdress(choices,"n",3,29);
 it("permet de comparer le phosphore sans sacrifier N ou K ni changer la suggestion",()=>{
  expect(primary?.choice).toMatchObject({code:"garden-greens",days:36});
  expect(estimateKqTopdressRelease(primary!.choice,29)).toEqual({n:4,p:1,k:5});
  const other=getKqTopdressAlternative(choices,primary,gap,29);
  expect(other).toMatchObject({choice:{code:"kitchen-compost",days:66},gain:{n:0,p:1,k:0},
   offer:{origin:"collect",minutes:90,cents:0}});
  expect(estimateKqTopdressRelease(other!.choice,29)).toEqual(gap);
  expect(recommendKqTopdress(choices,"n",3,29)).toEqual(primary);
 });
 it("refuse les gains hors besoin ou qui aggravent une autre pénurie",()=>{
  for(const g of [{...gap,p:1},{...gap,n:4},{...gap,k:4},{...gap,p:NaN}]){
   expect(getKqTopdressAlternative(choices,primary,g,29)).toBeNull();
  }
 });
 it("écarte toute autre dépense, origine, durée de travail ou offre bloquée",()=>{
  for(const delta of [{cents:5},{origin:"stock" as const},{minutes:120},{blocked:"Temps insuffisant"}]){
   const changed={...choices[0],offers:[{...choices[0].offers[0],...delta}]};
   expect(getKqTopdressAlternative([changed],primary,gap,29)).toBeNull();
  }
  expect(recommendKqTopdress(getKqTopdressChoices(catalogue,{},1,0,89,true),"n",3,29)).toBeNull();
 });
 it("ne compare rien sans bilan, sans conseil ou à vitesse réduite sans avantage",()=>{
  expect(getKqTopdressAlternative(choices,null,gap,29)).toBeNull();
  expect(getKqTopdressAlternative(choices,primary,gap,null)).toBeNull();
  expect(getKqTopdressAlternative(choices,primary,null,29)).toBeNull();
  expect(getKqTopdressAlternative(choices,primary,gap,29,true)).toBeNull();
 });
 it("distingue le total de la prêle des points libérés avant les quatre bilans",()=>{
  for(const fast of [true,false]){
   const item=getKqTopdressChoices(catalogue,{},1,690,90,fast)[2];
   expect(item.nutrients).toEqual({n:1,p:1,k:3});
   for(const day of [7,14,23,29])expect(estimateKqTopdressRelease(item,day)).toEqual({n:0,p:0,k:0});
  }
 });
 it("tient compte de la couche supérieure et de son air sans les galeries",()=>{
  const top=(w:number,structure=50)=>getKqTopdressSurface({structure,pockets:{water:[w,65,65]}});
  expect(top(41).reason).toBe("Surface sèche");
  expect(top(42).slow).toBe(false);
  expect(top(78).slow).toBe(false);
  expect(top(79).reason).toBe("Surface peu aérée");
  expect(top(89,80).slow).toBe(false);
  expect(top(90,80).reason).toBe("Surface saturée");
  expect(getKqTopdressSurface({structure:50,dryNow:true,pockets:{water:[65,25,25]}}).slow).toBe(false);
 });
 it("reste prudent sans mesure de surface exploitable",()=>{
  for(const water of [[],[NaN],[101],[-1]]){
   expect(getKqTopdressSurface({structure:50,pockets:{water}})).toEqual({slow:true,reason:"Surface non mesurée"});
  }
  expect(getKqTopdressSurface(null).slow).toBe(true);
 });
});
