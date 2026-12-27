import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { villageEvolution } from "../../../lib/kq-village-evolution";
import { VILLAGE_PLACES, villagePlacePosition } from "./village-layout";
import { createVillageBuilding } from "./village-buildings";
import { createVillageAnimation } from "./village-animation";
import { addVillageHarbour, updateVillageHarbour } from "./village-harbour";
import { createVillageTerrain, disposeVillageObject } from "./village-terrain";
import { PORT_ART, isPortVisit, portCalls, portName } from "./village-port";

const empty = villageEvolution(null);
const player = {readyLotCount:1,activeRun:true,cashCents:0,availableFlowerCount:0};
const match = {kind:"open" as const, day:"2026-12-26", now:0, endsAt:1};

describe("Harbour office", () => {
  it("uses the established shop id and keeps a scene for every non-direct building", () => {
    expect(portName("shop", "fr")).toBe("Capitainerie");
    expect(PORT_ART.shop).toBe("harbour-sign");
    expect(portName("shop", "en")).toBe("Harbour office");
    expect(PORT_ART["hemp-farm"]).toBe("village-farm");
    for (const { id } of VILLAGE_PLACES) expect(isPortVisit(id)).toBe(id !== "arena");
  });
  it("does not invent a sale, harvest or match on an unavailable account", () => {
    expect(portCalls(null, empty, {kind:"unavailable"}, false).map(v=>v.id)).toEqual(["missions"]);
  });
  it("uses confirmed transfers first and includes each destination once", () => {
    const calls = portCalls(player, {...empty,dryingReady:3, storageReady:2},match,false);
    expect(calls.map(c=>c.id)).toEqual(["warehouse","market","collection"]);
    expect(calls.map(c=>c.detail)).toEqual(["3 lots à transférer","1 lot à vendre","Partie du jour ouverte"]);
  });
  it("keeps cured lots distinct from sales and excludes submitted matches", () => {
    expect(portCalls({...player,readyLotCount:0},{...empty,storageReady:2},{...match,kind:"deposited"},false))
      .toEqual([{id:"warehouse",detail:"2 lots affinés"}]);
  });
  it("suggests the right crop action if nothing else is ready", () => {
    const idle = {...player, readyLotCount:0};
    expect(portCalls(idle,empty,undefined,true)[0].detail).toBe("Resume growing");
    expect(portCalls({...idle,activeRun:false},empty,undefined,false)[0].detail).toBe("Commencer une culture");
  });
  it("adds only one harbour group without changing player navigation", () => {
    const terrain = new THREE.Group();
    addVillageHarbour(terrain);
    try {
      expect(terrain.children).toHaveLength(1);
      expect(terrain.userData.triangles).toBeLessThan(3000);
      expect(new THREE.Box3().setFromObject(terrain).isEmpty()).toBe(false);
      expect(terrain.userData.navigationObstacles).toBeUndefined();
    } finally { disposeVillageObject(terrain); }
  });
  it("floats both moored cutters, keeps the piers fixed and restores the exact still pose", () => {
    const terrain = new THREE.Group();
    addVillageHarbour(terrain);
    try {
      updateVillageHarbour(terrain, 0, false);
      const poses = () => ["harbour-cutter-north", "harbour-cutter-south", "harbour-piers"].map(name => {
        const mesh = terrain.getObjectByName(name)!;
        return { position: mesh.position.clone(), rotation: mesh.quaternion.clone() };
      });
      const still = poses();
      updateVillageHarbour(terrain, 4.5, false);
      const moving = poses();
      for (const index of [0, 1]) {
        expect(moving[index].position.x).toBe(still[index].position.x);
        expect(moving[index].position.z).toBe(still[index].position.z);
        expect(moving[index].position.y).not.toBeCloseTo(still[index].position.y, 6);
        expect(moving[index].rotation).not.toEqual(still[index].rotation);
      }
      expect(moving[2]).toEqual(still[2]);
      updateVillageHarbour(terrain, 120, true);
      expect(poses()).toEqual(still);
    } finally { disposeVillageObject(terrain); }
  });
  it("never adds a beam to the harbour office without the offshore lighthouse", () => {
    const place = VILLAGE_PLACES.find(p=>p.id==="shop")!;
    const object = createVillageBuilding(place.id);
    const controller = createVillageAnimation([{place, object, position:villagePlacePosition(place)}]);
    try {
      expect(controller.object.getObjectByName("harbour-light")).toBeUndefined();
    } finally { controller.dispose(); disposeVillageObject(object); }
  });
  it("dims the real offshore beam at dusk, holds it still in reduced motion and turns it off by day", () => {
    const terrain = createVillageTerrain();
    const lens = terrain.getObjectByName("village-lighthouse-lantern") as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    const controller = createVillageAnimation([], terrain);
    const beacon = controller.object.getObjectByName("harbour-light")!;
    const flags = {culture:false, market:false, jury:false};
    try {
      expect(beacon.position).toEqual(lens.getWorldPosition(new THREE.Vector3()));
      const beam = beacon.children.find(child => child instanceof THREE.Mesh)!;
      lens.material.emissiveIntensity = 1.45;
      controller.update(1,flags,true);
      const angle = beacon.rotation.y;
      expect(beacon.visible).toBe(true);
      expect(beam.material.opacity).toBe(1);
      controller.update(3,flags,true);
      expect(beacon.rotation.y).toBe(angle);
      lens.material.emissiveIntensity = .725;
      controller.update(4,flags,false);
      expect(beacon.rotation.y).not.toBe(angle);
      expect(beam.material.opacity).toBeCloseTo(.5);
      lens.material.emissiveIntensity = 0;
      controller.update(6,flags,false);
      expect(beacon.visible).toBe(false);
    } finally { controller.dispose(); disposeVillageObject(terrain); }
  });
});
