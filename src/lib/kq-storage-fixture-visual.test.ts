import { describe, expect, it } from "vitest";
import { getKqStorageFixtureVisual, KQ_STORAGE_FIXTURE_VISUAL } from "./kq-storage-fixture-visual";

describe("Échelle visuelle du rangement", () => {
  it.each(["LP-SUPER-1L", "BROR-JARS-48"])("place les petits bocaux sur des plateaux pour %s", code => {
    const shelf = getKqStorageFixtureVisual(code);
    expect(shelf?.kind).toBe("shelf");
    if (shelf?.kind !== "shelf") throw new Error("Étagère manquante");
    expect(shelf.levels.every(level => level > 0 && level + KQ_STORAGE_FIXTURE_VISUAL.jar.height < shelf.height)).toBe(true);
    expect(shelf.jarsPerLevel * KQ_STORAGE_FIXTURE_VISUAL.jar.diameter).toBeLessThan(shelf.width);
    expect(shelf.width).toBeLessThan(1);
    expect(shelf.depth).toBeLessThan(1);
  });

  it("pose des fûts plus grands à l'intérieur d'une case, sans attribuer de modèle aux autres appareils", () => {
    const drums = getKqStorageFixtureVisual("CURTEC-60L");
    expect(drums?.kind).toBe("drums");
    if (drums?.kind !== "drums") throw new Error("Fûts manquants");
    expect(drums.diameter).toBeGreaterThan(KQ_STORAGE_FIXTURE_VISUAL.jar.diameter);
    expect(drums.height).toBeGreaterThan(3 * KQ_STORAGE_FIXTURE_VISUAL.jar.height);
    expect(drums.centres.every(([x,z]) => Math.max(Math.abs(x),Math.abs(z)) + drums.diameter / 2 <= .5)).toBe(true);
    expect(getKqStorageFixtureVisual("SIM-STORAGE-CLIMATE-01")).toBeNull();
    expect(getKqStorageFixtureVisual("SJ-DRYIT90")).toBeNull();
  });
});
