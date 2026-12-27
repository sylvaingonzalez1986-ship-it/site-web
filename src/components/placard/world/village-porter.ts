import * as THREE from "three";
import { DEFAULT_CHANVRIER_APPEARANCE } from "@/lib/arena-chanvrier";
import { createGrowWorker } from "../kq-grow-worker-model";
import { setCharacterLimbDetail } from "./character-limb-surface";
import { Assembly, characterDisposer, characterMaterial } from "./village-character-art";
import type { VillageLifeFrame } from "./village-life-types";
import type { VillageGrazingSurface } from "./village-walk-surface";

const { smoothstep, lerp } = THREE.MathUtils;
const LEG = 8.9, STOP = 1.38, START = 3.65;
const HANDLE = .266, REST_HEIGHT = .49, REST_DEPTH = .55;
const DOCK_YAW = -Math.PI / 2;

function makeCrate() {
  const box = new Assembly();
  box.box([0, -.125, 0], [.45, .035, .32], "#774628");
  for (const side of [-1, 1]) {
    for (const y of [-.075, .006]) {
      box.box([0, y, side * .15], [.45, .065, .025], "#d9a25c");
      box.box([side * .21, y, 0], [.025, .065, .3], "#ae693a");
    }
    for (const y of [-.068, .068]) box.box([side * .24, y, 0], [.074, .022, .035], "#75452d");
    box.rod([side * HANDLE, -.07, 0], [side * HANDLE, .07, 0], .015, "#75452d");
  }
  for (const x of [-.132, 0, .132]) for (const z of [-.068, .068]) {
    box.rod([x, -.107, z], [x, .107, z], .059, "#396e54");
    box.rod([x, .026, z], [x, .073, z], .061, "#f9e4b7");
    box.rod([x, .107, z], [x, .138, z], .062, "#eaaa48");
  }
  return box;
}

/** One journey plays in both directions. Ease only the ends to keep an even walking pace. */
function progress(seconds: number) {
  const ramp = .38, duration = LEG - 2 * STOP;
  const t = THREE.MathUtils.clamp(seconds - STOP, 0, duration);
  const end = Math.min(t, duration - t);
  const distance = (end < ramp ? end * end / (2 * ramp) : end - ramp / 2) / (duration - ramp);
  return t < duration / 2 ? distance : 1 - distance;
}

export function createVillagePorter(surface: VillageGrazingSurface) {
  const object = new THREE.Group();
  object.name = "village-porter";
  object.visible = false;
  const worker = createGrowWorker({
    gender: "male", skin: "honey", clothing: "blue",
    appearance: {
      ...DEFAULT_CHANVRIER_APPEARANCE, body: "broad", face: "square", hair: "waves", hairColor: "black",
      facialHair: "stubble", eyebrows: "thick", headwear: "watch-cap", headwearColor: "ochre",
      top: "mariniere", bottom: "sailor-trousers", bottomColor: "navy", shoes: "deck-shoes",
      dyes: { top: "#f6e1bb", stripe: "#244858", shoes: "#824a35" },
    },
  }, { tools: false, groundAt: surface.heightAt });
  const actor = worker.object;
  object.add(actor);
  setCharacterLimbDetail(actor, "coarse");
  actor.traverse(part => { part.castShadow = false; });

  // Right side of the drying rack, down the main lane, then into the market's side bay.
  const path = new THREE.CatmullRomCurve3([
    [-4.78, 1.35], [-3.23, 1.93], [-1.34, 3.40], [.16, 4.93], [1.32, 6.78], [1.87, 8.37], [.91, 9.21],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const length = path.getLength();
  const material = characterMaterial();
  const cargo = makeCrate().finish("porter-crate", actor, material);
  cargo.castShadow = false;
  const docks = [0, 1].map(end => {
    const rest = path.getPointAt(end);
    rest.y = surface.heightAt(rest.x, rest.z) + REST_HEIGHT;
    rest.x -= REST_DEPTH;
    const support = new Assembly();
    support.box([0, -.34, 0], [.55, .35, .43], "#844d2e");
    for (const y of [-.17, -.44]) support.box([0, y, 0], [.585, .055, .46], "#c08a50");
    const pallet = support.finish(end ? "market-pallet" : "warehouse-pallet", object, material);
    pallet.position.copy(rest);
    pallet.rotation.y = DOCK_YAW;
    pallet.castShadow = false;
    return rest;
  });
  const resting = cargo.clone();
  resting.name = "porter-crate-resting";
  resting.material = material.clone();
  resting.material.transparent = true;
  resting.rotation.y = DOCK_YAW;
  object.add(resting);
  const resources = characterDisposer(object);
  const tangent = new THREE.Vector3();
  const carry = { handle: new THREE.Vector3(HANDLE, 0, 0), grip: 1, bend: 0 };
  let clock = START, lastPose = -1, wasReduced = false;

  function update(frame: VillageLifeFrame, active: boolean) {
    object.visible = active;
    if (!active) { clock = START; lastPose = -1; return; }
    if (frame.reduced && wasReduced && lastPose >= 0) return;
    if (frame.reduced !== wasReduced) { lastPose = -1; wasReduced = frame.reduced; }
    clock = frame.reduced ? START : clock + frame.delta;
    const phase = clock % (2 * LEG);
    const loaded = phase < LEG;
    const t = loaded ? phase : 2 * LEG - phase;
    const u = progress(t);
    const stop = Math.min(t, LEG - t);
    const facing = smoothstep(stop, .61, STOP);
    const walk = frame.reduced ? 0 : smoothstep(stop, STOP - .15, STOP + .30);
    path.getPointAt(u, actor.position);
    actor.position.y = surface.heightAt(actor.position.x, actor.position.z);
    path.getTangentAt(u, tangent);
    const heading = Math.atan2(tangent.x, tangent.z) - (loaded ? 0 : Math.PI);
    actor.rotation.y = lerp(DOCK_YAW, heading, facing);
    cargo.visible = loaded;
    // Let the delivered load fade before the next one appears at the warehouse.
    // Both transitions happen while the worker is well clear of the pallets.
    if (!loaded) {
      resting.position.copy(docks[Number(u > .5)]);
      resting.material.opacity = 1 - smoothstep(stop, 2.45, 3.28);
    }
    resting.visible = !loaded && resting.material.opacity > 0;
    if (!frame.visible(actor, 2)) { lastPose = -1; return; }
    if (lastPose >= 0 && clock - lastPose < 1 / (frame.quality === "low" ? 20 : 30) - 1e-6) return;
    lastPose = clock;
    carry.bend = 1 - smoothstep(stop, .12, .60);
    carry.grip = loaded ? 1 : 1 - smoothstep(stop, .08, .45);
    const distance = (loaded ? u : 2 - u) * length;
    const rise = .012 * walk * Math.cos(distance * 14.8);
    carry.handle.y = lerp(.90 + rise, REST_HEIGHT, carry.bend);
    carry.handle.z = lerp(.36, REST_DEPTH, carry.bend);
    cargo.position.set(0, carry.handle.y, carry.handle.z);
    const look = Math.sin(Math.PI * facing) * (heading - DOCK_YAW) * (loaded ? 1 : -1);
    worker.pose(distance, walk, null, 0, null, undefined, clock, look, carry.grip ? carry : undefined);
  }

  return { object, update, dispose() {
    if (resources.disposed) return;
    // The two crate meshes share geometry, so dispose them together.
    object.add(cargo);
    worker.dispose();
    resources.dispose();
  } };
}
