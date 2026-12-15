import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createVillageBuilding } from "./village-buildings";
import { VILLAGE_PLACES } from "./village-layout";

describe("Arène de cartes et de dés dans le village", () => {
  it("uses the former QuizShow plot and preserves the separate historic jury route", () => {
    const hall = VILLAGE_PLACES.find(place => place.id === "collection");
    expect(hall).toMatchObject({ name: "Arène", href: "/arene/placard?view=competition", depth: 4.08, doorX: 1.84 });
    expect(VILLAGE_PLACES.filter(place => place.href === hall?.href)).toHaveLength(1);
    expect(VILLAGE_PLACES.find(place => place.id === "arena"))
      .toMatchObject({ name: "Jury", href: "/arene/placard?view=arena" });
  });

  it("builds a larger open footprint, navigable without replacing the shared renderer", () => {
    const arena = createVillageBuilding("collection");
    const size = new THREE.Box3().setFromObject(arena).getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(5.3);
    expect(size.x).toBeLessThan(5.7);
    expect(size.z).toBeLessThan(5.7);
    expect(size.y).toBeGreaterThan(1.75);
    expect(size.y).toBeLessThan(2.1);
    arena.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(material => material.dispose());
    });
  });
});
