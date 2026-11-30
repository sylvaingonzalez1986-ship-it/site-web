import { createHash } from "node:crypto";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { CHANVRIER_APPEARANCE_OPTIONS, DEFAULT_CHANVRIER_APPEARANCE, type ChanvrierAvatarProfile } from "@/lib/arena-chanvrier";
import { createGrowWorker } from "./kq-grow-worker-model";
import { createChanvrierScalp } from "./chanvrier-head";
import { chanvrierHeadwearEdge } from "./chanvrier-headwear-fit";

const profile: ChanvrierAvatarProfile = { gender: "male", clothing: "sage", skin: "peach", appearance: DEFAULT_CHANVRIER_APPEARANCE };
const mesh = (worker: ReturnType<typeof createGrowWorker>, name: string) => worker.object.getObjectByName(name) as THREE.Mesh;

describe("3D Chanvrier", () => {
  it("uses each hair and face option as a distinct mesh and accepts a hat", () => {
    const worker = createGrowWorker(profile, { tools: false });
    const hairstyles = new Set<string>();
    for (const { code: hair } of CHANVRIER_APPEARANCE_OPTIONS.hair) {
      worker.updateAppearance({ ...profile, appearance: { ...DEFAULT_CHANVRIER_APPEARANCE, hair } });
      const hairMesh = mesh(worker, "chanvrier-hair");
      if (hair === "bald") expect(hairMesh).toBeUndefined();
      else {
        const vertices = hairMesh.geometry.getAttribute("position");
        expect(vertices.array.every(Number.isFinite)).toBe(true);
        const bytes = new Uint8Array(vertices.array.buffer, vertices.array.byteOffset, vertices.array.byteLength);
        hairstyles.add(createHash("sha256").update(bytes).digest("hex"));
      }
    }
    expect(hairstyles.size).toBe(CHANVRIER_APPEARANCE_OPTIONS.hair.length - 1);
    const faces = new Set<number>();
    for (const { code: face } of CHANVRIER_APPEARANCE_OPTIONS.face) {
      worker.updateAppearance({ ...profile, appearance: { ...DEFAULT_CHANVRIER_APPEARANCE, face, headwear: "watch-cap" } });
      const skin = mesh(worker, "chanvrier-skin");
      skin.geometry.computeBoundingBox();
      faces.add(skin.geometry.boundingBox!.max.x);
      expect(worker.object.getObjectByName("coiffe-watch-cap")).toBeDefined();
    }
    expect(faces.size).toBe(CHANVRIER_APPEARANCE_OPTIONS.face.length);
    expect(worker.object.getObjectByName("falling-input")).toBeUndefined();
    expect(worker.object.getObjectByName("sweep")).toBeUndefined();
    expect(() => worker.pose(0, 0, "sweep", .5, null)).not.toThrow();
    worker.dispose();
  });

  it("fits close-cut roots to the brow and nape on all eight skulls", () => {
    const worker = createGrowWorker(profile, { tools: false });
    for (const { code: face } of CHANVRIER_APPEARANCE_OPTIONS.face) {
      const scalp = createChanvrierScalp(face);
      worker.updateAppearance({ ...profile, appearance: { ...DEFAULT_CHANVRIER_APPEARANCE, face, hair: "buzz", headwear: "none" } });
      const hair = mesh(worker, "chanvrier-hair");
      // Gameplay meshes skip pointer hits. Cast against the same geometry in head-local space.
      const probe = new THREE.Mesh(hair.geometry, hair.material);
      for (const [angle, level] of [[.013, .302], [.85, .290], [2.7, .138], [3.12, .083]]) {
        const y = level * scalp.height;
        const direction = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle) * .91);
        const skinRadius = scalp.radius(y) * direction.length();
        direction.normalize();
        const origin = direction.clone().multiplyScalar(.8).setY(y);
        const hit = new THREE.Raycaster(origin, direction.clone().negate()).intersectObject(probe)[0];
        expect(hit, `${face} at angle ${angle}, height ${level}`).toBeDefined();
        const clearance = .8 - hit.distance - skinRadius;
        expect(clearance, face).toBeGreaterThanOrEqual(-.0004);
        expect(clearance, face).toBeLessThan(.014);
      }
    }
    worker.dispose();
  });

  it("tucks dense curls below sloping brims at the back of the head", () => {
    const worker = createGrowWorker(profile, { tools: false });
    for (const headwear of ["sailor-cap", "souwester", "round-hat"] as const) {
      worker.updateAppearance({ ...profile, appearance: { ...DEFAULT_CHANVRIER_APPEARANCE, hair: "afro", headwear } });
      const hat = mesh(worker, `coiffe-${headwear}`), hair = mesh(worker, "chanvrier-hair");
      const probes = [hat, hair].map(part => new THREE.Mesh(part.geometry, part.material));
      for (const angle of [2.88, 3.14, 3.67, 3.93]) {
        const y = chanvrierHeadwearEdge(headwear, angle)! + .022;
        const origin = new THREE.Vector3(Math.sin(angle), y, .91 * Math.cos(angle));
        const direction = new THREE.Vector3(0, y, 0).sub(origin).normalize();
        expect(new THREE.Raycaster(origin, direction).intersectObjects(probes)[0]?.object).toBe(probes[0]);
      }
    }
    worker.dispose();
  });

  it("replaces only the dyed feature and disposes its geometry once", () => {
    const first = createGrowWorker(profile, { tools: false }), second = createGrowWorker(profile, { tools: false });
    const skin = mesh(first, "chanvrier-skin"), firstEyes = mesh(first, "chanvrier-eyes"), secondEyes = mesh(second, "chanvrier-eyes");
    const firstDispose = vi.fn(), secondDispose = vi.fn();
    firstEyes.geometry.addEventListener("dispose", firstDispose);
    secondEyes.geometry.addEventListener("dispose", secondDispose);
    const dyed = { ...profile, appearance: { ...DEFAULT_CHANVRIER_APPEARANCE, dyes: { eyes: "#dd41a2" } } };
    first.updateAppearance(dyed);
    const dyedEyes = mesh(first, "chanvrier-eyes");
    expect(dyedEyes.geometry).not.toBe(firstEyes.geometry);
    expect(mesh(first, "chanvrier-skin")).toBe(skin);
    first.updateAppearance(dyed);
    expect(mesh(first, "chanvrier-eyes")).toBe(dyedEyes);
    expect(mesh(second, "chanvrier-eyes")).toBe(secondEyes);
    first.updateAppearance();
    expect(mesh(first, "chanvrier-eyes").geometry.getAttribute("color").array).toEqual(secondEyes.geometry.getAttribute("color").array);
    first.dispose();
    first.dispose();
    expect(firstDispose).toHaveBeenCalledTimes(1);
    expect(secondDispose).not.toHaveBeenCalled();
    second.dispose();
  });

  it("keeps the iris readable and leaves visible sclera in each blinkable eye opening", () => {
    const worker = createGrowWorker(profile, { tools: false });
    const rightEyeBounds = (name: string) => {
      const bounds = new THREE.Box3();
      const positions = mesh(worker, name).geometry.getAttribute("position");
      const point = new THREE.Vector3();
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i);
        if (point.x > 0) bounds.expandByPoint(point);
      }
      return bounds;
    };
    for (const { code: eyes } of CHANVRIER_APPEARANCE_OPTIONS.eyes) {
      worker.updateAppearance({ ...profile, appearance: { ...DEFAULT_CHANVRIER_APPEARANCE, eyes } });
      const opening = rightEyeBounds("chanvrier-eyelids"), iris = rightEyeBounds("chanvrier-eyes");
      const openingSize = opening.getSize(new THREE.Vector3()), irisSize = iris.getSize(new THREE.Vector3());
      expect(iris.min.x).toBeGreaterThan(opening.min.x);
      expect(iris.max.x).toBeLessThan(opening.max.x);
      expect(iris.min.y).toBeGreaterThan(opening.min.y);
      expect(iris.max.y).toBeLessThan(opening.max.y);
      expect(irisSize.x / openingSize.x).toBeGreaterThan(.68);
      expect(irisSize.x / openingSize.x).toBeLessThan(.77);
      expect(irisSize.y / openingSize.y).toBeGreaterThan(.77);
      expect(irisSize.y / openingSize.y).toBeLessThan(.88);
    }
    worker.dispose();
  });

  it("sculpts the selectable noses into the same continuous skin mesh", () => {
    const worker = createGrowWorker(profile, { tools: false });
    const tips = new Set<number>(), profiles = new Set<number>();
    for (const { code: nose } of CHANVRIER_APPEARANCE_OPTIONS.nose) {
      worker.updateAppearance({ ...profile, appearance: { ...DEFAULT_CHANVRIER_APPEARANCE, nose } });
      const skin = mesh(worker, "chanvrier-skin");
      const probe = new THREE.Mesh(skin.geometry, skin.material);
      const cast = (x: number) => new THREE.Raycaster(new THREE.Vector3(x, .092, 1), new THREE.Vector3(0, 0, -1)).intersectObject(probe)[0].point.z;
      const tip = cast(0), cheek = cast(.11);
      expect(tip - cheek).toBeGreaterThan(.034);
      tips.add(tip);
      profiles.add(cast(.035));
    }
    expect(tips.size).toBe(3);
    expect(profiles.size).toBe(3);
    worker.dispose();
  });

  it("blinks and shifts weight at rest from elapsed time while keeping the feet planted", () => {
    const worker = createGrowWorker(profile, { tools: false });
    const eye = mesh(worker, "chanvrier-eyes"), head = worker.object.getObjectByName("chanvrier-head")!;
    const shoes: THREE.Object3D[] = [];
    worker.object.traverse(part => { if (part.name === "shoe-and-sole") shoes.push(part); });
    expect(shoes).toHaveLength(2);
    worker.pose(0, 0, null, 0, null, undefined, 2.58);
    expect(eye.parent!.scale.y).toBeLessThan(.15);
    const idle = head.quaternion.clone();
    worker.pose(0, 0, null, 0, null, undefined, 3.1);
    expect(eye.parent!.scale.y).toBe(1);
    expect(head.quaternion.equals(idle)).toBe(false);
    for (const { code: body } of CHANVRIER_APPEARANCE_OPTIONS.body) {
      worker.updateAppearance({ ...profile, appearance: { ...DEFAULT_CHANVRIER_APPEARANCE, body } });
      worker.object.updateMatrixWorld(true);
      for (const shoe of shoes) expect(new THREE.Box3().setFromObject(shoe, true).min.y).toBeCloseTo(0, 2);
    }
    worker.dispose();
  });

  it("holds an explicit expression through a gesture and restores the saved mouth at rest", () => {
    const look = { ...profile, appearance: { ...DEFAULT_CHANVRIER_APPEARANCE, mouth: "grin" as const, facialHair: "beard" as const } };
    const worker = createGrowWorker(look, { tools: false });
    const other = createGrowWorker(look, { tools: false });
    const mouth = mesh(worker, "chanvrier-mouth"), geometry = mouth.geometry, otherMouth = mesh(other, "chanvrier-mouth");
    const beard = mesh(worker, "chanvrier-facial-hair"), iris = mesh(worker, "chanvrier-eyes");
    const base = Array.from(geometry.getAttribute("position").array);

    worker.setExpression("surprise", .75);
    expect(mouth.morphTargetInfluences).toEqual([0, .75, 0]);
    expect(beard.morphTargetInfluences).toEqual(mouth.morphTargetInfluences);
    expect(iris.morphTargetInfluences).toEqual(mouth.morphTargetInfluences);
    expect(otherMouth.morphTargetInfluences).toEqual([0, 0, 0]);
    expect(otherMouth.geometry).not.toBe(geometry);
    expect(otherMouth.geometry.morphAttributes.position![0]).toBe(geometry.morphAttributes.position![0]);
    worker.pose(0, 0, "inspect", .5, 2);
    expect(mouth.morphTargetInfluences).toEqual([0, .75, 0]);

    worker.setExpression("neutral");
    expect(mouth.morphTargetInfluences).toEqual([0, 0, .65]);
    worker.pose(0, 0, null, 0, null);
    expect(mouth.morphTargetInfluences).toEqual([0, 0, 0]);
    expect(mouth.geometry).toBe(geometry);
    expect(Array.from(geometry.getAttribute("position").array)).toEqual(base);
    worker.dispose();
    const firstVertex = otherMouth.getVertexPosition(15, new THREE.Vector3());
    other.setExpression("smile", .8);
    expect(otherMouth.getVertexPosition(15, new THREE.Vector3()).distanceTo(firstVertex)).toBeGreaterThan(.001);
    other.dispose();
  });

  it("anticipates a signed turn above the waist while preserving the root and foot positions", () => {
    const worker = createGrowWorker(profile, { tools: false });
    const head = worker.object.getObjectByName("chanvrier-head")!;
    const torso = worker.object.getObjectByName("chanvrier-torso")!;
    const feet = [-1, 1].map(side => worker.object.getObjectByName(`chanvrier-ankle-${side}`)!);
    const locations = feet.map(foot => foot.getWorldPosition(new THREE.Vector3()));

    worker.pose(0, 0, null, 0, null, undefined, undefined, 2);
    expect(head.rotation.y).toBeGreaterThan(.25);
    expect(torso.rotation.y).toBeGreaterThan(.15);
    expect(worker.object.rotation.y).toBe(0);
    for (const [i, foot] of feet.entries()) expect(foot.getWorldPosition(new THREE.Vector3()).distanceTo(locations[i])).toBeLessThan(.00001);
    const previousYaw = head.rotation.y;
    worker.updateAppearance(profile);
    expect(head.rotation.y).toBe(previousYaw);
    worker.pose(0, 0, null, 0, null, undefined, undefined, -2);
    expect(head.rotation.y).toBeCloseTo(-previousYaw, 5);
    worker.dispose();
  });

  it("keeps both silhouettes distinct across all three builds with the same haircut", () => {
    const worker = createGrowWorker(profile, { tools: false });
    const chest = worker.object.getObjectByName("chanvrier-chest")!, hair = mesh(worker, "chanvrier-hair");
    const shoe = mesh(worker, "shoe-and-sole"), hand = worker.object.getObjectByName("working-hand")!;
    const builds = new Set<number>();
    for (const { code: body } of CHANVRIER_APPEARANCE_OPTIONS.body) {
      const appearance = { ...DEFAULT_CHANVRIER_APPEARANCE, body };
      worker.updateAppearance({ ...profile, gender: "male", appearance });
      worker.pose(0, 0, "store", .5, null, "LP-SUPER-1L");
      const maleHand = hand.getWorldPosition(new THREE.Vector3()), maleWidth = chest.scale.x;
      const maleStance = Math.abs(shoe.getWorldPosition(new THREE.Vector3()).x);
      builds.add(maleWidth);
      worker.updateAppearance({ ...profile, gender: "female", appearance });
      expect(chest.scale.x).toBeLessThan(maleWidth * .95);
      expect(Math.abs(shoe.getWorldPosition(new THREE.Vector3()).x)).toBeGreaterThan(maleStance * 1.10);
      expect(hand.getWorldPosition(new THREE.Vector3()).distanceTo(maleHand)).toBeLessThan(.001);
      expect(mesh(worker, "chanvrier-hair")).toBe(hair);
      builds.add(chest.scale.x);
    }
    expect(builds.size).toBe(6);
    worker.dispose();
  });

  it("deforms the same continuous surfaces through a walking step and a deep reach", () => {
    const worker = createGrowWorker({ ...profile, appearance: { ...DEFAULT_CHANVRIER_APPEARANCE, top: "tee", bottom: "shorts" } });
    const limbs = ["arm-1", "arm--1", "leg-1", "leg--1"].map(name => mesh(worker, `chanvrier-${name}`));
    const positions = limbs.map(limb => limb.geometry.getAttribute("position"));
    const atRest = positions.map(position => Array.from(position.array));
    worker.pose(.35, 1, null, 0, null);
    for (const [i, position] of positions.entries()) expect(position.array).not.toEqual(atRest[i]);
    worker.pose(0, 0, "water", .50, 0);
    worker.object.updateMatrixWorld(true);
    for (const [i, limb] of limbs.entries()) {
      const { geometry } = limb, position = geometry.getAttribute("position"), normal = geometry.getAttribute("normal");
      expect(position).toBe(positions[i]);
      expect(position.array.every(Number.isFinite)).toBe(true);
      expect(normal.array.every(Number.isFinite)).toBe(true);
      expect(geometry.index!.count).toBe((position.count / 14 - 1) * 14 * 6);
      const point = new THREE.Vector3();
      for (let vertex = 0; vertex < position.count; vertex++) {
        point.fromBufferAttribute(position, vertex);
        expect(geometry.boundingBox!.containsPoint(point)).toBe(true);
        expect(geometry.boundingSphere!.distanceToPoint(point)).toBeLessThan(.000001);
      }
    }
    for (const side of [-1, 1]) {
      const hip = worker.object.getObjectByName(`chanvrier-hip-${side}`)!.getWorldPosition(new THREE.Vector3());
      const knee = worker.object.getObjectByName(`chanvrier-knee-${side}`)!.getWorldPosition(new THREE.Vector3());
      const ankle = worker.object.getObjectByName(`chanvrier-ankle-${side}`)!.getWorldPosition(new THREE.Vector3());
      expect(hip.distanceTo(knee)).toBeCloseTo(.35, 5);
      expect(knee.distanceTo(ankle)).toBeCloseTo(.35, 5);
    }
    worker.dispose();
  });

  it("tilts the same watering can and releases water during both watering gestures", () => {
    const worker = createGrowWorker(profile);
    const can = worker.object.getObjectByName("water")!;
    const drops = worker.object.getObjectByName("falling-input") as THREE.InstancedMesh;
    for (const gesture of ["water", "pour"] as const) {
      worker.pose(0, 0, gesture, .15, 0);
      expect(drops.visible).toBe(false);
      worker.pose(0, 0, gesture, .50, 0);
      worker.object.updateMatrixWorld(true);
      expect(can.visible).toBe(true);
      expect(drops.visible).toBe(true);
      const rose = can.localToWorld(new THREE.Vector3(0, -.037, .308));
      const handle = can.localToWorld(new THREE.Vector3(0, 0, -.021));
      expect(rose.y).toBeLessThan(handle.y);
      const drop = new THREE.Matrix4();
      drops.getMatrixAt(1, drop);
      expect(new THREE.Vector3().setFromMatrixPosition(drop).y).toBeLessThan(rose.y);
      worker.pose(0, 0, null, 0, 0);
      expect(can.visible).toBe(false);
      expect(drops.visible).toBe(false);
    }
    worker.dispose();
  });

  it("closes both palms around the broom shaft and reopens them at rest", () => {
    const worker = createGrowWorker(profile);
    const shaft = worker.object.getObjectByName("broom-handle")!;
    for (const phase of [.22, .37, .54, .77]) {
      worker.pose(0, 0, "sweep", phase, null);
      const shaftAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(shaft.getWorldQuaternion(new THREE.Quaternion()));
      for (const [side, height] of [[-1, .98], [1, .64]]) {
        const palm = worker.object.getObjectByName(`chanvrier-palm-${side}`)!;
        expect(palm.getObjectByName("chanvrier-fingers-grip")!.visible).toBe(true);
        expect(palm.getObjectByName("chanvrier-fingers-relaxed")!.visible).toBe(false);
        const gripCenter = shaft.worldToLocal(palm.getWorldPosition(new THREE.Vector3()));
        expect(gripCenter.distanceTo(new THREE.Vector3(0, height, 0))).toBeLessThan(.001);
        const palmAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(palm.getWorldQuaternion(new THREE.Quaternion()));
        expect(palmAxis.dot(shaftAxis)).toBeCloseTo(1, 5);
      }
    }
    worker.pose(0, 0, null, 0, null);
    const palm = worker.object.getObjectByName("chanvrier-palm-1")!;
    expect(palm.getObjectByName("chanvrier-fingers-relaxed")!.visible).toBe(true);
    worker.dispose();
  });
});
