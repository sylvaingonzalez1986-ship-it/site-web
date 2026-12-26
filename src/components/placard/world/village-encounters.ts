import type { VillageLifeFrame } from "./village-life-types";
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
    const pose = { ...state.pose };
    if (id === "loic") {
      walking = false;
      if (age < 0.35) pose.activity = "observing";
    } else {
      pose.activity = "observing";
      if (age > 0.9 && age < 1.65) {
        pose.lookPitch += 0.23 * Math.sin(Math.PI * (age - 0.9) / 0.75) ** 2;
      }
    }
    return { ...state, pose };
  }

  return { advance, update };
}
