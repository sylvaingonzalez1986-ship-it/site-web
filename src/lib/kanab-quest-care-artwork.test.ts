import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { getKqCareProductArtwork } from "./kanab-quest-care-artwork";
import { getKqWarehouseInputPack, KQ_WAREHOUSE_PREPARATION_CATALOG } from "./kanab-quest-warehouse-preparations";

describe("conditionnements illustrés du bac", () => {
  it("uses a distinct local WebP for every consumable with a conditionnement", async () => {
    const catalogue = Object.entries(KQ_WAREHOUSE_PREPARATION_CATALOG)
      .filter(([code, item]) => item.kind === "consumable" && getKqWarehouseInputPack(code));
    const images = new Set<string>();
    for (const [code] of catalogue) {
      const art = getKqCareProductArtwork(code);
      expect(art, code).toBeDefined();
      if (!art) throw new Error(`Missing illustrated consumable: ${code}`);
      expect(images.has(art.src), code).toBe(false);
      images.add(art.src);
      const file = await readFile(new URL(`../../public${art.src}`, import.meta.url));
      expect(file.subarray(8, 12).toString(), code).toBe("WEBP");
    }
  });
  it.each([
    ["LC1", "1 kg · LC1"], ["FRASS-N", "100 g"], ["EPSOM", "100 g"], ["K51", "100 g"], ["GUANO-P", "2 kg"],
  ])("labels Terralba %s as material, not packaging", (sku, format) => {
    const code = `CARE-TERRALBA-${sku}`;
    const art = getKqCareProductArtwork(code);
    expect(art?.materialSample).toBe(true);
    expect(art?.packshot).toBeUndefined();
    expect(art?.alt).toMatch(/^Échantillon illustré/);
    expect(getKqWarehouseInputPack(code)?.format).toBe(format);
  });
  it.each([
    ["WAREHOUSE-NUTRITION-BASE", "terra-aquatica-novamax-grow-500-v1", "500 mL"],
    ["WAREHOUSE-NUTRITION-SUPPLEMENT", "biobizz-calmag-250-v1", "250 mL"],
  ])("associe %s au flacon exact avec son format", async (code, filename, format) => {
    const art = getKqCareProductArtwork(code)!;
    expect(art.src).toBe(`/placard/inputs-v1/${filename}.webp`);
    expect(art.alt).toContain(format);
    expect(getKqWarehouseInputPack(code)?.format).toContain(format);
    const file = await readFile(new URL(`../../public${art.src}`, import.meta.url));
    expect(file.subarray(8, 12).toString()).toBe("WEBP");
    expect(file.byteLength).toBeLessThan(35000);
  });
});
