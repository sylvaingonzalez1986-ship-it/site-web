import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { fitBuildingProjection, frameRoom } from "./building-isometric-renderer";
import { bindStationObjectHighlight } from "./building-station-feedback";
import { bindRoomActivity } from "./building-room-activity";
import { createInteriorObjectArt, createInteriorRoomArt, disposeInteriorArt, type InteriorTextures } from "./interior-art";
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

  it("lights only the chosen merchant geometry, including the actual van, and restores each original paint", () => {
    const room = createInteriorRoom("market");
    const objects = room.objects.filter(object => object.href);
    expect(objects).toHaveLength(6);
    const textures: InteriorTextures = new Map();
    const models = objects.map(object => createInteriorObjectArt(object, room.id, textures));
    const group = new THREE.Group().add(...models);
    const paints = models.map(model => {
      const materials = new Set<THREE.MeshStandardMaterial>();
      model.traverse(child => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) materials.add(child.material);
      });
      return [...materials];
    });
    const sample = () => paints.map(materials => materials.map(material => [material.emissive.getHex(), material.emissiveIntensity, material.map?.uuid]));
    const original = sample();
    const highlights = models.map(bindStationObjectHighlight);
    try {
      for (let index = 0; index < models.length; index++) {
        expect(paints[index].length).toBeGreaterThan(0);
        highlights[index](.22);
        const hovering = sample();
        expect(hovering[index]).not.toEqual(original[index]);
        expect(hovering.filter((_, n) => n !== index)).toEqual(original.filter((_, n) => n !== index));
        expect(hovering[index].map(value => value[2])).toEqual(original[index].map(value => value[2]));
        highlights[index](.36);
        expect(sample()[index]).not.toEqual(hovering[index]);
        highlights[index](0);
        expect(sample()).toEqual(original);
      }
    } finally { disposeInteriorArt(group); }
  });

  it("offers six direct projected mesh targets and preserves framing through a full orbit", () => {
    const room = createInteriorRoom("market");
    const model = createInteriorRoomArt(room, { cutaway: true });
    const objects = new Map<THREE.Object3D, string>();
    for (const object of room.objects) {
      const furniture = createInteriorObjectArt(object, room.id);
      furniture.position.set(object.x, .016 + (object.elevation ?? 0), object.z);
      model.add(furniture);
      if (object.href) furniture.traverseVisible(child => { if (child instanceof THREE.Mesh) objects.set(child, object.id); });
    }
    model.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    model.traverseVisible(child => { if (child instanceof THREE.Mesh) meshes.push(child); });
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100);
    const ray = new THREE.Raycaster();
    const seen = new Set<string>();
    try {
      fitBuildingProjection(camera, frameRoom(camera, meshes), 4 / 3);
      const defaultCamera = camera.position.clone();
      // Probe the same projected surfaces, including foreground occlusion, as
      // the actual pointer handler. This uses Three.js CPU raycasting, not WebGL.
      for (let row = 0; row < 32 && seen.size < 6; row++) for (let col = 0; col < 40 && seen.size < 6; col++) {
        ray.setFromCamera(new THREE.Vector2((col + .5) * 2 / 40 - 1, 1 - (row + .5) * 2 / 32), camera);
        const hit = ray.intersectObjects(meshes, false)[0]?.object;
        const id = hit && objects.get(hit);
        if (id) seen.add(id);
      }
      expect([...seen].sort()).toEqual(room.objects.filter(object => object.href).map(object => object.id).sort());
      for (let angle = 45; angle <= 360; angle += 45) {
        const span = frameRoom(camera, meshes, angle);
        fitBuildingProjection(camera, span, 4 / 3);
        expect([camera.left, camera.right, camera.top, camera.bottom].every(Number.isFinite)).toBe(true);
        expect(camera.right).toBeGreaterThan(0);
        expect(camera.top).toBeGreaterThan(0);
      }
      expect(camera.position.distanceTo(defaultCamera)).toBeLessThan(1e-10);
      const fittedTop = camera.top;
      fitBuildingProjection(camera, frameRoom(camera, meshes, 0), 4 / 3, 1.15);
      expect(camera.top).toBeCloseTo(fittedTop / 1.15, 10);
    } finally { disposeInteriorArt(model); }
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
