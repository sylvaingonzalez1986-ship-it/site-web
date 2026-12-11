import { describe, expect, it } from "vitest";
import { advanceKqStage, getKqRunProjection, startKqGame, type KqGameState } from "./kanab-quest-game";
import { getKqDryerAirCells, getKqDryerSpoilage, isKqDryerAirSnapshot, projectKqDryerAir } from "./kq-dryer-airflow";
import { createKqWarehouseStarter, type KqWarehouseState } from "./kanab-quest-warehouse";

const poor: KqWarehouseState = { ...createKqWarehouseStarter(), postHarvestLayout: 1, dryingApplianceLayout: 1,
  dryingClimate: { heat:false,dehumidify:false,airflow:true,exhaust:false },
  serviceZones: [
    { id:"net",name:"Filets",kind:"drying",deviceCode:"SJ-DRYIT90",x:2,y:2,width:2,height:1 },
    { id:"fan",name:"Ventilateur",kind:"drying",deviceCode:"KQ-DRY-FAN",x:7,y:9,width:1,height:1 },
    { id:"out",name:"Extracteur",kind:"drying",deviceCode:"KQ-DRY-EXTRACT",x:9,y:9,width:1,height:1 },
  ],
};
const good = { ...poor, serviceZones: poor.serviceZones!.map(zone => zone.id === "fan" ? { ...zone,x:1,y:2 } : zone) };
const method = "net-dry-trim";

describe("humidity pockets at equal lot, clock and installed equipment", () => {
  it("uses the position relative to each drying support, not only the number of devices", () => {
    expect(projectKqDryerAir(poor,method,1750)).toMatchObject({version:3,cells:2,stillCells:2,spoilagePermille:200,humidity:{peak:92,end:74}});
    expect(projectKqDryerAir(good,method,1750)).toMatchObject({version:2,cells:2,stillCells:0,spoilagePermille:0,humidity:{peak:92}});
    const half = { ...poor, serviceZones: poor.serviceZones!.map(zone => zone.id === "fan" ? {...zone,x:0,y:1} : zone) };
    expect(projectKqDryerAir(half,method,1750)).toMatchObject({stillCells:1,spoilagePermille:100});
  });

  it("does not mistake extraction for air circulation or make a light lot as risky as a full one", () => {
    expect(projectKqDryerAir(poor,method,200)?.spoilagePermille).toBe(8);
    const onlyExtractor = { ...good, dryingClimate:{...good.dryingClimate!,airflow:false,exhaust:true} };
    expect(projectKqDryerAir(onlyExtractor,method,1750)).toMatchObject({stillCells:2,spoilagePermille:200,humidity:{peak:84,end:68}});
    const settings = { ...good.dryingClimate!,airflow:false };
    expect(getKqDryerAirCells(good,settings).every(cell => cell.still)).toBe(true);
    expect(projectKqDryerAir({...poor,dryingApplianceLayout:undefined},method,1750)).toBeNull();
  });

  it("compares the same load with moisture removal and still reads historical saves", () => {
    const dryRoom: KqWarehouseState = { ...poor, dryingClimate: { ...poor.dryingClimate!, exhaust:true,dehumidify:true },
      serviceZones: [...poor.serviceZones!,{ id:"dehu",name:"Déshumidificateur",kind:"drying",deviceCode:"KQ-DRY-DEHU",x:1,y:1,width:1,height:1 }] };
    const initial = projectKqDryerAir(poor,method,1750)!;
    const relieved = projectKqDryerAir(dryRoom,method,1750)!;
    expect(initial.humidity).toEqual({start:58,peak:92,mid:85,end:74});
    expect(relieved.humidity).toEqual({start:58,peak:72,mid:70,end:63});
    expect(relieved.spoilagePermille).toBeLessThan(initial.spoilagePermille);
    expect(isKqDryerAirSnapshot(relieved)).toBe(true);
    expect(isKqDryerAirSnapshot({...relieved,spoilagePermille:0})).toBe(false);
    expect(isKqDryerAirSnapshot({version:1,cells:2,stillCells:2,spoilagePermille:200})).toBe(true);
  });

  it("keeps the heated and humid profiles distinct when both risks coexist", () => {
    const hot: KqWarehouseState = { ...poor, dryingClimate: { ...poor.dryingClimate!, heat:true,temperatureC:26 },
      serviceZones: [...poor.serviceZones!,{id:"heat",name:"Chauffage",kind:"drying",deviceCode:"KQ-DRY-HEAT-TUBE",x:2,y:3,width:1,height:1}] };
    const near=projectKqDryerAir(hot,method,250)!;
    const far=projectKqDryerAir({...hot, serviceZones:hot.serviceZones!.map(z=>z.id==="heat"?{...z,x:8,y:8}:z)},method,250)!;
    expect(near).toMatchObject({version:3,heatAromaLoss:16,humidity:{end:43},stagnantHumidity:{end:63}});
    expect(far).toMatchObject({version:3,heatAromaLoss:0,humidity:{end:63}});
    expect(near.spoilagePermille).toBe(far.spoilagePermille);
    expect(isKqDryerAirSnapshot(near)).toBe(true);
    expect(isKqDryerAirSnapshot({...near,humidity:far.humidity})).toBe(false);
  });

  it("discards the spoiled part once and leaves the rest of the lot", () => {
    expect(getKqDryerSpoilage(1750,projectKqDryerAir(poor,method,1750)!)).toEqual({usableGrams:1400,spoiledGrams:350});
    const base = startKqGame(158);
    const prior = { ...base, stageIndex:5, phase:"resolved", care:{...base.care!,vitality:75,terpenes:76},
      cultureCycle: { ...base.cultureCycle, dryingAir:projectKqDryerAir(poor,method,1750)! } } as KqGameState;
    const gross = getKqRunProjection(prior).harvestGrams;
    expect(gross).toBeGreaterThan(0);
    const final = advanceKqStage(prior);
    expect(final.cultureCycle?.spoiledDryGrams).toBeGreaterThan(0);
    expect(final.harvestGrams).toBeLessThan(gross);
    expect(final.harvestGrams! + final.cultureCycle!.spoiledDryGrams!).toBeCloseTo(gross,8);
    expect(advanceKqStage(final)).toEqual(final);
  });
});
