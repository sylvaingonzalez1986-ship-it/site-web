import {describe,expect,it} from "vitest";
import {getKqReleveLaunchIssues,applyKqReleveProductionAction as act,createKqReleveExpansion,getKqReleveHarvests,type KqReleveProductionState} from "./kanab-quest-releve-production";
import {canPerformKqBasicCare} from "./kanab-quest-care";
import {getReleveNativeFlowers} from "./kanab-quest-releve-culture";

describe("two consecutive isolated rehearsal cultures",()=>{
 it("uses the original decision engine through drying, maturation and a simulated jury",()=>{
  let state=createKqReleveExpansion();
  let prior:KqReleveProductionState|undefined;
  const reports=[];
  for(const [cycle,buddieCode] of ["HH2026-005","HH2026-010"].entries()) {
    if(prior)state={...createKqReleveExpansion(),warehouse:prior.warehouse,draftWarehouse:prior.draftWarehouse,
      cashCents:prior.cashCents,clock:prior.clock+86_400_000,revision:prior.revision,
      recentBuddieCodes:prior.recentBuddieCodes};
    state=act(act(state,{type:"assign",zoneId:"culture-1",buddieCode}),{type:"save-plan"});
    expect(getKqReleveLaunchIssues(state)).toEqual([]);
    state=act(state,{type:"launch"});
    const held=state;
    expect(act(state,{type:"launch"})).toBe(held);
    for(let i=0;i<6&&state.game?.phase!=="complete";i++){
      if(state.game&&canPerformKqBasicCare(state.game).allowed)state=act(state,{type:"basic-care"});
      state=act(state,{type:"roll"});
      expect(()=>act(state,{type:"roll"})).toThrow();
      state=act(JSON.parse(JSON.stringify(state)),{type:"resolve"});
      if(state.game?.phase!=="complete")state=act(state,{type:"advance"});
    }
    const lot=getKqReleveHarvests(state)[0];
    expect(lot?.game.harvestGrams).toBeGreaterThan(0);
    expect(()=>act(state,{type:"duel",zoneId:"culture-1"})).toThrow();
    state=act(state,{type:"mature"});
    expect(getReleveNativeFlowers(state)[0]?.storage?.stage).toBe("ready");
    state=act(state,{type:"duel",zoneId:"culture-1"});
    state=act(state,{type:"verdict",zoneId:"culture-1"});
    expect(state.battles["culture-1"].status).toBe("verdict");
    reports.push({cycle:cycle+1,grams:lot.game.harvestGrams});
    prior=state;
  }
  expect(reports).toHaveLength(2);
 });
});
