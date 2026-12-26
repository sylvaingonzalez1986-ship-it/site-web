import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createVillageBuilding } from "./village-buildings";
import { VILLAGE_PLACES } from "./village-layout";

describe("Arène de cartes et de dés dans le village", () => {
  it("keeps the Arena and opens the encyclopedia from the former jury plot", () => {
    const hall = VILLAGE_PLACES.find(place => place.id === "collection");
    expect(hall).toMatchObject({ name: "Arène", href: "/arene/placard?view=competition", depth: 4.08, doorX: 1.84 });
    expect(VILLAGE_PLACES.filter(place => place.href === hall?.href)).toHaveLength(1);
    expect(VILLAGE_PLACES.find(place => place.id === "arena"))
      .toMatchObject({ name: "Encyclopédie", href: "/arene/placard?view=school&section=learn&from=hub" });
  });

  it("mounts a full ImageGen book face over a relief following the same silhouette", () => {
    const library = createVillageBuilding("arena");
    const print = library.getObjectByName("library-book-face") as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
    expect(print).toBeInstanceOf(THREE.Mesh);
    expect(print.position.x).toBe(0);
    expect(library.getObjectByName("library-book-relief")).toBeInstanceOf(THREE.Mesh);
    expect(print.material.map).toBeInstanceOf(THREE.DataTexture);
    const pixels = (print.material.map as THREE.DataTexture).image.data as Uint8Array;
    const alpha = pixels.filter((_, index) => index % 4 === 3);
    expect(alpha.some(value => value === 0)).toBe(true);
    expect(alpha.filter(value => value > 200).length / alpha.length).toBeGreaterThan(0.25);
    expect(alpha.filter(value => value > 200).length / alpha.length).toBeLessThan(0.95);
    library.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(material => material.dispose());
    });
  });

  it("builds a larger open footprint, navigable without replacing the shared renderer", () => {
    const arena = createVillageBuilding("collection");
    const size = new THREE.Box3().setFromObject(arena).getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(5.3);
    expect(size.x).toBeLessThan(5.7);
    expect(size.z).toBeLessThan(5.7);
    // The approved maritime arena now has an open fabric canopy. It raises
    // the profile to 3.58 without increasing the footprint or blocking the gate.
    expect(size.y).toBeGreaterThan(3.45);
    expect(size.y).toBeLessThan(3.75);
    arena.updateMatrixWorld(true);
    const entrance = .79;
    const radial = new THREE.Vector3(Math.sin(entrance), 0, Math.cos(entrance));
    const approach = new THREE.Raycaster(radial.clone().multiplyScalar(2.95).setY(.85), radial.clone().negate(), 0, .88);
    expect(approach.intersectObject(arena, true)).toHaveLength(0);
    arena.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(material => material.dispose());
    });
  });
});
