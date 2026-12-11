import { describe, expect, it } from "vitest";
import { createKqWarehouseStarter, getKqWarehouseQuote } from "./kanab-quest-warehouse";
import { draftKqDryerAppliance } from "./kq-dryer-installation";
import { createKqDryerPlanProjection, isKqDryerFanOnlyChange, isKqDryerPositionsOnlyChange, previewKqDryerFanMove, previewKqDryerObjectMove, previewKqPostHarvestObjectMove, isKqPostHarvestPositionsOnlyChange } from "./kq-dryer-plan-placement";
import { getKqDryerFanCoverage, getKqDryerAirCells, projectKqDryerAir } from "./kq-dryer-airflow";

describe("placement direct sur le plan du Séchoir", () => {
  const base = createKqWarehouseStarter();
  const saved = getKqWarehouseQuote(draftKqDryerAppliance(base,"KQ-DRY-FAN","fan")!,base).nextState;

  it.each([[10,10],[16,10],[20,10],[40,25]])("reconnaît la cellule projetée dans une salle %s × %s", (columns,rows) => {
    const plan=createKqDryerPlanProjection(columns,rows);
    for(let x=0;x<columns;x++) for(let y=0;y<rows;y++){
      const centre=plan.point(x+.5,y+.5);
      expect(plan.cell(centre.x,centre.y)).toEqual({x,y});
    }
    const outside=plan.point(columns+.5,rows+.5);
    expect(plan.cell(outside.x,outside.y)).toBeNull();
    expect(plan.cell(0,0)).toBeNull();
  });
  it("n'autorise ni collision ni sortie de salle", () => {
    const rack=saved.serviceZones!.find(z=>z.deviceCode==="SJ-DRYIT90")!;
    expect(previewKqDryerFanMove(saved,"fan",rack)).toBeNull();
    expect(previewKqDryerFanMove(saved,"fan",{x:10,y:2})).toBeNull();
    expect(previewKqDryerFanMove(saved,"fan",{x:2,y:-1})).toBeNull();
    expect(previewKqDryerFanMove(saved,"fan",{x:2.5,y:1})).toBeNull();
    expect(previewKqDryerFanMove(saved,rack.id,{x:2,y:1})).toBeNull();
  });
  it("déplace la portée visible et ne dessine aucune portée locale pour l’extracteur seul", () => {
    const dimensions = { columns: 10, rows: 10 };
    const mode = saved.dryingClimate!;
    const before = getKqDryerFanCoverage(saved,mode,dimensions);
    expect(before).toHaveLength(10);
    expect(before).toContainEqual({x:3,y:0});
    expect(before).not.toContainEqual({x:4,y:0});
    const moved = previewKqDryerFanMove(saved,"fan",{x:5,y:5})!;
    const after = getKqDryerFanCoverage(moved,mode,dimensions);
    expect(after).toHaveLength(25);
    expect(after).not.toContainEqual({x:0,y:0});
    expect(getKqDryerFanCoverage(moved,{...mode,airflow:false,exhaust:true},dimensions)).toEqual([]);
    expect(getKqDryerAirCells(moved,{...mode,airflow:false,exhaust:true}).every(cell=>cell.still)).toBe(true);
  });
  it("déplace seulement le ventilateur pour 0 € et corrige le brassage du filet", () => {
    const rack=saved.serviceZones!.find(z=>z.deviceCode==="SJ-DRYIT90")!;
    const moved=previewKqDryerFanMove(saved,"fan",{x:rack.x+1,y:rack.y})!;
    expect(isKqDryerFanOnlyChange(saved,moved)).toBe(true);
    expect(isKqDryerFanOnlyChange(saved,{...moved,dryerBays:1})).toBe(false);
    expect(isKqDryerFanOnlyChange(saved,saved)).toBe(false);
    expect(getKqWarehouseQuote(moved,saved).totalCostCents).toBe(0);
    expect(projectKqDryerAir(saved,"net-dry-trim",850)?.spoilagePermille).toBeGreaterThan(0);
    expect(projectKqDryerAir(moved,"net-dry-trim",850)?.spoilagePermille).toBe(0);
  });
  it("allows all purchased dryer fittings to move and saves combined moves for 0 €", () => {
    const heater = getKqWarehouseQuote(draftKqDryerAppliance(saved, "KQ-DRY-HEAT-TUBE", "heat")!, saved).nextState;
    const fixtures = getKqWarehouseQuote(draftKqDryerAppliance(heater, "KQ-DRY-DEHU", "dehu")!, heater).nextState;
    const rack = fixtures.serviceZones!.find(z=>z.deviceCode==="SJ-DRYIT90")!;
    const heatMoved = previewKqDryerObjectMove(fixtures, "heat", {x:5,y:5})!;
    expect(previewKqDryerObjectMove(heatMoved, rack.id, {x:5,y:5})).toBeNull();
    const both = previewKqDryerObjectMove(heatMoved, rack.id, {x:6,y:6})!;
    expect(both.serviceZones!.find(z=>z.id===rack.id)).toMatchObject({x:6,y:6});
    expect(isKqDryerPositionsOnlyChange(fixtures,both)).toBe(true);
    expect(isKqDryerPositionsOnlyChange(fixtures,{...both,dryerBays:1})).toBe(false);
    expect(isKqDryerPositionsOnlyChange(fixtures,{...both,dryingClimate:{heat:true,airflow:true,dehumidify:false}})).toBe(false);
    expect(getKqWarehouseQuote(both,fixtures).totalCostCents).toBe(0);
  });

});

describe("placement direct sur le plan du Stockage", () => {
  const legacy = createKqWarehouseStarter();
  const saved = { ...legacy, postHarvestLayout: 1 as const };
  it("réutilise la même grille sans déplacer ni modifier les autres pièces ou la climatisation", () => {
    const moved = previewKqPostHarvestObjectMove(saved, "starter-storage", { x: 0, y: 0 }, "storage")!;
    expect(moved.serviceZones?.find(zone => zone.id === "starter-storage")).toMatchObject({ x: 0, y: 0 });
    expect(moved.zones).toEqual(saved.zones);
    expect(moved.serviceZones?.find(zone => zone.kind === "drying")).toEqual(saved.serviceZones?.find(zone => zone.kind === "drying"));
    expect(isKqPostHarvestPositionsOnlyChange(saved, moved, "storage")).toBe(true);
    expect(isKqDryerPositionsOnlyChange(saved, moved)).toBe(false);
    expect(getKqWarehouseQuote(moved, saved).totalCostCents).toBe(0);
    expect(isKqPostHarvestPositionsOnlyChange(saved, {...moved, storageClimateCode: "SIM-STORAGE-CLIMATE-01"}, "storage")).toBe(false);
  });
  it("refuse les cases hors grille, occupées et les collisions historiques sur le plan partagé", () => {
    expect(previewKqPostHarvestObjectMove(legacy, "starter-storage", { x: 0, y: 0 }, "storage")).toBeNull();
    expect(previewKqPostHarvestObjectMove(saved, "starter-storage", { x: 10, y: 4 }, "storage")).toBeNull();
    expect(previewKqPostHarvestObjectMove(saved, "starter-drying", { x: 3, y: 3 }, "storage")).toBeNull();
    const two = {...saved,serviceZones:[...saved.serviceZones!, { ...saved.serviceZones![1], id:"other-storage", x: 4 }]};
    expect(previewKqPostHarvestObjectMove(two, "starter-storage", { x: 4, y: 9 }, "storage")).toBeNull();
  });
});
