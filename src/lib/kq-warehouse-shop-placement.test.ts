import { describe, expect, it } from "vitest";
import { getKqRoomEquipmentOffer, projectKqRoomEquipment, validateKqRoomEquipment } from "./kq-warehouse-room-equipment";
import { kqWarehouseShopPlacement } from "./kq-warehouse-shop-placement";
import { getKqWarehouseShopTarget } from "./kanab-quest-warehouse-shop-target";
import { KQ_WAREHOUSE_CATALOG } from "./kanab-quest-warehouse-catalog";
import { KQ_WAREHOUSE_OPTIONS } from "./kanab-quest-warehouse-options";
import type { KqWarehouseZone } from "./kanab-quest-warehouse";

const climate = "SIM-CLIMATE-UNIT-01";
const control = "SIM-CONTROL-UNIT-01";
const dims = { columns: 12, rows: 8 };
const zone = (id: string, x: number, y: number, width = 1): KqWarehouseZone =>
  ({ id, name: id, x, y, width, height: 1, active: true, lightingCode: "UNLIT", airCode: "SIM-AIR-01" });
const fixture = { id: "climat", code: climate, x: 2, y: 2 };
const zones = [zone("proche", 3, 2, 4), zone("loin", 9, 2), zone("autre", 2, 4)];

describe("rayons de l’Entrepôt", () => {
  it.each([
    ["SIM-SUBSTRATE-01", "bed"], ["MH-TS1000", "existing-culture"], ["SJ-DF16E350", "ventilation"],
    ["SIM-WATER-01", "reserve-or-network"], ["CARE-IRON", "reserve-or-network"],
    ["SIM-HYGIENE-03", "entrance"], ["SIM-LOGISTICS-02", "handling"], ["SIM-SECURITY-02", "security"],
    ["SIM-DRYING-02", "drying"], ["LP-SUPER-1L", "storage"], ["SIM-STORAGE-CLIMATE-02", "storage-climate"],
    ["PARTITION", "partition"], ["SIM-CLIMATE-01", "legacy-reserve"], ["unknown", "unavailable"],
  ])("%s → %s", (code, route) => expect(kqWarehouseShopPlacement(code)).toBe(route));
  it.each(["SIM-WATER-02", "SIM-WATER-03"])("ne propose plus %s, même depuis un ancien lien", code => {
    expect(kqWarehouseShopPlacement(code)).toBe("unavailable");
    expect(getKqWarehouseShopTarget(code)).toMatchObject({ kind: "unavailable", code });
  });
  it("réserve la création de culture au bac et classe les six appareils de pièce", () => {
    const codes = [...KQ_WAREHOUSE_CATALOG, ...KQ_WAREHOUSE_OPTIONS].map(p => p.code);
    expect(codes.filter(code => kqWarehouseShopPlacement(code) === "bed")).toEqual(["SIM-SUBSTRATE-01"]);
    expect(codes.filter(code => kqWarehouseShopPlacement(code) === "room-equipment")).toHaveLength(6);
  });
});

describe("couverture des appareils de l’Entrepôt", () => {
  it("pose sur une case libre même sans culture, sans créer de zone", () => {
    const floor = { zones: [] };
    expect(validateKqRoomEquipment(floor, dims, [fixture])).toBeNull();
    expect(projectKqRoomEquipment(floor, dims, [fixture]).zones).toEqual({});
    expect(floor.zones).toEqual([]);
  });
  it("refuse culture, case occupée, paroi et bord hors plan", () => {
    expect(validateKqRoomEquipment({ zones }, dims, [{...fixture, x: 3}])).not.toBeNull();
    expect(validateKqRoomEquipment({ zones }, dims, [{...fixture, x: -1}])).not.toBeNull();
    expect(validateKqRoomEquipment({ zones }, dims, [fixture, { ...fixture, code: control, id: "pilotage" }])).not.toBeNull();
    expect(validateKqRoomEquipment({ zones }, dims, [fixture], [fixture])).not.toBeNull();
    expect(validateKqRoomEquipment({ zones, partitions: [{ id: "paroi", x: 2, y: 1, axis: "y", length: 3 }] }, dims, [fixture])).not.toBeNull();
  });
  it("couvre plusieurs zones en partie et ne modifie pas une zone hors rayon", () => {
    const p = projectKqRoomEquipment({ zones }, dims, [fixture]);
    expect(p.zones.proche.climateM2).toBe(3);
    expect(p.zones.proche.yieldBonusPercent).toBe(0.75);
    expect(p.zones.autre.climateM2).toBe(1);
    expect(p.zones.loin.yieldBonusPercent).toBe(0);
    expect(p.zones.loin.cycleCostCents).toBe(0);
    expect(p.zones.proche.cycleCostCents).toBe(3 * getKqRoomEquipmentOffer(climate)!.consumablesCentsPerM2);
  });
  it("recalcule après mouvement et ne traverse pas les parois", () => {
    const wall = { id: "paroi", x: 3, y: 0, axis: "y" as const, length: 8 };
    expect(projectKqRoomEquipment({ zones: [zone("derriere", 4, 2)], partitions: [wall] }, dims, [fixture]).zones.derriere.climateM2).toBe(0);
    expect(projectKqRoomEquipment({ zones }, dims, [{ ...fixture, x: 8 }]).zones.loin.climateM2).toBe(1);
  });
  it("ne cumule ni deux appareils de la même famille ni un ancien module de cette famille", () => {
    const floor = { zones: [zone("bac", 3, 2), { ...zone("ancien", 3, 3), optionCodes: ["SIM-CLIMATE-01"] }] };
    const installed = [fixture, { ...fixture, id: "climat2", x: 3, y: 1 }, { id: "suivi", code: control, x: 2, y: 3 }];
    const p = projectKqRoomEquipment(floor, dims, installed);
    expect(projectKqRoomEquipment(floor, dims, [...installed].reverse())).toEqual(p);
    expect(p.zones.bac).toMatchObject({ climateM2: 1, controlM2: 1 });
    expect(p.zones.ancien).toMatchObject({ climateM2: 0, controlM2: 1 });
  });
});

import { createKqWarehouseEmpty, createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";

it("achète une unité sans culture, puis déplace, range et reprend sans repayer", () => {
  const before = createKqWarehouseEmpty();
  const bought = getKqWarehouseQuote({ ...before, roomEquipment: [fixture] }, before);
  expect(bought.nextState.zones).toEqual([]);
  expect(bought.totalCostCents).toBe(getKqRoomEquipmentOffer(climate)!.unitPriceCents);
  const moved = getKqWarehouseQuote({ ...bought.nextState, roomEquipment: [{ ...fixture, x: 4 }] }, bought.nextState);
  expect(moved.totalCostCents).toBe(0);
  const stored = getKqWarehouseQuote({ ...moved.nextState, roomEquipment: [] }, moved.nextState);
  expect(stored.nextState.optionInventory).toContainEqual({ code: climate, quantity: 1 });
  expect(getKqWarehouseQuote({ ...stored.nextState, roomEquipment: [fixture] }, stored.nextState).totalCostCents).toBe(0);
});
it("n’attribue le bonus qu’au cycle qui démarre dans la zone couverte", () => {
  const before = createKqWarehouseStarter();
  const witness = getKqWarehouseRunSnapshot(before, 1, "starter");
  const near = getKqWarehouseQuote({ ...before, roomEquipment: [{ ...fixture, x: 1, y: 0 }] }, before).nextState;
  const planted = getKqWarehouseRunSnapshot(near, 2, "starter");
  const far = getKqWarehouseQuote({ ...near, roomEquipment: [{ ...fixture, x: 7, y: 7 }] }, near).nextState;
  const next = getKqWarehouseRunSnapshot(far, 3, "starter");
  expect(planted.estimatedHarvestGrams).toBeGreaterThan(witness.estimatedHarvestGrams);
  expect(planted.operatingCostCents - witness.operatingCostCents).toBe(getKqRoomEquipmentOffer(climate)!.consumablesCentsPerM2);
  expect(next.estimatedHarvestGrams).toBe(witness.estimatedHarvestGrams);
  expect(planted.sourceState?.roomEquipment?.[0].x).toBe(1);
});

import { bindKqRoomEquipmentAssets, isolateKqRoomEquipmentAssets, initializeKqWarehouseCondition, reconcileKqWarehouseCondition } from "./kanab-quest-warehouse-condition";

it("conserve deux anciens appareils, l’usure, l’ancien module au m² et le cycle actif", () => {
  const bacs = [
    { ...zone("a", 0, 0, 4), height:2, lightingCode:"MH-TS1000", airCode:"SJ-DF16E350", optionCodes:[climate] },
    { ...zone("b", 0, 3, 4), height:2, lightingCode:"MH-TS1000", airCode:"SJ-DF16E350", optionCodes:[climate] },
    { ...zone("archive", 7, 7, 2), optionCodes:["SIM-CLIMATE-01"], active:false },
  ];
  const planned = getKqWarehouseQuote({ ...createKqWarehouseEmpty(), zones:bacs, preparedAreaM2:0,
    optionInventory:[{code:"SIM-CLIMATE-01", quantity:2}], airPlacements:undefined },
    { ...createKqWarehouseEmpty(), optionInventory:[{code:"SIM-CLIMATE-01", quantity:2}] }).nextState;
  let seq=0;
  const id = () => `actif-${++seq}`;
  const condition = initializeKqWarehouseCondition(planned, false, id);
  const old = condition.assets.filter(a => a.code === climate);
  expect(old).toHaveLength(2);
  Object.assign(old[0],{wearPercent:21,purchaseUnitCents:28999,sourceAssetKey:"achat:a"});
  Object.assign(old[1],{wearPercent:68,purchaseUnitCents:25000,sourceAssetKey:"achat:b"});
  const archived = getKqWarehouseRunSnapshot(planned,1,"a",2,2,2,condition);
  const frozen = JSON.stringify(archived);
  const replay = getKqWarehouseQuote(JSON.parse(JSON.stringify(planned)), planned);
  expect(replay.totalCostCents).toBe(0);
  expect(replay.nextState.optionInventory).toContainEqual({code:climate,quantity:2});
  const item = { ...fixture,x:2,y:2,assetId:old[1].id };
  const proposal = getKqWarehouseQuote({ ...planned, zones:planned.zones.map(bac => bac.id === "archive" ? bac : { ...bac, optionCodes:[] }), roomEquipment:[item] }, planned);
  const kept = reconcileKqWarehouseCondition(planned,proposal.nextState,condition,{requestKey:"pose",fundedFraction:0},id);
  const coverage = projectKqRoomEquipment(proposal.nextState, {columns:10,rows:10},[item]);
  expect(coverage.zones.a.climateM2).toBe(8);
  expect(coverage.zones.b.climateM2).toBe(8);
  expect(proposal.totalCostCents).toBe(0);
  expect(bindKqRoomEquipmentAssets(proposal.nextState.roomEquipment!,kept)).toEqual([item]);
  expect(kept.assets.filter(a => a.code === climate)).toEqual(old.map(a => ({...a,zoneId:null})));
  expect(proposal.nextState.zones.find(z=>z.id==="archive")?.optionCodes).toEqual(["SIM-CLIMATE-01"]);
  expect(proposal.nextState.optionInventory).toContainEqual({code:"SIM-CLIMATE-01",quantity:2});
  expect(proposal.nextState.optionInventory).toContainEqual({code:climate,quantity:2});
  expect(JSON.stringify(archived)).toBe(frozen);
  const moved = getKqWarehouseQuote({...proposal.nextState,roomEquipment:[{...item,x:3}]},proposal.nextState);
  expect(moved.totalCostCents).toBe(0);
  expect(bindKqRoomEquipmentAssets(moved.nextState.roomEquipment!,kept)[0].assetId).toBe(old[1].id);
  expect(() => bindKqRoomEquipmentAssets([item,{...item,id:"faux-doublon"}],kept)).toThrow(/disponible/);
});

it("individualise les appareils d’une même facture sans nouvelle dépense ni écraser l’usure", () => {
  const a = { ...fixture, id: "a" }, b = { ...fixture, id: "b", x: 4 };
  const original = { version: 1 as const, assets: [
    { id: "lot", kind: "option" as const, code: climate, quantity: 5, purchaseUnitCents: 28999,
      wearPercent: 37, zoneId: null, sourceAssetKey: "achat:lot" },
  ] };
  let n = 0;
  const id = () => "exemplaire:" + ++n;
  const first = isolateKqRoomEquipmentAssets([b, a], original, id);
  expect(first.placements.map(item => item.assetId)).toEqual(["exemplaire:1", "lot"]);
  expect(first.condition.assets.map(item => [item.id, item.quantity, item.wearPercent, item.purchaseUnitCents])).toEqual([
    ["lot", 1, 37, 28999], ["exemplaire:1", 1, 37, 28999], ["exemplaire:2", 3, 37, 28999],
  ]);
  expect(original.assets[0].quantity).toBe(5);
  const moved = isolateKqRoomEquipmentAssets(first.placements.map(item => ({ ...item, x: item.x + 1 })),
    first.condition, () => { throw Error("un déplacement ne crée aucun exemplaire"); });
  expect(moved.placements.map(item => item.assetId)).toEqual(["exemplaire:1", "lot"]);
  const returned = isolateKqRoomEquipmentAssets(moved.placements.filter(item => item.id === "a"), moved.condition, id);
  expect(returned.condition).toEqual(moved.condition);
  const redeployed = isolateKqRoomEquipmentAssets([...returned.placements, b], returned.condition, id);
  expect(redeployed.placements[1].assetId).toBe("exemplaire:1");
});
