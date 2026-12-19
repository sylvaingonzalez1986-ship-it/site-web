import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { files } from "./files";
import core from "./en/core.json";
import { identity, makeTranslator, preferredLanguage, type Messages } from "./language";
import { searchKqFieldGuide } from "../kanab-quest-care-guide";
import { guideSelector } from "./surface";

const packs = Object.values(files).map(name =>
  JSON.parse(readFileSync("public/placard/i18n/" + name + ".json", "utf8")) as Messages);
const english = makeTranslator(...packs, core);

describe("Kanab Quest · FR / EN", () => {
  it("uses a manual choice before a regional browser language", () => {
    expect(preferredLanguage("fr", ["en-GB"])).toBe("fr");
    expect(preferredLanguage("en", ["fr-FR"])).toBe("en");
    expect(preferredLanguage(null, ["es", "en-US", "fr"])).toBe("en");
    expect(preferredLanguage("unknown", ["fr-CA", "en"])).toBe("fr");
    expect(preferredLanguage(null, [])).toBe("fr");
  });
  it("keeps all interpolation parameters in the shipped dictionaries", () => {
    const tokens = (s: string) => [...s.matchAll(/\{\d+\}|\{\{\w+\}\}/g)].map(m => m[0]).sort().join();
    const seen = new Set<string>();
    const invalid = [];
    for (const pack of [core, ...packs]) for (const [source, target] of Object.entries(pack)) {
      if (!target.trim() || tokens(source) !== tokens(target) || seen.has(source)) invalid.push(source);
      seen.add(source);
    }
    expect(invalid).toEqual([]);
  });
  it("retains the brand, cannabinoid names and decoded JSX text throughout the catalog", () => {
    const terms = (s: string) => [...new Set(s.match(/(?<![A-Z])(?:CBD[AVP]?|CBG[A]?|THC[VAP]?|CBN|NPK)(?![A-Za-z])/g))].sort().join();
    const invalid = [];
    for (const pack of [core, ...packs]) for (const [source, target] of Object.entries(pack)) {
      // Some French source notes join acronyms directly to words or ratios.
      const lostBrand = source.includes("Botte du Chanvrier") && !target.includes("Botte du Chanvrier");
      if (lostBrand || /&(?:amp|nbsp|quot|apos);|�/.test(source + target) || terms(source) !== terms(target)) invalid.push(source);
    }
    expect(invalid).toEqual([]);
  });
  it("preserves names, strains and quantities in every story with named fields", () => {
    const fields: Record<string, string> = {
      player: "Eau", playerAtelier: "l’atelier d’Eau", playerQuartier: "le quartier d’Eau",
      playerIntro: "Moi, c’est Eau. ", variety: "Golden Test", stage: "Floraison",
      problem: "Chaleur", harvestGrams: "51,2",
    };
    const invalid = [];
    for (const pack of packs) for (const key of Object.keys(pack)) {
      if (!key.includes("{{")) continue;
      const source = key.replace(/\{\{(\w+)\}\}/g, (_, name: string) => fields[name] ?? "Eau");
      const result = english(source);
      if (source === result || result.includes("{{") ||
        ["Eau", "Golden Test", "51,2"].some(s => source.includes(s) && !result.includes(s))) invalid.push(key);
    }
    expect(invalid).toEqual([]);
  });
  it("keeps numbers and plural endings in adjacent score, trade and collection labels", () => {
    expect(english("2 fleurs dégustées · 10 points")).toBe("2 flowers tasted · 10 points");
    expect(english("10 € par jour")).toBe("10 € per day");
    expect(english("2 packs disponibles")).toBe("2 packs available");
    expect(english("Ce Buddie sera disponible après avoir utilisé 2 autres Buddies différents.")).toBe("Use 2 other distinct Buddies to unlock this Buddie.");
    expect(english("Le tournoi du fauteuil")).toBe("Hot Seat Tournament");
  });
  it("translates dates in curing messages without shifting the Paris clock", () => {
    expect(english(" · toi")).toBe(" · you");
    expect(english("samedi 19 décembre")).toBe("Saturday, 19 December");
    expect(english("14 janvier à 18:25")).toBe("14 January at 18:25");
    expect(english("2 févr. 2027 à 08:15")).toBe("2 Feb 2027 at 08:15");
    expect(english("Affinage automatique : 1 lot rangé, fin le 14 janvier (Paris)."))
      .toBe("Automatic curing · 1 batch stored. Ready on 14 January (Paris time).");
  });
  it("switches the four bed actions and major game paths without touching French", () => {
    const fr = ["Mon bac", "Eau", "Aération", "Habitants", "Nutrition", "Palissage", "Entrepôt", "Duel classé", "Carnet de dégustation", "Encyclopédie"];
    expect(fr.map(identity)).toEqual(fr);
    expect(fr.map(english)).toEqual(["My Grow Bed", "Water", "Aeration", "Soil Life", "Nutrition", "Plant Training", "Warehouse", "Ranked Duel", "Tasting Journal", "Encyclopedia"]);
    expect(english("  Réglages du village ")).toBe("  Village settings ");
    expect(english("Botte du Chanvrier")).toBe("Botte du Chanvrier");
    expect(english("Paillis et couverts : des fonctions à distinguer")).toContain("Mulch");
  });
  it("covers the new grow bed panels and mixed worm populations", () => {
    expect(["Humidité du sol", "Air aux racines", "Galeries des vers", "Activité microbienne", "Besoins"].map(english))
      .toEqual(["Soil moisture", "Root aeration", "Worm burrows", "Microbial activity", "Nutrient needs"]);
    expect(english("+3 pts d’air")).toBe("+3 aeration pts");
    expect(english("3 vers de terre")).toBe("3 earthworms");
    expect(english("1 adulte et 2 jeunes")).toBe("1 adult and 2 juveniles");
  });
  it("preserves values, source punctuation, unknown text and literal dollar signs", () => {
    const t = makeTranslator({ "Stock de {0} : {1}": "In stock: {1} of {0}", "Paillage": "Mulch" });
    expect(t("Stock de Paillage : 2,5 kg")).toBe("In stock: 2,5 kg of Mulch");
    expect(t("Stock de $& : 42 €")).toBe("In stock: 42 € of $&");
    expect(t("Nouvelle variété de Sylvain")).toBe("Nouvelle variété de Sylvain");
    expect(english("12 345,60 €")).toBe("12 345,60 €");
    expect(english("Profil de Eau")).toBe("Profile of Eau");
    expect(english("Le carnet de Eau")).toContain("Eau");
    expect(english("N · P · K · Mg")).toBe("N · P · K · Mg");
  });
  it("keeps player names and strains intact when rendering social stories and translating stages", () => {
    const t = makeTranslator({
      "Eau": "Water", "floraison": "flowering",
      "{{player}}, ta {{variety}} est en {{stage}}.": "{{player}}, your {{variety}} is {{stage}}.",
    });
    expect(t("Eau, ta Eau est en floraison.")).toBe("Eau, your Eau is flowering.");
    expect(english("Eau près de l’établi, avec les bocaux et les sachets de l’atelier.")).toContain("Eau beside");
    expect(english("Un test · ton pseudo inconnu")).toBe("Un test · ton pseudo inconnu");
    expect(english("2 feuilles sous le trait · 5 min de travail")).toBe("2 leaves below line · 5 min work");
  });
  it("keeps all four symptom shortcuts searchable across a switch", () => {
    for (const clue of ["Nervures vertes", "Stries argentées", "Taches blanches", "Feuilles qui tombent"]) {
      const ids = searchKqFieldGuide(clue).map(entry => entry.id);
      expect(ids.length).toBeGreaterThan(0);
      expect(searchKqFieldGuide(english(clue)).map(entry => entry.id)).toEqual(ids);
      expect(searchKqFieldGuide(english(clue), { translate: english }).map(entry => entry.id)).toEqual(ids);
    }
  });
  it("allows translated controls to be located by their original tutorial cues", () => {
    expect(guideSelector('button[aria-label^="Équiper"]')).toBe('button:is([aria-label^="Équiper"],[data-kq-fr-label^="Équiper"])');
    expect(guideSelector("[data-setup-choice]")).toBe("[data-setup-choice]");
  });
});
