import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { applyCoastalWeather, applyVillageSeason } from "./village-seasons";
import { createVillageTerrain, disposeVillageObject } from "./village-terrain";

function layer(terrain: THREE.Group, name: string) {
  return terrain.getObjectByName("landscape-" + name) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
}

describe("village landscape", () => {
  it("keeps seasonal detail lightweight and lights the deformed canopy", () => {
    const terrain = createVillageTerrain();
    try {
      let triangles = 0;
      terrain.traverse(object => {
        if (object instanceof THREE.Mesh) {
          triangles += (object.geometry.index?.count ?? object.geometry.getAttribute("position").count) / 3;
        }
      });
      // Includes all hidden seasons, farm and mainland. Before the pass: 153,012.
      expect(triangles).toBeLessThan(130_000);
      const canopy = layer(terrain, "crown");
      const positions = canopy.geometry.getAttribute("position");
      const original = positions.array.slice();
      const normals = canopy.geometry.getAttribute("normal");
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      const face = new THREE.Vector3(), normal = new THREE.Vector3();
      let alignment = 1;
      for (let i = 0; i < positions.count; i += 3) {
        THREE.Triangle.getNormal(a.fromBufferAttribute(positions, i), b.fromBufferAttribute(positions, i + 1),
          c.fromBufferAttribute(positions, i + 2), face);
        for (let j = i; j < i + 3; j++) alignment = Math.min(alignment, normal.fromBufferAttribute(normals, j).dot(face));
      }
      expect(alignment).toBeGreaterThan(.8);
      applyVillageSeason(terrain, "winter");
      expect(canopy.visible).toBe(false);
      applyVillageSeason(terrain, "spring");
      expect(canopy.visible).toBe(true);
      applyVillageSeason(terrain, "summer");
      expect(positions.array).toEqual(original);
    } finally { disposeVillageObject(terrain); }
  });

  it("keeps rain and disposal local across two mounted landscapes", () => {
    const a = createVillageTerrain(), b = createVillageTerrain();
    const first = layer(a, "track").material, second = layer(b, "track").material;
    const released = vi.fn(), retained = vi.fn();
    first.map!.addEventListener("dispose", released);
    second.map!.addEventListener("dispose", retained);
    try {
      expect(first.map).not.toBe(second.map);
      applyCoastalWeather(a, true);
      expect(first.roughness).toBeLessThan(second.roughness);
      expect(a.userData.navigationObstacles).toEqual(b.userData.navigationObstacles);
    } finally {
      disposeVillageObject(a);
      try {
        expect(released).toHaveBeenCalledTimes(1);
        expect(retained).not.toHaveBeenCalled();
      } finally { disposeVillageObject(b); }
    }
    expect(retained).toHaveBeenCalledTimes(1);
  });
});
