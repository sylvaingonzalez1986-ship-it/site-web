import * as THREE from "three";
import type { ChanvrierAvatarProfile } from "@/lib/arena-chanvrier";
import { createGrowRoomPaths, type GrowPoint } from "@/lib/kanab-quest-grow-room-path";
import type { WarehouseSpatialLayout } from "@/lib/kanab-quest-warehouse-spatial";
import { growRoomGestureDuration, type KqGrowRoomEvent } from "./KqGrowRoomModel";
import { createGrowWorker } from "./kq-grow-worker-model";
import { approachVillageValue, villageAngleDifference, villageApproachSpeed, villageWalkBlend } from "./world/village-character-motion";

type Gesture = KqGrowRoomEvent["gesture"];
type ActorState = "idle" | "walking" | "turning" | "blocked" | Gesture;
type ActorInput = {
  layout: WarehouseSpatialLayout; targetId: string | null; stage: number | null; event?: KqGrowRoomEvent | null;
  profile?: ChanvrierAvatarProfile | null; motion: boolean; visible: boolean; reducedMotion?: boolean; inspectAtRest?: boolean;
};
const speeds = { walk: 1.48, turn: 4.6 };

export function createGrowRoomActor(world: THREE.Group, requestFrame: () => void) {
  let input: ActorInput | null = null;
  let worker: ReturnType<typeof createGrowWorker> | null = null;
  let paths: ReturnType<typeof createGrowRoomPaths> | null = null;
  let layoutKey = "", profileKey = "";
  const seenEvents = new Set<string>();
  let pos: GrowPoint = { x: 0, z: 0 }, yaw = 0, distance = 0, targetYaw = 0, speed = 0;
  let route: GrowPoint[] = [], waypoint = 0, acting: Gesture | null = null, elapsed = 0;
  let workReceipt: KqGrowRoomEvent | null = null, deposited: KqGrowRoomEvent | null = null;
  let lastIdlePose: number | null = null;
  let state: ActorState = "idle", time: number | null = null, walk = 0, poseTime = 0;
  let name = "", blockedUnderFurniture = false, deviceCode: string | undefined;
  let inspectionTimer: ReturnType<typeof setTimeout> | undefined;

  function cancelInspectionTimer() {
    clearTimeout(inspectionTimer);
    inspectionTimer = undefined;
  }

  function update(next: ActorInput) {
    if (next.reducedMotion && next.motion) next = { ...next, motion: false };
    if (!next.motion || !next.visible) lastIdlePose = null;
    const prev = input;
    const look = JSON.stringify(next.profile ?? null);
    if (!worker) {
      worker = createGrowWorker(next.profile ?? undefined, { groundAt: () => 0 });
      world.add(worker.object);
    } else if (profileKey !== look) {
      worker.updateAppearance(next.profile ?? undefined);
    }
    profileKey = look;
    const key = prev?.layout === next.layout ? layoutKey : JSON.stringify([next.layout.width, next.layout.depth,
      next.layout.items.map(i => [i.id, i.name, i.kind, i.x, i.z, i.width, i.depth, i.rotation, i.deviceCode]),
      next.layout.obstacles ?? []]);
    const rebuilt = !paths || key !== layoutKey;
    if (rebuilt) {
      paths = createGrowRoomPaths(next.layout);
      layoutKey = key;
      if (!prev) {
        pos = paths.indoorStart();
        yaw = Math.PI;
      } else {
        // A floor extension preserves cell addresses measured from its back-left corner.
        pos = { x: pos.x + (prev.layout.width - next.layout.width) / 2, z: pos.z + (prev.layout.depth - next.layout.depth) / 2 };
        if (!paths.canWalk(pos, pos)) pos = paths.indoorStart();
      }
    }
    input = next;
    const e = next.event?.zoneId === next.targetId ? next.event : null;
    const eventToken = e ? JSON.stringify([e.zoneId, e.id, e.gesture, e.carePhase]) : "";
    const newEvent = !!e && !seenEvents.has(eventToken);
    const progressingCare = e?.carePhase === "working" && prev?.event?.id === e.id && prev.event.carePhase === "travel";
    const endedCare = !!prev?.event?.carePhase && !e?.carePhase;
    const targetChanged = prev?.targetId !== next.targetId;
    if (rebuilt || targetChanged || newEvent || !next.visible || !next.motion || !next.inspectAtRest) cancelInspectionTimer();
    const redirected = rebuilt || targetChanged || newEvent || endedCare;
    if (redirected) {
      if (targetChanged || newEvent) {
        workReceipt = newEvent ? e : null;
        deposited = null;
      }
      const pickup = newEvent && e?.viaSupply && e.carePhase === "travel" ? paths!.routeToEntry(pos) : null;
      const routeTo = workReceipt?.gesture === "sweep" ? paths!.sweep(pos)
        : next.targetId ? paths!.route(pickup ? next.layout.entry : pos, next.targetId, workReceipt?.target) : null;
      const station = next.layout.items.find(item => item.id === next.targetId);
      name = workReceipt?.gesture === "sweep" ? "l’allée" : station?.name ?? "";
      deviceCode = station?.deviceCode;
      blockedUnderFurniture = !paths!.canWalk(pos, pos);
      if (rebuilt || !progressingCare) {
        route = routeTo ? [...(pickup ?? []), ...routeTo.points] : [];
        waypoint = 0;
        targetYaw = routeTo?.yaw ?? yaw;
      }
      // On redirection, keep the actual feet position and replace the abandoned
      // route. Inspecting a plant is visual. Work gestures follow receipts.
      if (e && newEvent) {
        acting = e.carePhase === "travel" ? null : e.gesture;
        seenEvents.add(eventToken);
        if (seenEvents.size > 32) seenEvents.delete(seenEvents.values().next().value!);
      } else if (targetChanged) {
        acting = next.inspectAtRest || (prev && station?.kind === "culture" && next.stage !== null && next.stage < 5) ? "inspect" : null;
      } else if (endedCare) {
        workReceipt = null;
        deposited = null;
        acting = null;
        route = [];
      }
      elapsed = 0;
      speed = 0;
      state = next.targetId && !routeTo ? "blocked" : "idle";
      const resumedAt = newEvent && e?.viaSupply && e.carePhase === "working" && !progressingCare && route.at(-1);
      if (resumedAt) {
        pos = resumedAt;
        yaw = targetYaw;
        waypoint = route.length;
      }
      if (!routeTo) { walk = 0; worker.pose(distance, 0, null, 0, next.stage); }
    }
    if (!prev || prev.motion !== next.motion || prev.visible !== next.visible) time = null;
    const staticDestination = next.reducedMotion && (e?.viaSupply && e.carePhase === "travel" && paths!.canWalk(next.layout.entry, next.layout.entry)
      ? next.layout.entry : route.at(-1));
    if (staticDestination) {
      pos = { x: staticDestination.x, z: staticDestination.z };
      yaw = targetYaw;
      waypoint = route.length;
      acting = null;
      state = "idle";
      if (workReceipt?.target) deposited = workReceipt;
    }
    worker.object.visible = !blockedUnderFurniture;
    worker.object.position.set(pos.x, 0, pos.z);
    worker.object.rotation.y = yaw;
    // A manual pause freezes the actual limbs, tool and gait. Appearance
    // changes already reapply that pose to the new body in updateAppearance.
    // Redirection invalidates the old gesture, reduced motion uses a still.
    if (!next.motion && (redirected || next.reducedMotion || prev?.reducedMotion)) {
      speed = 0;
      walk = 0;
      const gesture = staticDestination && e?.carePhase !== "travel" ? e?.gesture ?? (next.inspectAtRest ? "inspect" : null) : null;
      worker.pose(distance, 0, gesture, gesture ? .5 : 0, next.stage, deviceCode);
    }
    requestFrame();
  }

  function turn(to: number, dt: number) {
    const diff = villageAngleDifference(to, yaw);
    yaw += approachVillageValue(0, diff, speeds.turn * dt);
    return Math.abs(diff) > speeds.turn * dt + .003;
  }

  function advance(dt: number, event: KqGrowRoomEvent | null | undefined) {
    poseTime += dt;
    while (waypoint < route.length && Math.hypot(route[waypoint].x - pos.x, route[waypoint].z - pos.z) < .001) waypoint++;
    let more = true, activity: Gesture | null = null, phase = 0, step = 0;
    if (waypoint < route.length) {
      const next = route[waypoint], dx = next.x - pos.x, dz = next.z - pos.z, remaining = Math.hypot(dx, dz);
      const heading = Math.atan2(dx, dz);
      if (turn(heading, dt) && Math.abs(villageAngleDifference(heading, yaw)) > .22) {
        state = "turning";
      } else {
        state = "walking";
        const following = route[waypoint + 1];
        const corner = following ? villageAngleDifference(Math.atan2(following.x - next.x, following.z - next.z), heading) : 0;
        const target = !following || Math.abs(corner) > .22 ? Math.min(speeds.walk, Math.sqrt(remaining * 6)) : speeds.walk;
        speed = villageApproachSpeed(speed, target, dt, 3.7, 3);
        step = Math.min(remaining, speed * dt);
        pos.x += dx / remaining * step;
        pos.z += dz / remaining * step;
        distance += step;
      }
    } else if (turn(targetYaw, dt)) { state = "turning"; }
    else if (walk > 0) state = "idle";
    else if (acting) {
      state = acting;
      activity = acting;
      elapsed += dt;
      phase = Math.min(1, elapsed / growRoomGestureDuration(acting));
      if (workReceipt?.gesture === activity && workReceipt.target && phase >= .55) deposited = workReceipt;
      if (phase === 1 && event?.carePhase === "working") {
        elapsed = 0;
      } else if (phase === 1) {
        acting = null;
        state = "idle";
        more = false;
      }
    } else {
      state = "idle";
      more = false;
    }
    if (dt > 0) speed = step / dt;
    walk = villageWalkBlend(walk, speed, dt);
    return { more, activity, phase };
  }

  function tick(now: number) {
    if (!worker || !input || !input.motion || !input.visible || state === "blocked") {
      time = null;
      return false;
    }
    // Advance through each waypoint at walking speed even if the renderer drops
    // frames. The mesh is posed once, after the small simulation steps.
    let remaining = time === null ? 0 : THREE.MathUtils.clamp((now - time) / 1000, 0, 1);
    time = now;
    let progress;
    do {
      const step = Math.min(.18, remaining);
      progress = advance(step, input.event);
      remaining -= step;
    } while (progress.more && remaining > 0);
    const { more, activity, phase } = progress;
    worker.object.position.set(pos.x, 0, pos.z);
    worker.object.rotation.y = yaw;
    // Idle redraws advance only breathing and gaze. Never advance a route or an
    // action by time spent asleep between the room’s occasional redraws.
    if (!more && !activity && lastIdlePose !== null) {
      poseTime += THREE.MathUtils.clamp((now - lastIdlePose) / 1000, 0, .18);
    }
    lastIdlePose = more || activity ? null : now;
    worker.pose(distance, walk, activity, phase, input.stage, deviceCode, poseTime);
    if (!more) {
      time = null;
      // Keep the renderer asleep between visual inspections.
      if (input.inspectAtRest && inspectionTimer === undefined) {
        inspectionTimer = setTimeout(() => {
          inspectionTimer = undefined;
          acting = "inspect";
          elapsed = 0;
          requestFrame();
        }, 6000);
      }
    }
    return more;
  }
  return {
    update, tick, getPose: () => ({ x: pos.x, z: pos.z, yaw, state, deposited, targetId: input?.targetId ?? null, name, personalized: !!input?.profile, visible: !blockedUnderFurniture }),
    dispose: () => {
      cancelInspectionTimer();
      worker?.dispose();
      worker = null;
      input = null;
      paths = null;
    }
  };
}
