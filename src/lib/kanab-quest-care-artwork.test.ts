import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { getKqCareProductArtwork } from "./kanab-quest-care-artwork";
import { getKqWarehouseInputPack, KQ_WAREHOUSE_PREPARATION_CATALOG } from "./kanab-quest-warehouse-preparations";

describe("conditionnements illustrés du bac", () => {
  it("uses a distinct local WebP or vector for every consumable with a conditionnement", async () => {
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
      if (art.src.endsWith(".svg")) expect(file.toString(), code).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
      else expect(file.subarray(8, 12).toString(), code).toBe("WEBP");
      expect(file.byteLength, code).toBeLessThan(80000);
    }
  });
  it.each([
    ["CARE-APHIDIUS", "momie"], ["CARE-PHYTOSEIULUS", "acarien"],
    ["CARE-COCCINELLA", "larve"], ["CARE-STRATIOLAELAPS", "acarien"],
  ])("labels %s as a naturalist close-up, not a package", (code, subject) => {
    const art = getKqCareProductArtwork(code);
    expect(art?.alt).toContain(subject);
    expect(art?.packshot).toBeUndefined();
  });
  it.each([
    ["RI1", "Sachet de 1 g"], ["LC1", "1 kg · LC1"], ["FRASS-N", "100 g"], ["EPSOM", "100 g"], ["K51", "100 g"], ["GUANO-P", "2 kg"],
  ])("labels %s as material, not packaging", (sku, format) => {
    const code = `CARE-TERRALBA-${sku}`;
    const art = getKqCareProductArtwork(code);
    expect(art?.materialSample).toBe(true);
    expect(JSON.stringify([art,getKqWarehouseInputPack(code)])).not.toMatch(/terralba/i);
    expect(art?.packshot).toBeUndefined();
    expect(art?.alt).toMatch(/^Échantillon illustré/);
    expect(getKqWarehouseInputPack(code)?.format).toBe(format);
  });
  it.each([
    ["CARE-ORGANIC-FEED", "biobizz-bio-grow-500-v1", "500 mL"],
    ["CARE-SEAWEED", "biobizz-alg-a-mic-500-v1", "500 mL"],
    ["WAREHOUSE-NUTRITION-BASE", "terra-aquatica-novamax-grow-500-v1", "500 mL"],
    ["WAREHOUSE-NUTRITION-SUPPLEMENT", "biobizz-calmag-250-v1", "250 mL"],
  ])("associe %s au flacon exact avec son format", async (code, filename, format) => {
    const art = getKqCareProductArtwork(code)!;
    expect(art.src).toBe(`/placard/inputs-v1/${filename}.webp`);
    expect(art.packshot).toBe(true);
    expect(art.alt).toContain(format);
    expect(getKqWarehouseInputPack(code)?.format).toContain(format);
    const file = await readFile(new URL(`../../public${art.src}`, import.meta.url));
    expect(file.subarray(8, 12).toString()).toBe("WEBP");
    expect(file.byteLength).toBeLessThan(35000);
  });
});
