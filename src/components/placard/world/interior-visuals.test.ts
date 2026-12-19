import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { bindRoomActivity } from "./building-room-activity";
import { createInteriorObjectArt, disposeInteriorArt, type InteriorTextures } from "./interior-art";
import { createInteriorRoom } from "./interior-rooms";
import { makeQuizzShowSet } from "./quizzshow-set";

describe("interior rendering work", () => {
  it("keeps the globe movable and the desk and globe independently selectable", () => {
    const room = makeQuizzShowSet("library");
    try {
      const cabinet = room.getObjectByName("grande-bibliotheque") as THREE.Mesh;
      const globe = room.getObjectByName("globe-de-lecture") as THREE.Mesh;
      expect(cabinet.userData.destination).toBe("learn");
      expect(globe.userData.destination).toBe("learn");
      expect(cabinet.raycast).toBe(THREE.Mesh.prototype.raycast);
      expect(globe.raycast).toBe(THREE.Mesh.prototype.raycast);
      expect(globe.position.toArray()).toEqual([6.04, .995, -.55]);
      expect(globe.parent).toBe(room);
      const rigidDesk = [...cabinet.matrix.elements];
      globe.rotateY(.6);
      expect(cabinet.matrix.elements).toEqual(rigidDesk);
      expect(cabinet.geometry.index!.count / 3).toBeLessThan(16000);
    } finally {
      disposeInteriorArt(room);
    }
  });

  it("shares identical pigment maps inside one renderer, not across rooms", () => {
    const threshold = createInteriorRoom("bank").objects.find(object => object.id === "exit")!;
    const textures: InteriorTextures = new Map();
    const scene = new THREE.Group();
    scene.add(createInteriorObjectArt(threshold, "bank", textures));
    const first = new Map(textures);
    scene.add(createInteriorObjectArt(threshold, "bank", textures));
    const independent: InteriorTextures = new Map();
    const otherScene = createInteriorObjectArt(threshold, "bank", independent);
    expect(first.size).toBeGreaterThan(0);
    expect(textures.size).toBe(first.size);
    let disposed = 0;
    for (const [name, texture] of first) {
      expect(independent.get(name)).not.toBe(texture);
      expect(textures.get(name)).toBe(texture);
      const originalPixels = texture.image.data;
      const independentPixels = independent.get(name)?.image.data;
      if (!originalPixels || !independentPixels) throw new Error(`Texture pixels missing for ${name}`);
      expect(Buffer.from(independentPixels).equals(Buffer.from(originalPixels))).toBe(true);
      texture.addEventListener("dispose", () => { disposed++; });
    }
    disposeInteriorArt(scene);
    expect(disposed).toBe(first.size);
    disposeInteriorArt(otherScene);
  });

  it("uploads bunting only when free tips move, and restores them afterwards", () => {
    const model = new THREE.Group();
    const flags = new THREE.Group();
    flags.name = "gallery-bunting";
    const geometry = new THREE.BufferGeometry().setAttribute("position",
      new THREE.Float32BufferAttribute([0,2,0, .2,2,0, .1,1.7,0],3));
    geometry.computeVertexNormals();
    flags.add(new THREE.Mesh(geometry));
    model.add(flags);
    const apply = bindRoomActivity(model, "competition");
    const position = geometry.getAttribute("position") as THREE.BufferAttribute;
    const base = [...position.array];
    const originalVersion = position.version;
    apply(0,0);
    expect(position.version).toBe(originalVersion);
    apply(.45,0);
    expect(position.version).toBe(originalVersion + 1);
    expect(position.getZ(2)).not.toBe(base[8]);
    expect([...position.array].slice(0,6)).toEqual(base.slice(0,6));
    apply(.45,0);
    expect(position.version).toBe(originalVersion + 1);
    apply(1,0);
    expect(position.version).toBe(originalVersion + 2);
    expect([...position.array]).toEqual(base);
    apply(1,0);
    expect(position.version).toBe(originalVersion + 2);
    disposeInteriorArt(model);
  });
});
