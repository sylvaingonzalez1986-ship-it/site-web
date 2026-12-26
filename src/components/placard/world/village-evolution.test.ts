import {describe,expect,it} from "vitest";
import { Box3 } from "three";
import {createVillageBuilding} from "./village-buildings";
import {createVillageAnimation} from "./village-animation";
import { VILLAGE_PLACES, villagePlacePosition } from "./village-layout";
import {disposeVillageObject} from "./village-terrain";

describe("evolving village decoration",()=>{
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
