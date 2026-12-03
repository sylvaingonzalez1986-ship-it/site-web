import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getProductAromas } from "./product-aromas";

const strawnana = {
  id: "product-1784378979737",
  description: "Fraise mûre, banane sucrée, une touche de crème, agrumes et fond végétal.",
  category: "fleurs" as const,
};

describe("les arômes du Marché", () => {
  it("choisit les trois arômes de la fiche et deux pour la carte", () => {
    expect(getProductAromas(strawnana).map(note => note.label)).toEqual(["Fraise", "Banane", "Crème"]);
    expect(getProductAromas(strawnana, 2).map(note => note.label)).toEqual(["Fraise", "Banane"]);
    for (const note of getProductAromas(strawnana, 10)) {
      expect(existsSync(`public/placard/flavors-v1/${note.icon}.webp`)).toBe(true);
    }
  });

  it("ne complète pas un lot inédit, un mélange ou une description modifiée", () => {
    expect(getProductAromas({ ...strawnana, id: "product-1775333841673" })).toEqual([]);
    expect(getProductAromas({ ...strawnana, isPack: true })).toEqual([]);
    expect(getProductAromas({ ...strawnana, category: "huiles" })).toEqual([]);
    expect(getProductAromas({ ...strawnana, description: "Nouveau lot, notes de fraise." }).map(note => note.label)).toEqual(["Fraise"]);
  });

  it("ne reprend ni le nom commercial ni les notes d’un autre lot", () => {
    expect(getProductAromas({ ...strawnana, id: "product-1775333135261", description: "Touche d’orange sanguine et de citron." }).map(note => note.label)).toEqual(["Citron", "Orange sanguine"]);
    expect(getProductAromas({ ...strawnana, id: "product-1773870609046", description: "Pin, agrumes et poivre." }, 10).map(note => note.label)).not.toContain("Pomme");
  });
});
