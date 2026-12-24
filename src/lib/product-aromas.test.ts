import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AROMA_GROUPS, getProductAromas, normalizeAromaIds } from "./product-aromas";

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

describe("arômes choisis dans la fiche produit", () => {
  it("affiche les choix dans leur ordre, même sur une nouvelle fiche sans description", () => {
    const product = { ...strawnana, id: "nouveau", description: "", aromaIds: ["agrumes", "bois", "citron-vert"] };
    expect(getProductAromas(product).map(note => note.label)).toEqual(["Agrumes", "Boisé", "Citron vert"]);
    expect(getProductAromas({ ...product, category: "resines" }, 2).map(note => note.icon)).toEqual(["agrumes", "bois"]);
    expect(getProductAromas({ ...product, isPack: true })).toEqual([]);
    expect(getProductAromas({ ...product, category: "accessoires" })).toEqual([]);
  });

  it("permet de masquer les notes d’origine puis de les rétablir", () => {
    expect(getProductAromas({ ...strawnana, aromaIds: [] })).toEqual([]);
    expect(getProductAromas({ ...strawnana, aromaIds: null })).toEqual(getProductAromas(strawnana));
    expect(getProductAromas({ ...strawnana, aromaIds: ["menthe"] })).toEqual([{ icon: "menthe", label: "Menthe" }]);
  });

  it("garde les noms des notes historiques encore présentes quand on complète une fiche", () => {
    const lot = { ...strawnana, id: "product-1787247334187", description: "Biscuit doré et caramel.", aromaIds: ["cookie", "pin"] };
    expect(getProductAromas(lot).map(note => note.label)).toEqual(["Biscuit doré", "Pin"]);
  });

  it("ne construit des chemins que pour les images du catalogue", () => {
    const codes = AROMA_GROUPS.flatMap(([, entries]) => entries.map(([id]) => id));
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(existsSync(`public/placard/flavors-v1/${code}.webp`)).toBe(true);
    expect(normalizeAromaIds(["../x", "agrumes", "agrumes", "constructor", null, "pin", "creme", "miel"])).toEqual(["agrumes", "pin", "creme"]);
    expect(normalizeAromaIds("citron")).toBeUndefined();
  });
});
