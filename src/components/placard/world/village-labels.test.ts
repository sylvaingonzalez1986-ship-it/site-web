import { describe, expect, it } from "vitest";
import { placeVillageLabel, type VillageLabelBounds } from "./village-labels";

describe("placement tactile des enseignes du quartier", () => {
  it("réserve la vraie taille 44 × 44 et l'écart de trois pixels", () => {
    const occupied: VillageLabelBounds[] = [{ left: 0, top: 0, right: 100, bottom: 60 }];
    const sign = placeVillageLabel(50, 20, 44, 44, { width: 375, height: 558 }, occupied);
    expect(sign.placed).toBe(true);
    expect(occupied).toHaveLength(2);
    expect(occupied[1].top >= 63 || occupied[1].left >= 103).toBe(true);
  });

  it("n'insère aucune hitbox concurrente quand la place manque", () => {
    const occupied: VillageLabelBounds[] = [{ left: 0, top: 0, right: 100, bottom: 100 }];
    const before = [...occupied];
    const sign = placeVillageLabel(50, 50, 44, 44, { width: 100, height: 100 }, occupied);
    expect(sign.placed).toBe(false);
    expect(occupied).toEqual(before);
  });

  it("refuse une enseigne plus grande que le viewport", () => {
    const occupied: VillageLabelBounds[] = [];
    expect(placeVillageLabel(10, 10, 600, 44, { width: 375, height: 558 }, occupied).placed).toBe(false);
    expect(occupied).toHaveLength(0);
  });

  it("sur six viewports, les enseignes acceptées restent bornées et séparées", () => {
    for (const [width, height] of [[375,558],[375,667],[390,844],[402,874],[430,932],[844,390]]) {
      const occupied: VillageLabelBounds[] = [{ left: 8, top: 8, right: width - 65, bottom: 148 }, { left: width - 60, top: 8, right: width, bottom: 260 }];
      for (let i = 0; i < 15; i++) {
        const before = occupied.slice();
        const w = i%2 ? 110 : 88, h = 44;
        const sign = placeVillageLabel((i%3)*width/3 + 15, 70 + Math.floor(i/3)*60, w, h, { width, height }, occupied);
        if (!sign.placed) { expect(occupied).toEqual(before); continue; }
        expect(sign.x).toBeGreaterThanOrEqual(3);
        expect(sign.y).toBeGreaterThanOrEqual(3);
        expect(sign.x + w).toBeLessThanOrEqual(width - 3);
        expect(sign.y + h).toBeLessThanOrEqual(height - 3);
        expect(before.every(rect => sign.x+w+3<=rect.left || sign.x>=rect.right+3 || sign.y+h+3<=rect.top || sign.y>=rect.bottom+3)).toBe(true);
      }
    }
  });
});
