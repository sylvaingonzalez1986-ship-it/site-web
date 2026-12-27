import { Vector3 } from "three";
import { expect, it } from "vitest";
import { createVillageBuilding } from "./village-buildings";
import { VILLAGE_PLACES, villagePlacePosition } from "./village-layout";
import type { VillageLifeFrame } from "./village-life-types";
import { createVillagePorter } from "./village-porter";
import { createVillageTerrain, disposeVillageObject } from "./village-terrain";
import { createVillageWalkSurface } from "./village-walk-surface";

it("keeps both hands on the load, delivers it and returns along the village lane", () => {
  const terrain = createVillageTerrain();
  const buildings = VILLAGE_PLACES.map(place => ({
    place, position: villagePlacePosition(place), object: createVillageBuilding(place.id),
  }));
  const surface = createVillageWalkSurface(terrain, buildings);
  const porter = createVillagePorter(surface);
  const actor = porter.object.getObjectByName("chanvrier")!;
  const cargo = actor.getObjectByName("porter-crate")!;
  const resting = porter.object.getObjectByName("porter-crate-resting")!;
  const hands = ["supporting-hand", "working-hand"].map(name => actor.getObjectByName(name)!);
  const frame: VillageLifeFrame = { time: 0, delta: 1 / 30, reduced: false, quality: "high", visible: () => true };
  try {
    let transfers = 0, maxGap = 0;
    const previous = new Vector3();
    for (let i = 0; i < 18 * 30; i++) {
      const loaded = cargo.visible;
      frame.time += frame.delta;
      porter.update(frame, true);
      const { x, z } = actor.position;
      expect(surface.isWalkable(x, z, .30)).toBe(true);
      const center = (cargo.visible ? cargo : resting).getWorldPosition(new Vector3());
      if (loaded !== cargo.visible) {
        expect(center.distanceTo(previous)).toBeLessThan(.01);
        expect(resting.visible || cargo.visible).toBe(true);
        expect(cargo.visible ? x < -4 : x > .5).toBe(true);
        transfers++;
      }
      previous.copy(center);
      if (cargo.visible) for (const [index, hand] of hands.entries()) {
        const handle = cargo.localToWorld(new Vector3(index ? .266 : -.266, 0, 0));
        maxGap = Math.max(maxGap, handle.distanceTo(hand.getWorldPosition(new Vector3())));
      }
    }
    expect(transfers).toBe(2);
    expect(maxGap).toBeLessThan(.001);
    frame.reduced = true;
    porter.update(frame, true);
    const still = actor.position.clone();
    frame.time += frame.delta;
    porter.update(frame, true);
    expect(actor.position).toEqual(still);
    expect(cargo.visible).toBe(true);
    porter.update(frame, false);
    expect(porter.object.visible).toBe(false);
  } finally {
    porter.dispose();
    buildings.forEach(({ object }) => disposeVillageObject(object));
    disposeVillageObject(terrain);
  }
  expect(porter.object.children).toHaveLength(0);
}, 15000);
