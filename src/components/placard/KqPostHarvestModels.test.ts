import { createCanvas } from "@napi-rs/canvas";
import * as THREE from "three";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { KqWarehouseServiceZone } from "@/lib/kanab-quest-warehouse";
import { KQ_DRYER_APPLIANCES } from "@/lib/kq-dryer-appliances";
import { getKqStorageFixtureVisual } from "@/lib/kq-storage-fixture-visual";
import { createRoomResources, type RoomResources } from "./KqGrowRoomGeometry";
import { makePostHarvestModels } from "./KqPostHarvestModels";

const fixtures = [...KQ_DRYER_APPLIANCES.map(a => a.code), "SJ-DRYIT90", "SIM-DRYING-02", "SIM-DRYING-03",
  "CURTEC-60L", "LP-SUPER-1L", "BROR-JARS-48"].map((deviceCode, i): KqWarehouseServiceZone => ({
  id: "post-" + i, name: deviceCode, deviceCode, x: i % 6, y: Math.floor(i / 6),
  width: 1, height: 1, kind: getKqStorageFixtureVisual(deviceCode) ? "storage" : "drying",
}));
const empty = { columns: 10, rows: 10, running: new Set<string>(), failed: new Set<string>(), loads: new Map<string, number>() };
const fan = fixtures.find(f => f.deviceCode === "KQ-DRY-FAN")!;
const shelf = fixtures.find(f => f.deviceCode === "BROR-JARS-48")!;

describe("Mobilier des pièces après récolte", () => {
  let res: RoomResources;
  beforeAll(() => {
    vi.stubGlobal("document", { createElement: () => createCanvas(256, 256) });
    try { res = createRoomResources(); } finally { vi.unstubAllGlobals(); }
  });
  afterAll(() => res.dispose());

  it.each(fixtures)("garde $deviceCode au sol, dans la case et identifiable depuis tout angle", zone => {
    for (const rotation of [0, 90, 180, 270] as const) {
      const room = makePostHarvestModels({ ...empty, fixtures: [{ ...zone, rotation }] }, res);
      try {
        const bounds = new THREE.Box3();
        for (const mesh of room.group.children) {
          expect(mesh).toBeInstanceOf(THREE.InstancedMesh);
          if (!(mesh instanceof THREE.InstancedMesh) || mesh.material === res.materials.shadow) continue;
          expect(mesh.userData.picks).toHaveLength(mesh.count);
          expect(mesh.userData.picks[0]).toEqual({ id: zone.id, cell: { x: zone.x, y: zone.y } });
          bounds.expandByObject(mesh);
        }
        expect(bounds.min.y).toBeCloseTo(0, 3);
        expect(bounds.max.y).toBeLessThan(2);
        expect(bounds.min.x).toBeGreaterThan(zone.x - 5);
        expect(bounds.max.x).toBeLessThan(zone.x - 4);
        expect(bounds.min.z).toBeGreaterThan(zone.y - 5);
        expect(bounds.max.z).toBeLessThan(zone.y - 4);
      } finally { room.dispose(); }
    }
  });

  it("anime uniquement les pales alimentées et arrête celles du ventilateur en panne", () => {
    const input = { ...empty, fixtures: [fan], running: new Set([fan.id]) };
    const room = makePostHarvestModels(input, res);
    const failed = makePostHarvestModels({ ...input, failed: new Set([fan.id]) }, res);
    try {
      expect(room.hasAnimation).toBe(true);
      expect(failed.hasAnimation).toBe(false);
      const rotor = room.group.getObjectByName("running-fan") as THREE.InstancedMesh;
      const start = new THREE.Matrix4(), end = new THREE.Matrix4();
      rotor.getMatrixAt(0, start);
      room.animate(.25);
      rotor.getMatrixAt(0, end);
      expect(start.equals(end)).toBe(false);
      expect(new THREE.Vector3().setFromMatrixPosition(start)).toEqual(new THREE.Vector3().setFromMatrixPosition(end));
    } finally { room.dispose(); failed.dispose(); }
  });

  it("rattache le contenu à la bonne case du poste et ne crée aucun contenu inconnu", () => {
    const two = { ...shelf, x: 2, y: 1, width: 2 };
    const room = makePostHarvestModels({ ...empty, fixtures: [two], loads: new Map([["3:1", .5]]) }, res);
    try {
      const jars = room.group.getObjectByName("tube-jar") as THREE.InstancedMesh;
      expect(jars.count).toBe(96);
      const fill = room.group.getObjectByName("tube-plastic") as THREE.InstancedMesh;
      expect(fill.count).toBe(96 + 24);
      const ray = new THREE.Raycaster();
      for (const x of [2, 3]) {
        ray.set(new THREE.Vector3(x - 4.5, 3, 1 - 4.5), new THREE.Vector3(0, -1, 0));
        const first = ray.intersectObject(room.group)[0];
        expect(first.object.userData.picks[first.instanceId!]).toEqual({ id: two.id, cell: { x, y: 1 } });
      }
    } finally { room.dispose(); }
  });

  it("partage les instances et les libère sans détruire les ressources de la salle", () => {
    const room = makePostHarvestModels({ ...empty, fixtures: [{ ...shelf, width: 6, height: 8 }] }, res);
    const disposed = vi.fn(), retained = vi.fn();
    try {
      expect(room.group.children.length).toBeLessThan(12);
      for (const mesh of room.group.children) if (mesh instanceof THREE.InstancedMesh) {
        mesh.addEventListener("dispose", disposed);
        mesh.geometry.addEventListener("dispose", retained);
      }
      room.dispose();
      expect(disposed).toHaveBeenCalledTimes(room.group.children.length);
      expect(retained).not.toHaveBeenCalled();
    } finally {
      for (const mesh of room.group.children) if (mesh instanceof THREE.InstancedMesh) mesh.geometry.removeEventListener("dispose", retained);
    }
  });
});
