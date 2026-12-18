import { describe, expect, it } from "vitest";
import { Box3, Vector3 } from "three";
import { addEstranLantern, type LanternBatch } from "./village-lantern";

function sample(detail: "full" | "simple", seed = 12) {
  const box = new Box3(), p = new Vector3();
  const tones: number[] = [];
  let triangles = 0;
  let bars = 0;
  const batch: LanternBatch = {
    add(geometry, _paint, position, _rotation, tone) {
      expect(geometry.getAttribute("normal").count).toBe(geometry.getAttribute("position").count);
      geometry.computeBoundingBox();
      box.union(geometry.boundingBox!.clone().translate(p.fromArray(position)));
      triangles += (geometry.index?.count ?? geometry.getAttribute("position").count) / 3;
      tones.push(tone);
      // The batching caller owns the instance; disposing it must not affect another lantern.
      geometry.dispose();
    },
    beam() { bars++; },
  };
  addEstranLantern(batch, [5, 2, 8], { detail, seed });
  return { box, bars, triangles, tones };
}

describe("lanterne du quartier", () => {
  it("stays at the original wall anchor and fits within the existing facade detail", () => {
    const { box, bars } = sample("full");
    expect(box.min.y).toBeCloseTo(1.728);
    expect(box.max.y).toBeCloseTo(2.32);
    expect(box.getCenter(new Vector3()).toArray()).toEqual([5, expect.any(Number), 8]);
    expect(box.getSize(new Vector3()).x).toBeLessThan(.45);
    expect(bars).toBe(8);
  });
  it("keeps a deterministic patina and can generate a cheaper distant silhouette", () => {
    const full = sample("full"), simple = sample("simple");
    expect(full.tones).toEqual(sample("full").tones);
    expect(full.tones).not.toEqual(sample("full", 38).tones);
    expect(simple.triangles).toBeLessThan(full.triangles);
    expect(full.triangles).toBeLessThan(400);
  });
});
