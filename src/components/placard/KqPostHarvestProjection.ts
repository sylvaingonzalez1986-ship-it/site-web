import { CAMERA_HEIGHT, ELEVATION_COS, ELEVATION_SIN, clampCamera, projectRoomPoint, unprojectFloor, type GrowCamera } from "./KqGrowRoomProjection";
import { getGrowRoomShellRegistration } from "./KqGrowRoomShellRegistration";
import type { KqWarehouseDimensions, KqWarehouseServiceZone } from "@/lib/kanab-quest-warehouse";
import type { KqDryerCell } from "@/lib/kq-dryer-plan-placement";

export type RoomFrame = KqWarehouseDimensions & { width: number; height: number; illustrated?: boolean };
export type PlanPoint = { x: number; y: number };

export function turnRoom(yaw: number) {
  const turn = Math.PI * 2;
  const value = (yaw % turn + turn) % turn;
  return Math.min(value, turn - value) < 1e-8 ? 0 : value;
}

/** A bay extends the room along X. The shelves and the grid keep the same metric scale. */
export function postProjection(frame: RoomFrame, camera: GrowCamera) {
  const { columns, rows, width, height } = frame;
  const base = rows === 25 ? 40 : 10;
  const { slab, wallHeight } = getGrowRoomShellRegistration({ width: base, depth: rows });
  // The fallback drawing ends at the grid. The 3D shell extends beyond it.
  const across = frame.illustrated ? Math.hypot(columns, rows) + .55 : Math.hypot((slab.width + 2 * Math.abs(slab.x)) * columns / base, slab.depth + 2 * Math.abs(slab.z));
  const vertical = across * ELEVATION_SIN + Math.max(3.05, 2 * (wallHeight - CAMERA_HEIGHT)) * ELEVATION_COS;
  const scale = Math.min(width / across, height / vertical) * .94 * camera.zoom;
  const point = (column: number, row: number, y = 0) =>
    projectRoomPoint(column - columns / 2, y, row - rows / 2, camera, scale, width, height);
  const floor = (cursor: PlanPoint) => {
    const world = unprojectFloor(cursor.x, cursor.y, camera, scale, width, height);
    return { x: world.x + columns / 2, y: world.z + rows / 2 };
  };
  const cell = (cursor: PlanPoint) => {
    const pos = floor(cursor);
    const x = Math.floor(pos.x), y = Math.floor(pos.y);
    return x >= 0 && x < columns && y >= 0 && y < rows ? { x, y } : null;
  };
  return { point, floor, cell, scale, width, height };
}
export type PostProjection = ReturnType<typeof postProjection>;

/** Rotate and zoom about the ground point between the fingers. */
export function moveCamera(frame: RoomFrame, camera: GrowCamera, from: PlanPoint, to: PlanPoint, factor: number, twist: number) {
  const next = { ...camera, zoom: Math.min(6, Math.max(1, camera.zoom * factor)), yaw: turnRoom((camera.yaw ?? 0) + twist) };
  const before = postProjection(frame, camera).floor(from), after = postProjection(frame, next).floor(to);
  return clampCamera({ ...next, x: camera.x + before.x - after.x, z: camera.z + before.y - after.y },
    { width: frame.columns, depth: frame.rows });
}

export function fixtureCellAt(zone: KqWarehouseServiceZone, candidate?: KqDryerCell | null) {
  return !!candidate && candidate.x >= zone.x && candidate.x < zone.x + zone.width
    && candidate.y >= zone.y && candidate.y < zone.y + zone.height;
}

/** Keep the grabbed part of a multi-cell object under the pointer. */
export function dragRoomFixture(zone: KqWarehouseServiceZone, projection: PostProjection, start: PlanPoint, current: PlanPoint) {
  const a = projection.floor(start), b = projection.floor(current);
  return { x: zone.x + Math.round(b.x - a.x), y: zone.y + Math.round(b.y - a.y) };
}

export function roomSteps(center: KqDryerCell, projection: PostProjection) {
  const origin = projection.point(center.x, center.y);
  return [[-1,0],[1,0],[0,-1],[0,1]].map(([dx,dy]) => {
    const dest = { x: center.x + dx, y: center.y + dy };
    const screen = projection.point(dest.x, dest.y);
    const label = dx ? dx < 0 ? "Colonne précédente" : "Colonne suivante" : dy < 0 ? "Ligne précédente" : "Ligne suivante";
    return { dest, label, angle: Math.atan2(screen.y - origin.y, screen.x - origin.x) };
  });
}

/** When the 3D renderer is unavailable, the head of a fan can project onto
 * the floor behind it. Prefer the visible object to a hidden square. */
export function illustratedFixtureAt(
  p: PlanPoint, projection: PostProjection, zones: readonly KqWarehouseServiceZone[],
  center: (zone: KqWarehouseServiceZone) => PlanPoint,
) {
  const ground = projection.cell(p);
  let nearest: KqWarehouseServiceZone | undefined;
  let distance = 22;
  for (const zone of zones) {
    const pos = center(zone);
    const d = Math.hypot(pos.x - p.x, pos.y - p.y);
    if (d < distance) { nearest = zone; distance = d; }
  }
  if (nearest && distance <= projection.scale * .52) return nearest;
  return zones.find(zone => fixtureCellAt(zone, ground)) ?? nearest;
}
