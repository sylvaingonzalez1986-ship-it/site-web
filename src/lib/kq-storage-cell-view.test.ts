import { describe, expect, it } from "vitest";
import type { KqStorageSnapshot } from "./kanab-quest-api";
import { createKqOperationsLesson, getKqOperationsStorage } from "./kanab-quest-operations-lesson";
import { getKqStorageCellStatus, getKqStorageCellView, getKqStorageLotLocations } from "./kq-storage-cell-view";
import { createKqWarehouseStarter } from "./kanab-quest-warehouse";
import { planKqStorageAllocation, type KqStorageAllocation } from "./kanab-quest-storage";

const shelf = {...createKqWarehouseStarter().serviceZones![1], id:"a", width:2, x:0, y:0};
const drums = {...shelf,id:"b",deviceCode:"CURTEC-60L", x:3,width:1};
const baseSnapshot = getKqOperationsStorage(createKqOperationsLesson("warehouse"));
const snapshot: KqStorageSnapshot = {
  ...baseSnapshot,
  installedContainers: {"GLASS-1L":25,"CURTEC-60L":4},
  lots:[
    { ...baseSnapshot.lots[0], flowerId:"b", projection:{...baseSnapshot.lots[0].projection,harvestedAt:"2026-12-09",capacity:{...baseSnapshot.lots[0].projection.capacity!,allocations:[{containerCode:"CURTEC-60L",storedUnits:12000,quantity:1}]} } },
    { ...baseSnapshot.lots[0], flowerId:"a", projection:{...baseSnapshot.lots[0].projection,harvestedAt:"2026-12-08",capacity:{...baseSnapshot.lots[0].projection.capacity!,allocations:[{containerCode:"GLASS-1L",storedUnits:12250,quantity:25}]} } },
  ],
};

describe("Adresse de rangement par case", () => {
  it("répartit uniquement les quantités réellement attribuées, sans compter le même lot deux fois", () => {
    const v=getKqStorageCellView([drums,shelf],snapshot);
    expect(v.cells.map(cell=>[cell.id,cell.slots,cell.lots.map(a=>[a.lot.flowerId,a.units])])).toEqual([
      ["a:0:0",24,[["a",12000]]],["a:1:0",1,[["a",250]]],["b:0:0",4,[["b",12000]]],
    ]);
    expect(v.unmappedUnits).toBe(0);
  });
  it("conserve l'adresse relative si le meuble bouge et n'invente aucune case pour un modèle absent", () => {
    const v=getKqStorageCellView([{...shelf,x:5}],snapshot);
    expect(v.cells[1]).toMatchObject({id:"a:1:0",x:6});
    expect(v.cells[1].lots[0].units).toBe(250);
    expect(v.unmappedUnits).toBe(12000);
  });
  it("ne transforme pas des allocations manquantes en case vide vérifiée", () => {
    const partial = structuredClone(snapshot);
    Reflect.deleteProperty(partial.lots[0].projection.capacity!, "allocations");
    const view = getKqStorageCellView([drums,shelf], partial);
    expect(view.unknownLots).toBe(true);
    expect(getKqStorageCellStatus(view.cells.find(cell => cell.code === "CURTEC-60L")!, true, view.unknownLots)).toBe("unknown");
    expect(view.cells.find(cell => cell.code === "GLASS-1L")?.lots[0]?.lot.flowerId).toBe("a");
  });
  it("ne confond pas absence d'inventaire et salle vide", () => {
    expect(getKqStorageCellView([shelf],{...snapshot,installedContainers:undefined}).hasInventory).toBe(false);
    expect(getKqStorageCellView([shelf],{...snapshot,lots:[]}).cells[0].lots).toEqual([]);
  });
});

it("différencie vide et inconnu, affinage, affiné et états mixtes", () => {
  const view = getKqStorageCellView([shelf, drums], snapshot);
  const base = view.cells[0];
  const setStage = (stage: "curing" | "ready") => ({...base.lots[0], lot:{...base.lots[0].lot,projection:{...base.lots[0].lot.projection,stage}}});
  expect(getKqStorageCellStatus({...base,lots:[]},true,false)).toBe("empty");
  expect(getKqStorageCellStatus({...base,lots:[]},true,true)).toBe("unknown");
  expect(getKqStorageCellStatus(base,false,false)).toBe("unknown");
  expect(getKqStorageCellStatus({...base,lots:[setStage("curing")]},true,false)).toBe("curing");
  expect(getKqStorageCellStatus({...base,lots:[setStage("ready")]},true,false)).toBe("ready");
  expect(getKqStorageCellStatus({...base,lots:[setStage("curing"),setStage("ready")]},true,false)).toBe("mixed");
});

it("range dix lots distincts dans dix bocaux d’un rayonnage de 48", () => {
  const installedContainers = { "GLASS-1L": 48 };
  const reservations: KqStorageAllocation[] = [];
  const lots = Array.from({ length: 10 }, (_, index) => {
    const totalUnits = 100 + index * 10;
    const capacity = planKqStorageAllocation({
      totalUnits, ownedContainers: installedContainers, reservedAllocations: reservations, nowMs: Date.UTC(2026, 11, 10),
    });
    expect(capacity.allocations).toEqual([{ containerCode: "GLASS-1L", quantity: 1, storedUnits: totalUnits }]);
    reservations.push(...capacity.allocations);
    return { ...snapshot.lots[0], flowerId: `lot-${index}`, projection: { ...snapshot.lots[0].projection,
      capacity: { ...capacity, protectedUnits: totalUnits, overflowUnits: 0, reservedCapacityUnits: 500, overflowDue: false },
    } };
  });
  const result = getKqStorageCellView([{ ...shelf, deviceCode: "BROR-JARS-48", width: 1 }], { ...snapshot, installedContainers, lots });
  expect(result.cells[0]).toMatchObject({ slots: 48, occupied: 10 });
  expect(result.cells[0].lots.map(({ lot }) => lot.flowerId)).toEqual(lots.map(lot => lot.flowerId));
  expect(result.unmappedUnits).toBe(0);
});

it("retrouve toutes les cases du même lot et n’invente pas d’adresse", () => {
  const view = getKqStorageCellView([shelf, drums], snapshot);
  const a = getKqStorageLotLocations(view.cells, "a");
  expect(a).toHaveLength(2);
  expect(a.map(({ x, y }) => [x, y])).toEqual([[0, 0], [1, 0]]);
  expect(a.reduce((sum, cell) => sum + cell.units, 0)).toBe(12250);
  expect(getKqStorageLotLocations(view.cells, "b")).toEqual([{ id: "b:0:0", x: 3, y: 0, units: 12000 }]);
  expect(getKqStorageLotLocations(view.cells, "inconnu")).toEqual([]);
  expect(getKqStorageLotLocations(getKqStorageCellView([shelf], null).cells, "a")).toEqual([]);
});
