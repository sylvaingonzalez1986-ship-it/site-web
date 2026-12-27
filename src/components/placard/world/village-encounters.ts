import type { VillageLifeFrame } from "./village-life-types";
import { MathUtils } from "three";
import type { createVillageNpcRoutine } from "./village-npc-routine";
import type { NpcPoint, VillageNpcId, VillageNpcRig, VillageNpcRoutineState } from "./village-npc-types";

type Actor = {
  id: VillageNpcId;
  rig: Pick<VillageNpcRig, "object">;
  routine: ReturnType<typeof createVillageNpcRoutine>;
};
const attention = { type: "speech", emphasis: 0.48 } as const;
// Across the open junction a hand wave is readable several paces before passing.
const wavingDistance = 6.25;
export const VILLAGE_WAVE_START = 0.35;

// A quick arrival, a readable hold and a slower release, timed by the shared clock.
function beat(age: number, start: number, peak: number, hold: number, end: number) {
  return MathUtils.smoothstep(age, start, peak) * (1 - MathUtils.smoothstep(age, hold, end));
}

function eyeLevel(actor: Actor): NpcPoint {
  const { x, y, z } = actor.rig.object.position;
  return [x, y + 1.52, z];
}

/** Decide once, before either walker moves. The routine still owns paths, braking and gaze. */
export function createVillageEncounters(actors: readonly Actor[]) {
  const loic = actors.find(actor => actor.id === "loic");
  const breton = actors.find(actor => actor.id === "breton");
  let crossing = false;
  let age = 0, cooldown = 0;
  let separated = true, walking = false;

  function advance(frame: VillageLifeFrame, night: boolean) {
    if (frame.reduced || night) {
      crossing = false;
      walking = false;
      return;
    }
    if (frame.delta <= 0) return;
    age += frame.delta;
    cooldown = Math.max(0, cooldown - frame.delta);
    if (age >= 2.45) crossing = false;
    if (!loic || !breton) return;
    const a = loic.rig.object, b = breton.rig.object;
    const dx = b.position.x - a.position.x, dz = b.position.z - a.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > wavingDistance + 1.5) separated = true;
    if (crossing || !walking || !separated || cooldown > 0 || distance > wavingDistance || distance < 0.1) return;
    const bearing = Math.atan2(dx, dz);
    if (Math.cos(bearing - a.rotation.y) < 0.1 || Math.cos(bearing - b.rotation.y) > -0.1) return;
    if (!frame.visible(a, 2.4) || !frame.visible(b, 2.4)) return;
    crossing = true;
    age = 0;
    cooldown = 18;
    separated = false;
  }

  function update(actor: Actor, frame: VillageLifeFrame): VillageNpcRoutineState {
    const { id, routine } = actor;
    const partner = !crossing ? undefined : id === "loic" ? breton : id === "breton" ? loic : undefined;
    if (!partner) {
      const state = routine.update(frame);
      if (id === "loic") walking = state.pose.activity === "walking";
      return state;
    }
    const state = routine.update(frame, eyeLevel(partner), attention);
    const pose = { ...state.pose, encounterAge: age };
    if (id === "loic") {
      walking = false;
      if (age < VILLAGE_WAVE_START) pose.activity = "observing";
      // Chin up as the palm clears the shoulder, then acknowledge the answer.
      pose.lookPitch += -0.085 * beat(age, 0.26, 0.58, 0.7, 1.05)
        + 0.12 * beat(age, 1.53, 1.73, 1.78, 2.12);
    } else {
      pose.activity = "observing";
      // One nod. Let the brim lift just before the downbeat.
      pose.lookPitch += -0.07 * beat(age, 0.7, 0.9, 0.95, 1.12)
        + 0.25 * beat(age, 0.98, 1.22, 1.34, 1.8);
    }
    return { ...state, pose };
  }

  return { advance, update };
}
