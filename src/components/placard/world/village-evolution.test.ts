import {describe,expect,it} from "vitest";
import { Box3 } from "three";
import {createVillageBuilding} from "./village-buildings";
import { createVillageAnimation, type VillageActivityState } from "./village-animation";
import { VILLAGE_PLACES, villagePlacePosition } from "./village-layout";
import {disposeVillageObject} from "./village-terrain";

describe("evolving village decoration",()=>{
  it("shows market stock, the extra stall and the loading bay only for their own activity", () => {
    const market = createVillageBuilding("market"), warehouse = createVillageBuilding("warehouse");
    const controller = createVillageAnimation([
      { place: { id: "market", scale: 1 }, object: market, position: [0, 0, 0] },
      { place: { id: "warehouse", scale: 1 }, object: warehouse, position: [5, 0, 5] },
    ]);
    const idle = { culture: false, market: false, jury: false };
    const visible = () => [
      market.getObjectByName("stall-stock")?.visible,
      market.getObjectByName("stall-busy")?.visible,
      warehouse.getObjectByName("loading-bay")?.visible,
    ];
    try {
      controller.update(0, { ...idle, plenty: true, storehouse: true }, false);
      expect(visible()).toEqual([false, false, true]);
      controller.update(1, { ...idle, market: true }, false);
      expect(visible()).toEqual([true, false, false]);
      controller.update(2, { ...idle, market: true, plenty: true, storehouse: true }, true);
      expect(visible()).toEqual([true, true, true]);
      controller.update(3, idle, true);
      expect(visible()).toEqual([false, false, false]);
    } finally {
      controller.dispose();
      disposeVillageObject(market);
      disposeVillageObject(warehouse);
    }
  });

  it("shortens the rope as the load rises for either active trade or storage, and holds it still otherwise", () => {
    const warehouse = createVillageBuilding("warehouse");
    const controller = createVillageAnimation([{ place: { id: "warehouse", scale: 1 }, object: warehouse, position: [0, 0, 0] }]);
    const rope = warehouse.getObjectByName("hoist-rope")!;
    const load = warehouse.getObjectByName("hoist-load")!;
    const idle = { culture: false, market: false, jury: false };
    function sample(activity: VillageActivityState, reduced: boolean) {
      return Array.from({ length: 41 }, (_, i) => {
        controller.update(i * .25, activity, reduced);
        return { y: load.position.y, length: rope.scale.y };
      });
    }
    function expectStill(poses: ReturnType<typeof sample>) {
      expect(poses.every(pose => pose.y === poses[0].y && pose.length === poses[0].length)).toBe(true);
    }
    try {
      for (const active of [{ ...idle, market: true }, { ...idle, storehouse: true }]) {
        const poses = sample(active, false).sort((a, b) => a.y - b.y);
        const low = poses[0], high = poses[poses.length - 1];
        expect(high.y).toBeGreaterThan(low.y);
        expect(high.length).toBeGreaterThan(0);
        expect(high.length).toBeLessThan(low.length);
        expectStill(sample(active, true));
      }
      expectStill(sample(idle, false));
    } finally {
      controller.dispose();
      disposeVillageObject(warehouse);
    }
  });

  it("turns the vault wheel only for a bank reaction with motion enabled", () => {
    const bank = createVillageBuilding("bank");
    const controller = createVillageAnimation([{ place: { id: "bank", scale: 1 }, object: bank, position: [0, 0, 0] }]);
    const wheel = bank.getObjectByName("vault-wheel")!;
    const idle = { culture: false, market: false, jury: false };
    try {
      controller.update(0, idle, false);
      const rest = wheel.rotation.z;
      controller.react("market", 1);
      controller.update(1.2, idle, false);
      expect(wheel.rotation.z).toBe(rest);
      controller.react("bank", 2);
      controller.update(2.2, idle, false);
      expect(wheel.rotation.z).not.toBeCloseTo(rest, 5);
      controller.update(4, idle, false);
      expect(wheel.rotation.z).toBeCloseTo(rest, 5);
      controller.react("bank", 5);
      controller.update(5.2, idle, true);
      expect(wheel.rotation.z).toBe(rest);
    } finally {
      controller.dispose();
      disposeVillageObject(bank);
    }
  });

  it("supports the lantern from the ground without implying any shop contacts", () => {
    const place = VILLAGE_PLACES.find(item => item.id === "market")!;
    const position = villagePlacePosition(place);
    const market = createVillageBuilding("market");
    market.position.set(...position);
    market.scale.setScalar(place.scale);
    market.updateMatrixWorld(true);
    const controller = createVillageAnimation([{ place, object: market, position }]);
    const idle = { culture: false, market: false, jury: false };
    const post = market.getObjectByName("activity-market-post")!;
    const lamp = market.getObjectByName("activity-clientele")!;
    const board = market.getObjectByName("activity-network")!;
    try {
      controller.update(1, { ...idle, clientele: true }, true);
      expect(lamp.visible).toBe(true);
      expect(board.visible).toBe(false);
      expect(post).toBeDefined();
      expect(post.visible).toBe(true);
      const support = new Box3().setFromObject(post);
      expect(support.min.y).toBeLessThanOrEqual(0);
      expect(support.intersectsBox(new Box3().setFromObject(lamp))).toBe(true);

      controller.update(2, { ...idle, network: true }, false);
      expect(lamp.visible).toBe(false);
      expect(board.visible).toBe(true);
      expect(post.visible).toBe(true);
      expect(support.intersectsBox(new Box3().setFromObject(board))).toBe(true);

      controller.update(3, { ...idle, clientele: true, network: true }, true);
      expect([post.visible, board.visible, lamp.visible]).toEqual([true, true, true]);
      controller.update(4, idle, true);
      expect([post.visible, board.visible, lamp.visible]).toEqual([false, false, false]);
    } finally {
      controller.dispose();
      disposeVillageObject(market);
    }
  });

  it("adds symbolic plaques and lot décor only on actual flags, and removes on unknown/zero",()=>{
    const market=createVillageBuilding("market"), warehouse=createVillageBuilding("warehouse");
    const controller=createVillageAnimation([{place:{id:"market",scale:1},object:market,position:[0,0,0]},{place:{id:"warehouse",scale:1},object:warehouse,position:[5,0,5]}]);
    const idle={culture:false,market:false,jury:false};
    const visible=(id:string)=>market.getObjectByName(id)?.visible;
    try{
      controller.update(1,idle,true);
      expect(visible("activity-network")).toBe(false);expect(visible("activity-clientele")).toBe(false);
      controller.update(2,{...idle,network:true},true);
      expect(visible("activity-network")).toBe(true);expect(visible("activity-network-plus")).toBe(false);
      controller.update(3,{...idle,network:true,networkPlus:true,networkMany:true,clientele:true,drying:true},true);
      expect(visible("activity-network-many")).toBe(true);expect(visible("activity-clientele")).toBe(true);expect(warehouse.getObjectByName("activity-drying")?.visible).toBe(true);
      controller.update(4,idle,true);expect(visible("activity-network-many")).toBe(false);expect(warehouse.getObjectByName("activity-drying")?.visible).toBe(false);
    }finally{controller.dispose();disposeVillageObject(market);disposeVillageObject(warehouse);}
  });
});
