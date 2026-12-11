import { describe, expect, it } from "vitest";
import { getKqWarehouseServiceZoneQuote } from "./kanab-quest-warehouse";
import { planKqStorageAllocation, type KqStorageAllocation } from "./kanab-quest-storage";

describe("choix d’un poste de stockage, à surface égale", () => {
  const post = (deviceCode: string) => getKqWarehouseServiceZoneQuote({
    id: deviceCode, kind: "storage", name: "Essai", deviceCode, x: 1, y: 1, width: 1, height: 1,
  });
  const jars = post("LP-SUPER-1L");
  const shelf = post("BROR-JARS-48");
  const drums = post("CURTEC-60L");

  it("offre trois budgets ; le vrac gagne au kg mais coûte davantage à installer", () => {
    expect([jars.equipmentCostCents, shelf.equipmentCostCents, drums.equipmentCostCents]).toEqual([11480,27960,59960]);
    expect(jars.totalCostCents).toBeLessThan(shelf.totalCostCents);
    expect(shelf.totalCostCents).toBeLessThan(drums.totalCostCents);
    expect(drums.equipmentCostCents / drums.capacityGrams).toBeLessThan(shelf.equipmentCostCents / shelf.capacityGrams);
  });

  it("ne confond pas la capacité en kg et le nombre de lots indépendants", () => {
    const canStore = (ownedContainers: Record<string,number>, weights: number[]) => {
      const reservedAllocations: KqStorageAllocation[] = [];
      return weights.reduce((stored,grams)=>{
        const plan = planKqStorageAllocation({totalUnits:grams*10, ownedContainers, reservedAllocations, nowMs:0, preferredMethodCode:"STORAGE-GLASS"});
        if (plan.allocations.reduce((sum,a)=>sum+a.storedUnits,0)!==grams*10) return stored;
        reservedAllocations.push(...plan.allocations);
        return stored+1;
      },0);
    };
    expect(canStore({"GLASS-1L":48},Array(8).fill(50))).toBe(8);
    expect(canStore({"CURTEC-60L":4},Array(8).fill(50))).toBe(4);
    expect(canStore({"GLASS-1L":48},[3000])).toBe(0);
    expect(canStore({"CURTEC-60L":4},[3000])).toBe(1);
  });
});
