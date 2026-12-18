import { BufferGeometry, CylinderGeometry } from "three";
import spec from "./lanterne-quartier.mesh.json";

type XYZ = readonly [number, number, number];
type LanternPaint = "lantern" | "ink" | "gold";

export type LanternBatch = {
  add(geometry: BufferGeometry, paint: LanternPaint, position: XYZ, rotation: XYZ, tone: number): void;
  beam(start: XYZ, end: XYZ, thickness: number, paint: LanternPaint): void;
};

const template = new Map<string, BufferGeometry>();

/** Shape and dimensions are authored in the Blender workshop script. No runtime asset or decoder. */
export function addEstranLantern(batch: LanternBatch, origin: XYZ, { scale = 1, detail = "full", seed = 0 }: {
  scale?: number; detail?: "full" | "simple"; seed?: number;
} = {}) {
  const pos = (x: number, y: number, z: number): XYZ => [origin[0] + x * scale, origin[1] + y * scale, origin[2] + z * scale];
  for (const [profileIndex, { paint, sides, rings }] of spec.profiles.entries()) {
    if (detail === "simple" && profileIndex >= 3) continue;
    for (let i = 1; i < rings.length; i++) {
      const [bottom, low] = rings[i - 1], [top, high] = rings[i];
      const key = `${profileIndex}:${i}`;
      let shape = template.get(key);
      if (!shape) {
        shape = new CylinderGeometry(high, low, top - bottom, sides, 1, false, Math.PI / 4);
        template.set(key, shape);
      }
      const shade = paint === "gold" ? .75 + ((Math.imul(seed | 0, 2654435761) >>> 24) % 8) * .026 : 1;
      batch.add(shape.clone().scale(scale, scale, scale), paint as LanternPaint, pos(0, (top + bottom) / 2, 0), [0, 0, 0], shade);
    }
  }
  for (const [i, [x, y, z, X, Y, Z, width]] of spec.bars.entries()) {
    if (detail === "simple" && i % 4 >= 2) continue;
    batch.beam(pos(x, y, z), pos(X, Y, Z), width * scale, "ink");
  }
}
