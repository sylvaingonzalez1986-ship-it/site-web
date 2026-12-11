import { expect,test } from "vitest";
import { advanceKqStage,getKqRunProjection,startKqGame,type KqGameState } from "./kanab-quest-game";
import { getKqDryerExposureSpoilage } from "./kq-drying-live-loss";

test("the lot forecast and settlement use the same gross mass and one rounding",()=>{
 const base=startKqGame(158);
 const stage={...base,stageIndex:5,phase:"resolved",care:{...base.care!,vitality:75},
  cultureCycle:{...base.cultureCycle,dryingAir:{version:1,cells:2,stillCells:2,spoilagePermille:200}}} as KqGameState;
 const gross=getKqRunProjection(stage).harvestGrams;
 expect(gross).toBeGreaterThan(0);
 const estimate=getKqDryerExposureSpoilage(gross,100000000);
 const corrected=advanceKqStage(stage,100000000);
 expect(corrected.harvestGrams).toBe(estimate.usableGrams);
 expect(corrected.cultureCycle?.spoiledDryGrams).toBe(estimate.spoiledGrams);
 expect(corrected.harvestGrams!+corrected.cultureCycle!.spoiledDryGrams!).toBeCloseTo(gross);
 expect(advanceKqStage(corrected,100000000)).toBe(corrected);
 const frozen=advanceKqStage(stage);
 expect(frozen.harvestGrams).toBeLessThan(corrected.harvestGrams!);
 expect(advanceKqStage(stage,0).cultureCycle?.spoiledDryGrams).toBe(0);
 expect(getKqDryerExposureSpoilage(1750,150000000)).toEqual({usableGrams:1487.5,spoiledGrams:262.5});
 expect(getKqDryerExposureSpoilage(.5,100000000)).toEqual({usableGrams:.4,spoiledGrams:.1});
});
