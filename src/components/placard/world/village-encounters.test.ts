import { Group, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createVillageBreton } from "./village-breton";
import { createVillageEncounters } from "./village-encounters";
import type { VillageLifeFrame } from "./village-life-types";
import { createVillageLoic } from "./village-loic";
import { createVillageNpcRoutine } from "./village-npc-routine";
import type { VillageNpcId } from "./village-npc-types";

function village(distance = 3, facing = Math.PI) {
  function resident(id: VillageNpcId, z: number, yaw: number) {
    const object = new Group();
    object.position.z = z;
    object.rotation.y = yaw;
    const surface = { isWalkable: () => true, heightAt: () => 0 };
    const path = { width: 0.8, samples: Array.from({ length: 19 }, (_, i) => ({ x: 0, z: i / 2 })) };
    const routine = createVillageNpcRoutine(id, surface, id === "loic" ? [path] : [], [0, 0, z], yaw);
    return { id, rig: { object }, routine };
  }
  const loic = resident("loic", 0, 0), breton = resident("breton", distance, facing), fisherman = resident("fisherman", 10, 0);
  const controller = createVillageEncounters([loic, breton, fisherman]);
  const frame: VillageLifeFrame = { time: 0, delta: 0.05, reduced: false, quality: "high", visible: () => true };
  function tick(night = false) {
    frame.time += frame.delta;
    controller.advance(frame, night);
    function pose(actor: typeof loic) {
      const state = controller.update(actor, frame);
      actor.rig.object.position.set(...state.position);
      actor.rig.object.rotation.y = state.yaw;
      return { ...state.pose };
    }
    return { loic: pose(loic), breton: pose(breton), fisherman: pose(fisherman) };
  }
  return { tick, frame };
}

describe("Village encounters", () => {
  it.each([20, 60])("finishes the wave before leaving and pivots the answering nod at the collar at %i Hz", hz => {
    const { frame, tick } = village(3, Math.PI + .58);
    frame.delta = 1 / hz;
    const guide = createVillageLoic(), musician = createVillageBreton();
    const hand = guide.object.getObjectByName("loic-hand-1")!;
    const head = musician.object.getObjectByName("breton-head")!;
    const neck = musician.object.getObjectByName("breton-face-pivot")!;
    const neckAtRest = neck.getWorldPosition(new Vector3());
    const collar = head.parent!;
    collar.worldToLocal(neckAtRest);
    const sweeps: number[] = [];
    let nod = false, lowered = false;
    for (let i = 0; i < 6 * hz; i++) {
      const { loic, breton } = tick();
      guide.update(frame, loic);
      musician.update(frame, breton);
      if (loic.encounterAge === undefined) continue;
      if (hand.position.y > 1.28) sweeps.push(hand.position.x);
      if (head.rotation.x > .18) {
        nod = true;
        expect(head.rotation.y).toBeLessThan(-.25);
        expect(collar.worldToLocal(neck.getWorldPosition(new Vector3())).distanceTo(neckAtRest)).toBeLessThan(.001);
      }
      if (loic.encounterAge > 2.35) lowered = hand.position.y < .8;
    }
    expect(Math.max(...sweeps) - Math.min(...sweeps)).toBeGreaterThan(.075);
    expect(nod).toBe(true);
    expect(lowered).toBe(true);
    guide.dispose();
    musician.dispose();
  });

  it("lets a glance precede the wave, acknowledges it with one nod and resumes walking", () => {
    const { tick } = village();
    const sequence = Array.from({ length: 210 }, () => tick());
    const glance = sequence.findIndex(step => step.loic.attention > 0);
    const wave = sequence.findIndex(step => step.loic.activity === "greeting");
    const nod = sequence.findIndex(step => step.breton.lookPitch > 0.17);
    expect(glance).toBeGreaterThan(0);
    expect(wave).toBeGreaterThan(glance);
    expect(nod).toBeGreaterThan(wave);
    expect(sequence.slice(nod + 40).some(step => step.loic.activity === "walking")).toBe(true);
    expect(sequence.filter((step, i) => step.loic.activity === "greeting" && sequence[i-1]?.loic.activity !== "greeting")).toHaveLength(1);
  });

  it("skips a distant or turned-away musician", () => {
    for (const { tick } of [village(20), village(3, 0)]) {
      expect(Array.from({ length: 90 }, () => tick().loic.attention).every(value => value === 0)).toBe(true);
    }
  });

  it("does not cue a greeting just because a resident becomes visible", () => {
    const { tick, frame } = village(20);
    const states = Array.from({ length: 140 }, (_, i) => {
      frame.visible = () => i > 50;
      return tick();
    });
    expect(states.some(step => step.loic.activity === "walking")).toBe(true);
    expect(states.some(step => step.loic.activity === "greeting")).toBe(false);
    expect(states.every(step => step.fisherman.activity === "fishing")).toBe(true);
  });

  it("finishes putting down the bottle before adjusting the line", () => {
    const { tick } = village();
    for (let i = 0; i < 465; i++) tick();
    expect(tick().fisherman.fishingPhase).toBe("sip");
    const phases = Array.from({ length: 200 }, () => tick().fisherman.fishingPhase);
    expect(phases.indexOf("replace")).toBeGreaterThan(0);
    expect(phases.indexOf("adjust")).toBeGreaterThan(phases.indexOf("replace"));
    expect(phases.indexOf("wait")).toBeGreaterThan(phases.indexOf("adjust"));
  });

  it("freezes the response on pause, suppresses it at night and respects reduced motion", () => {
    const { tick, frame } = village();
    let start = tick();
    for (let i = 0; i < 80 && start.loic.activity !== "greeting"; i++) start = tick();
    expect(start.loic.activity).toBe("greeting");
    frame.delta = 0;
    for (let i = 0; i < 80; i++) expect(tick().loic).toEqual(start.loic);
    frame.delta = 0.05;
    expect(tick(true).loic.activity).not.toBe("greeting");
    frame.reduced = true;
    expect(tick().breton.activity).toBe("idle");
    frame.reduced = false;
    expect(tick().loic.activity).not.toBe("greeting");
  });
});
