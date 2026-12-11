import { describe, expect, it } from "vitest";
import { projectKqDryingClimate, isKqDryingClimateBatch } from "./kanab-quest-drying-climate";
import { getKqDryerAppliances } from "./kq-dryer-appliances";
import { draftKqDryerAppliance } from "./kq-dryer-installation";
import { createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseSummary } from "./kanab-quest-warehouse";

const baseline = createKqWarehouseStarter();
const load = { capacityGrams: 1000, estimatedDryGrams: 850, roomM3: 250 };
const allOn = { heat: true, airflow: true, dehumidify: true };

describe("a dedicated appliance is bought, installed and used", () => {
  it("uses the existing paid warehouse quote and preserves owned equipment on replacement", () => {
    const install = getKqWarehouseQuote(draftKqDryerAppliance(baseline, "KQ-DRY-FAN", "fan")!, baseline);
    expect(install.purchases.map(line => [line.code, line.quantity, line.device.priceCents])).toEqual([["KQ-DRY-FAN", 1, 3990]]);
    expect(install.nextState.dryingClimate).toEqual({ heat: false, dehumidify: false, airflow: true });
    expect(getKqWarehouseSummary(install.nextState).dryingCapacityGrams).toBe(getKqWarehouseSummary(baseline).dryingCapacityGrams);
    const tube = getKqWarehouseQuote(draftKqDryerAppliance(install.nextState, "KQ-DRY-HEAT-TUBE", "tube")!, install.nextState).nextState;
    const blower = getKqWarehouseQuote(draftKqDryerAppliance(tube, "KQ-DRY-HEAT-BLOWER", "replacement")!, tube);
    expect(blower.nextState.serviceZones?.find(zone => zone.id === "tube")?.deviceCode).toBe("KQ-DRY-HEAT-BLOWER");
    expect(getKqDryerAppliances(blower.nextState)).toEqual(["KQ-DRY-FAN","KQ-DRY-HEAT-BLOWER"]);
    expect(blower.nextState.equipment.find(item => item.code === "KQ-DRY-HEAT-TUBE")?.quantity).toBe(1);
    expect(getKqWarehouseQuote(draftKqDryerAppliance(blower.nextState, "KQ-DRY-HEAT-TUBE", "buy-again")!, blower.nextState).totalCostCents).toBe(0);
    expect(draftKqDryerAppliance({ ...baseline, serviceZones: [] }, "KQ-DRY-FAN", "no-rack")).toBeNull();
  });

  it("masks unavailable equipment and calculates usage from the installed model", () => {
    const passive = projectKqDryingClimate(allOn, load, []);
    const fan = projectKqDryingClimate(allOn, load, ["KQ-DRY-FAN"]);
    const dehu = projectKqDryingClimate(allOn, load, ["KQ-DRY-DEHU", "KQ-DRY-FAN"]);
    const tube = projectKqDryingClimate(allOn, load, ["KQ-DRY-HEAT-TUBE", "KQ-DRY-DEHU", "KQ-DRY-FAN"]);
    const blower = projectKqDryingClimate(allOn, load, ["KQ-DRY-HEAT-BLOWER", "KQ-DRY-DEHU", "KQ-DRY-FAN"]);
    expect(passive).toMatchObject({ version: 3, heat: false, airflow: false, dehumidify: false, wattHours: 0 });
    expect(fan).toMatchObject({ heat: false, airflow: true, dehumidify: false, wattHours: 150 });
    expect(dehu.baseMinutes).toBeLessThan(fan.baseMinutes);
    expect(tube).toMatchObject({baseMinutes:300,wattHours:1575,qualityDeltaCenti:5});
    expect(blower).toMatchObject({baseMinutes:240,wattHours:9080,qualityDeltaCenti:-20});
    expect(blower.wattHours).toBeGreaterThan(tube.wattHours);
    expect(blower.qualityDeltaCenti).toBeLessThan(tube.qualityDeltaCenti);
    expect([passive,fan,dehu,tube,blower].every(isKqDryingClimateBatch)).toBe(true);
    expect(isKqDryingClimateBatch({ ...fan, wattHours: 0 })).toBe(false);
    expect(projectKqDryingClimate(allOn, load).version).toBe(2);
  });
  it("extracts separately from circulation, and does not double-count moisture removal", () => {
    const extraction = "KQ-DRY-EXTRACT", fan = "KQ-DRY-FAN", dehu = "KQ-DRY-DEHU";
    const pending = draftKqDryerAppliance(baseline, extraction, "extractor")!;
    expect(pending.dryingClimate?.exhaust).toBe(false);
    const quote = getKqWarehouseQuote(pending, baseline);
    expect(quote.purchases.map(p => p.code)).toEqual([extraction]);
    const switches = { heat:false, airflow:true, dehumidify:false, exhaust:true };
    const off = projectKqDryingClimate({...switches,exhaust:false},load,[fan,extraction]);
    const on = projectKqDryingClimate(switches,load,[fan,extraction]);
    const extractionOnly = projectKqDryingClimate(switches,load,[extraction]);
    expect(off).toMatchObject({version:4, exhaust:false, baseMinutes:450, wattHours:150});
    expect(on).toMatchObject({version:4, exhaust:true, baseMinutes:405, wattHours:540, qualityDeltaCenti:-15});
    expect(extractionOnly).toMatchObject({airflow:false,exhaust:true,baseMinutes:555,wattHours:555,qualityDeltaCenti:-45});
    expect(extractionOnly.baseMinutes).toBeGreaterThan(on.baseMinutes);
    for (const [grams,humidity] of [[250,false],[850,true]] as const) {
      const equipment = humidity ? [fan,extraction,dehu] : [fan,extraction];
      const out = projectKqDryingClimate({...switches,dehumidify:humidity,exhaust:false},{...load,estimatedDryGrams:grams},equipment);
      const air = projectKqDryingClimate({...switches,dehumidify:humidity},{...load,estimatedDryGrams:grams},equipment);
      expect(air.baseMinutes).toBe(out.baseMinutes);
      expect(air.qualityDeltaCenti).toBe(out.qualityDeltaCenti);
      expect(air.wattHours).toBeGreaterThan(out.wattHours);
    }
    const largeRoom = {...load,roomM3:2500};
    expect(projectKqDryingClimate({...switches,exhaust:false},largeRoom,[fan,extraction]).baseMinutes
      - projectKqDryingClimate(switches,largeRoom,[fan,extraction]).baseMinutes).toBe(4);
    expect(isKqDryingClimateBatch(on)).toBe(true);
    expect(isKqDryingClimateBatch({...on,appliances:[fan]})).toBe(false);
  });

});
