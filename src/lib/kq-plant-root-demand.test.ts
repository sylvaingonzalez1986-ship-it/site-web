import { expect, it } from "vitest";
import { getKqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { createKqCultureCycle, isKqCultureCycle } from "./kanab-quest-culture-cycle";
import { getKqCultureCycleBoundary } from "./kanab-quest-culture-cycle-engine";
import { startKqGame, type KqGameState } from "./kanab-quest-game";
import { createKqWarehouseStarter, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import { getKqPlantView, getKqRootDemandPermille, prepareKqPlantCommand, type KqPlantCommand } from "./kq-plant-care";

const origin="2026-01-02T03:04:05.000Z";
const profile=getKqBuddieCultivationProfile("HH2026-022",2);
const cycle=createKqCultureCycle({profile,businessStartedAt:origin,plantedAt:Date.parse(origin)});
const warehouse=getKqWarehouseRunSnapshot(createKqWarehouseStarter(),1,"starter");
const start=startKqGame(901,{warehouse,cultivationProfile:profile,varietyCode:profile.buddieCode,cultureCycle:cycle,deckCodes:[]});
const growth=Date.parse(cycle.events[1].opensAt), bloom=Date.parse(cycle.events[2].opensAt);
function until(state:KqGameState,now:number) {
  for (;;) {
    const next=getKqCultureCycleBoundary(state,now);
    if (!next) return state;
    state=next.state;
  }
}
const open=until(start,growth);
const command=(state:KqGameState,at:number,c:KqPlantCommand)=>{
  const {tick,revision}=getKqPlantView(state.cultureCycle!,at,state.plantCare);
  const accepted=prepareKqPlantCommand(state,at,{command:c,expectedTick:tick,expectedRevision:revision,
    expectedGeneration:"beta-tested",expectedStageIndex:1,expectedZoneId:"starter"});
  expect(accepted).not.toBeNull();
  return {...state,plantCare:accepted!.plantCare};
};

it("la coupe ajuste le prochain bilan autorisé, pas les relevés ni les stocks du passé",()=>{
  const cut=command(command(open,growth,{kind:"defoliate",id:"base@0"}),growth,{kind:"defoliate",id:"base@1"});
  const before=until(cut,bloom-1);
  expect(before.cultureCycle!.events[2].rootDemandPermille).toBeUndefined();
  const forecast=getKqRootDemandPermille(before.cultureCycle!,before.plantCare!,2,bloom);
  const settled=until(cut,bloom+1);
  const factor=settled.cultureCycle!.events[2].rootDemandPermille;
  expect(forecast).toBe(factor);
  expect(factor).toBeGreaterThanOrEqual(250);
  expect(factor).toBeLessThan(990);
  expect(settled.cultureCycle!.events[0]).toEqual(until(open,bloom+1).cultureCycle!.events[0]);
  expect(settled.cultureCycle!.events[1]).toEqual(until(open,bloom+1).cultureCycle!.events[1]);
  expect(until(before,bloom+1)).toEqual(settled);
  expect(isKqCultureCycle(settled.cultureCycle)).toBe(true);
});

it("une culture sans geste garde son barème de stade",()=>{
  expect(until(open,bloom).cultureCycle!.events[2].rootDemandPermille).toBeUndefined();
});
