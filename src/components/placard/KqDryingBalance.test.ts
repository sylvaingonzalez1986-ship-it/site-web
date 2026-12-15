import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { createKqOperationsLesson, getKqOperationsStorage } from "@/lib/kanab-quest-operations-lesson";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { KqDryingBalance } from "./KqDryingBalance";
import { KqWarehouseHarvests } from "./KqWarehouseHarvests";
import { KqPlayerWorkAvailabilityContext } from "./KqPlayerActionTime";
import { KqStoragePlacement } from "./KqStoragePlacement";

function setup() {
  const snapshot: KqStorageSnapshot = getKqOperationsStorage(createKqOperationsLesson("warehouse"));
  snapshot.installedContainers = {"GLASS-1L":24,"CURTEC-60L":4};
  snapshot.capacity.freeUnits = 132000;
  return snapshot;
}
function render(snapshot: KqStorageSnapshot, units: number) {
  return renderToStaticMarkup(createElement(KqDryingBalance, { storage:snapshot, freeUnits:snapshot.capacity.freeUnits,
    now:Date.parse(snapshot.serverNow), lot:{flowerId:"f", readyAt:snapshot.serverNow, varietyName:"Lot", units},
    onTransfer:vi.fn(), onOpenStorage:vi.fn(), controlClass:"test" }));
}

describe("Small lot previews", () => {
  it("announces the scheduled deadline while a lot is drying without offering a transfer", () => {
    const readyAt = "2026-12-14T16:30:00Z";
    const html = renderToStaticMarkup(createElement(KqDryingBalance, {
      lot: { flowerId: "f", readyAt, varietyName: "Lot", units: 1224 },
      now: Date.parse(readyAt) - 60_000, freeUnits: 2000, onTransfer: vi.fn(), controlClass: "test",
    }));
    expect(html).toContain(`<time dateTime="${readyAt}">`);
    expect(html).toContain("17:30");
    expect(html).not.toContain("data-drying-transfer=");
  });
  it("shows a verified source zone on the actual dryer and staff cards", async () => {
    const snapshot=setup();
    const origin={source:"campaign" as const,zoneId:"ouest",zoneName:"Ouest au semis",areaM2:2};
    const lot={flowerId:"f",readyAt:snapshot.serverNow,varietyName:"Lot",units:1000,origin};
    const html=renderToStaticMarkup(createElement(KqDryingBalance,{lot,now:Date.parse(snapshot.serverNow),onTransfer:vi.fn(),controlClass:"test"}));
    expect(html).toContain("Zone d’origine : Ouest au semis · 2 m²");
    const {KqStaffPostHarvest}=await import("./KqStaffPostHarvest");
    const staff=renderToStaticMarkup(createElement(KqStaffPostHarvest,{lots:[
      {id:"production-lot-1",grams:90,stage:"drying",route:"flower",readyAt:snapshot.serverNow,origin:{...origin,source:"staff"}},
      {id:"production-lot-2",grams:90,stage:"ready",route:"flower",readyAt:snapshot.serverNow},
    ],now:Date.parse(snapshot.serverNow)}));
    expect(staff.match(/Zone d’origine/g)).toHaveLength(1);
    expect(staff).toContain("Ouest au semis · 2 m²");
    expect(staff).not.toContain("terpènes");
  });
  it("announces both jars and zero surplus before a transfer", () => {
    const snapshot=setup(); snapshot.lots=[];
    const html = render(snapshot,1000);
    expect(html).toContain("2 bocaux de 1 L");
    expect(html).toContain("Surplus : 0 g");
    expect(html.indexOf("Surplus")).toBeLessThan(html.indexOf("Transférer au Stockage"));
  });
  it("explains the residual and never offers a partial transfer", () => {
    const snapshot=setup(); snapshot.lots=[];
    snapshot.installedContainers={"GLASS-1L":24}; snapshot.capacity.freeUnits=12000;
    const html=render(snapshot,30000).replace(/[\u202f\u00a0]/g," ");
    expect(html).toContain("Surplus : 1 800 g");
    expect(html).toContain("Faire de la place");
    expect(html).not.toContain("Transférer au Stockage");
  });
  it("renders all 25 homonymous lots in the warehouse", () => {
    const storage=setup();
    const template=storage.lots[0];
    storage.lots=Array.from({length:25},(_,i)=>{
      const lot=structuredClone(template);
      lot.flowerId=String(i).padStart(8,"0");
      lot.harvestGrams=50;
      Object.assign(lot.projection.capacity!,{totalUnits:500,protectedUnits:500,overflowUnits:0,reservedCapacityUnits:i===24?30000:500,
        allocations:[{containerCode:i===24?"CURTEC-60L":"GLASS-1L",quantity:1,storedUnits:500}]});
      return lot;
    });
    const html=renderToStaticMarkup(createElement(KqWarehouseHarvests,{storage,onOpenWorkshop:vi.fn(),onSellOverflow:vi.fn(),onPlace:vi.fn()}));
    expect([...html.matchAll(/data-conservation-lot="([^"]+)"/g)].map(match=>match[1]).sort()).toEqual(storage.lots.map(lot=>lot.flowerId).sort());
  });
  it.each([[0,30],[400,24],[8100,3]])("shows the effective placement time at %i processing XP", (processing, minutes) => {
    const snapshot=setup();
    const html=renderToStaticMarkup(createElement(KqPlayerWorkAvailabilityContext.Provider,{value:{
      status:"ready",serverNow:snapshot.serverNow,workday:{day:1,dailyHours:12,usedHours:11.9,remainingHours:0.1,nextDayAt:snapshot.serverNow},
      skills:{processing,sales:900,communication:100,administration:0,culture:0},
    }},createElement(KqStoragePlacement,{snapshot,flowerId:snapshot.lots[0].flowerId,onPlace:vi.fn()})));
    expect(html).toContain(`0 € · ${minutes} min de ta journée`);
    expect(html).not.toContain("Aucun débit");
    expect(html.includes("Temps de travail insuffisant")).toBe(minutes > 6);
  });
  it("offers a manual alternative to an existing drum without changing its reservation", () => {
    const snapshot=setup(); snapshot.lots=snapshot.lots.slice(0,1);
    const lot=snapshot.lots[0];
    Object.assign(lot.projection.capacity!,{totalUnits:1000,allocations:[{containerCode:"CURTEC-60L",quantity:1,storedUnits:1000}]});
    const before=structuredClone(snapshot);
    const html=renderToStaticMarkup(createElement(KqStoragePlacement,{snapshot,flowerId:lot.flowerId,onPlace:vi.fn()}));
    expect(html).toContain("Deux bocaux de 1 L suffisent");
    expect(html).toContain("Ranger ce lot");
    expect(snapshot).toEqual(before);
  });
});
