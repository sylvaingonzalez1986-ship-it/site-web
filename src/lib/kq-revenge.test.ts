import { describe, expect, it } from "vitest";
import { compareRevenge, readRevenge, revengeProgress, revengeProposal, soloGoals, type RevengeLot } from "./kq-revenge";
import type { KqOfficialBattle } from "./kanab-quest-api";

const lot: RevengeLot = {id:"a",variety:"Bretagne",rules:3,created:1,source:"solo",stats:{regularity:71,mastery:74}};
const goal = {lot,stat:"regularity" as const};
const newer = (regularity:number):RevengeLot => ({...lot,created:2,id:"b",stats:{regularity, mastery:75}});
const battle: KqOfficialBattle = {
  status:"verdict",id:"jury",seed:2,lockedAt:"2026-01-03",verdictAt:"2026-01-03",winner:"opponent",
  playerFlower:{...lot,rulesVersion:3, ...{createdAt:"2026-01-01"}},
  opponentFlower:{id:"rival",variety:"Autre",stats:{regularity:73,mastery:74}},
  rounds:["showcase","jar-opening","consistency"].map((code,index) => ({
    code,label:code,explanation:"",winner:"opponent",playerScore:index===2?72.1:68,opponentScore:index===2?73.4:75,
  })),
};
describe("Ma revanche", () => {
  it("uses the nearest loss and credits a distinct flower regardless of the new verdict", () => {
    const pin = revengeProposal(battle)!;
    expect(pin).toMatchObject({round:"consistency",stat:"regularity"});
    const next = {...newer(75),source:"verdict" as const,created:Date.parse("2026-01-04")};
    expect(compareRevenge(pin,next)).toMatchObject({complete:true,delta:4,remaining:0});
    expect(readRevenge(JSON.stringify({pin,earned:{goal:pin,result:next}})).earned).toBeTruthy();
  });
  it("keeps the first success even if a later crop did worse",()=>{
    expect(compareRevenge(goal,newer(73))).toMatchObject({delta:2,remaining:2,complete:false});
    expect(revengeProgress(goal,[{...newer(66),id:"c",created:3},newer(75)])?.result.id).toBe("b");
  });
  it("rejects older, duplicate, missing, different variety or rule versions",()=>{
    for(const patch of [{created:0},{created:1},{id:"a"},{variety:"A"},{rules:2},{stats:{}}]){
      expect(compareRevenge(goal,{...newer(80),...patch})).toBeNull();
    }
    expect(revengeProposal({...battle,status:"locked"})).toBeUndefined();
    expect(revengeProposal({...battle,playerFlower:{...battle.playerFlower,rulesVersion:undefined}})).toBeUndefined();
    expect(readRevenge('{"pin":{}}').pin).toBeUndefined();
  });
  it("selects the personal best in solo without a duel, with a different criterion at 99",()=>{
    expect(soloGoals([lot,newer(99)]).map(g=>g.stat)).toEqual(["mastery"]);
    expect(soloGoals([lot])[0]).toEqual(goal);
    expect(compareRevenge({...goal,lot:{...lot,stats:{regularity:97.2}}},newer(99))).toMatchObject({target:99,delta:1.8,complete:true});
    expect(revengeProposal({...battle,playerFlower:{...battle.playerFlower,stats:{regularity:99,mastery:74}}})?.stat).toBe("mastery");
  });
});
