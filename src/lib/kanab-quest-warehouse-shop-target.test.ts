import { describe, expect, it } from "vitest";
import { getKqWarehouseDepartment, getKqWarehouseShopTarget } from "./kanab-quest-warehouse-shop-target";
import { getKqEquipmentProgressionStatus, getKqNextEquipmentGoal, KQ_EQUIPMENT_CATALOG } from "./kanab-quest-equipment";

describe("warehouse catalog destinations", () => {
  it("targets current devices and modules without choosing them for the plan", () => {
    expect(getKqWarehouseShopTarget("SIM-DRYING-02")).toMatchObject({ kind: "catalog", department: "drying", code: "SIM-DRYING-02" });
    expect(getKqWarehouseShopTarget("SIM-SECURITY-02")).toMatchObject({ kind: "catalog", department: "security", code: "SIM-SECURITY-02" });
    expect(getKqWarehouseShopTarget("SIM-CONTROL-UNIT-02")).toMatchObject({ kind: "catalog", department: "control", code: "SIM-CONTROL-UNIT-02" });
    expect(getKqWarehouseShopTarget("SIM-STORAGE-CLIMATE-02")).toMatchObject({ kind: "storage-climate", code: "SIM-STORAGE-CLIMATE-02" });
  });
  it("keeps machines and computers on their existing purchase screen", () => {
    expect(getKqWarehouseShopTarget("PRESS-0600")).toEqual({ kind: "workshop", code: "PRESS-0600" });
    expect(getKqWarehouseShopTarget("COMPUTER")).toBeNull();
  });
  it("does not replace an old, retired, or unknown model with a new purchase", () => {
    for (const code of ["SECURITY-CAMERA", "LED-300", "MH-FCE3000", "SIM-CLIMATE-01", "SIM-CONTROL-03", "unknown-device"]) expect(getKqWarehouseShopTarget(code)).toMatchObject({ kind: "unavailable", code });
    expect(getKqWarehouseShopTarget()).toBeNull();
  });
  it("follows the room from which the catalog was opened", () => {
    expect(["culture", "drying", "storage", "processing"].map(room => getKqWarehouseDepartment(room as "culture" | "drying" | "storage" | "processing"))).toEqual(["substrate", "drying", "storage", "workshop"]);
  });
});

describe("workshop investment advice", () => {
  it("recommends a real transformation machine at its existing price", () => {
    const input = { ownedCodes: ["TENT-080-STARTER", "LED-150-STARTER", "AIR-STARTER"], cashCents: 8000 };
    expect(getKqNextEquipmentGoal(input)?.equipment.code).toBe("SECURITY-CAMERA");
    const goal = getKqNextEquipmentGoal({ ...input, category: "processing" });
    expect(goal?.equipment.code).toBe("PRESS-0600");
    expect(goal?.equipment.priceCents).toBe(450_000);
    expect(goal?.remainingCents).toBe(442_000);
  });
  it("does not demand obsolete culture models when the workshop is complete", () => {
    const ownedCodes = KQ_EQUIPMENT_CATALOG.filter(item => item.category === "processing").map(item => item.code);
    expect(getKqNextEquipmentGoal({ ownedCodes, cashCents: 0, category: "processing" })).toBeNull();
    expect(getKqEquipmentProgressionStatus(ownedCodes, "processing").catalogComplete).toBe(true);
    expect(getKqEquipmentProgressionStatus(ownedCodes).catalogComplete).toBe(false);
  });
});

describe("catalogue d’aménagement d’une zone", () => {
  it("sépare les équipements du bac des achats communs", async () => {
    const { getKqWarehouseZoneShopDepartments, isKqWarehouseZoneShopProduct } = await import("./kanab-quest-warehouse-shop-target");
    const { KQ_WAREHOUSE_CATALOG } = await import("./kanab-quest-warehouse-catalog");
    const { KQ_WAREHOUSE_OPTIONS } = await import("./kanab-quest-warehouse-options");
    expect(getKqWarehouseZoneShopDepartments("culture")).toEqual(["substrate", "lighting", "climate", "control"]);
    const eligible = [...KQ_WAREHOUSE_CATALOG, ...KQ_WAREHOUSE_OPTIONS].filter(item => isKqWarehouseZoneShopProduct(item, "culture"));
    expect(eligible.map(item => item.code)).toContain("SIM-SUBSTRATE-01");
    expect(eligible.some(item => "kind" in item && item.kind === "lighting")).toBe(true);
    expect(eligible.some(item => "family" in item && item.family === "control")).toBe(true);
    expect(eligible.some(item => /^(SIM-(AIR|WATER|NUTRI|HYGIENE|LOGISTICS|SECURITY)|SIM-CLIMATE-0)/.test(item.code))).toBe(false);
    expect([...KQ_WAREHOUSE_CATALOG, ...KQ_WAREHOUSE_OPTIONS].filter(item => isKqWarehouseZoneShopProduct(item, "storage"))
      .every(item => "kind" in item && item.kind === "storage" && !!item.zoneLayout)).toBe(true);
  });
});
