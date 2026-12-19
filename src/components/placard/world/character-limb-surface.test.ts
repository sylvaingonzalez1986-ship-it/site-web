import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createGrowWorker } from "../kq-grow-worker-model";
import { createVillageBreton } from "./village-breton";
import { createVillageFisherman } from "./village-fisherman";
import { createVillageLoic } from "./village-loic";
import { createCharacterLimbSurface, pickCharacterLimbDetail, setCharacterLimbDetail } from "./character-limb-surface";

describe("character limb detail", () => {
  it("uses a dead band when zooming between the village and its portraits", () => {
    expect(pickCharacterLimbDetail(45, "full")).toBe("coarse");
    expect(pickCharacterLimbDetail(46, "coarse")).toBe("coarse");
    expect(pickCharacterLimbDetail(54, "full")).toBe("full");
    expect(pickCharacterLimbDetail(55, "coarse")).toBe("full");
  });

  it("doubles and restores rendered detail at a held pose in the same resources", () => {
    const parent = new THREE.Group(), material = new THREE.MeshStandardMaterial();
    const { mesh, pose } = createCharacterLimbSurface(parent, material, "leg", [
      { at: 0, width: .3, color: "#b55b55" },
      { at: .9, width: .24, color: "#b55b55" },
      { at: 1.1, width: .22, color: "#a14b4b" },
      { at: 2, width: .19, color: "#a14b4b" },
    ], 14);
    const xyz = mesh.geometry.getAttribute("position"), index = mesh.geometry.index!;
    const start = new THREE.Vector3(0, 3, 0), knee = new THREE.Vector3(0, 2, .7);
    const end = new THREE.Vector3(0, 1, 0), ref = new THREE.Vector3(1, 0, 0);
    pose(start, knee, end, ref);
    const full = Array.from(xyz.array), normal = Array.from(mesh.geometry.getAttribute("normal").array);
    const count = mesh.geometry.drawRange.count;
    setCharacterLimbDetail(parent, "coarse");
    expect(mesh.geometry.drawRange.count).toBe(count / 2);
    expect(mesh.geometry.index).toBe(index);
    expect(mesh.geometry.getAttribute("position")).toBe(xyz);
    expect(Array.from(index.array.slice(0, count / 2)).every(i => i % 2 === 0)).toBe(true);
    for (let i = 0; i < full.length; i += 6) expect(Array.from(xyz.array.slice(i, i + 3))).toEqual(full.slice(i, i + 3));
    setCharacterLimbDetail(parent, "full");
    expect(mesh.geometry.drawRange.count).toBe(count);
    expect(Array.from(xyz.array)).toEqual(full);
    expect(Array.from(mesh.geometry.getAttribute("normal").array)).toEqual(normal);
    mesh.geometry.dispose();
    material.dispose();
  });

  it("switches the real player and NPC rigs without moving their feet, tools, or portraits", () => {
    const player = createGrowWorker(undefined, { groundAt: () => 0 });
    player.pose(.4, .58, "inspect", .5, 2);
    const rigs = [player, createVillageBreton(), createVillageFisherman(), createVillageLoic()];
    let full = 0, coarse = 0;
    for (const rig of rigs) {
      const poses = () => {
        const points: number[][] = [];
        rig.object.traverse(child => {
          if (/(ankle|head|working-hand)/.test(child.name)) points.push(child.getWorldPosition(new THREE.Vector3()).toArray());
        });
        return points;
      };
      const countTriangles = () => {
        let triangles = 0;
        rig.object.traverseVisible(node => {
          if (node instanceof THREE.Mesh) {
            const size = node.geometry.index?.count ?? node.geometry.getAttribute("position").count;
            triangles += Math.min(size, node.geometry.drawRange.count) / 3;
          }
        });
        return triangles;
      };
      const points = poses();
      full += countTriangles();
      setCharacterLimbDetail(rig.object, "coarse");
      coarse += countTriangles();
      expect(poses()).toEqual(points);
      rig.dispose();
    }
    expect(full - coarse).toBeGreaterThan(1000);
  });
});
