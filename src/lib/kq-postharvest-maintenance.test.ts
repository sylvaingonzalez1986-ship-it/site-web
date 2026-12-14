import { it, expect } from "vitest";
import { createKqWarehouseEmpty, type KqWarehouseServiceZone } from "./kanab-quest-warehouse";
import { failedDryers, operationalDryerView, postHarvestAsset } from "./kq-postharvest-maintenance";
import { getKqDryerAppliances } from "./kq-dryer-appliances";

const fan = (id: string, x: number): KqWarehouseServiceZone =>
  ({ id, x, y: 1, name: "Ventilation", width: 1, height: 1, kind: "drying", deviceCode: "KQ-DRY-FAN" });
const plan = { ...createKqWarehouseEmpty(), dryingApplianceLayout: 1 as const, serviceZones: [fan("a",1),fan("b",2)] };
const a = { assetId: "11111111-2222-4333-8444-555555555555", paidCents: 2111 };
const b = { assetId: "22222222-2222-4333-8444-555555555555", paidCents: 3990 };
const legacy = { storage: null, drying: { a: 10, b: 90 }, failedDryerCodes: ["KQ-DRY-FAN"] };

it("retire seulement l’appareil en panne de la prévision, sans le retirer du plan", () => {
  const meter = { ...legacy, assets: { "dry:a": { ...a, failed: false }, "dry:b": { ...b, failed: true } } };
  const failed = failedDryers(plan, meter);
  expect([...failed]).toEqual(["b"]);
  const view = operationalDryerView(plan, failed);
  expect(view.serviceZones?.map(item=>item.id)).toEqual(["a"]);
  expect(getKqDryerAppliances(view)).toEqual(["KQ-DRY-FAN"]);
  expect(plan.serviceZones).toHaveLength(2);
  meter.assets["dry:b"].failed = false;
  expect(operationalDryerView(plan,failedDryers(plan,meter))).toBe(plan);
});

it("ne devine ni panne ni devis pour un historique sans achat ou un modèle ambigu", () => {
  expect(postHarvestAsset(legacy,"dry:a")).toBeUndefined();
  expect(failedDryers(plan,legacy).size).toBe(0);
  const oldMeter = {...legacy, assets: { "dry:a": a, "dry:b": b }};
  expect(failedDryers(plan,oldMeter).size).toBe(0);
  expect([...failedDryers({...plan,serviceZones:[fan("a",1)]},oldMeter)]).toEqual(["a"]);
});

it("refuse les identités ambiguës et conserve un coût d’acquisition nul", () => {
  const key = "storage:SIM-STORAGE-CLIMATE-01";
  expect(postHarvestAsset({...legacy,assets:{[key]:a,"dry:a":a}},key)).toBeUndefined();
  expect(postHarvestAsset({...legacy,assets:{[key]:{...a,assetId:"-".repeat(36)}}},key)).toBeUndefined();
  expect(postHarvestAsset({...legacy,assets:{[key]:{...a,paidCents:-1}}},key)).toBeUndefined();
  expect(postHarvestAsset({...legacy,assets:{[key]:{...a,paidCents:0}}},key)?.paidCents).toBe(0);
});
