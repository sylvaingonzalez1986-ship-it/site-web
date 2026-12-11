import { describe, expect, it } from "vitest";
import { KQ_CARE_PROBLEMS } from "./kanab-quest-care";
import { KQ_INCIDENT_RULES } from "./kanab-quest-incidents";
import { searchKqFieldGuide } from "./kanab-quest-care-guide";

describe("Carnet d’enquête", () => {
  it("retrouve les sciarides par les signes au sol sans recommander d’achat", () => {
    const card = searchKqFieldGuide("moucherons larves")[0];
    expect(card.id).toBe("SCIARIDS");
    expect(card.play).toContain("ne traite pas les larves");
    expect(card.play).not.toContain("Stratiolaelaps");
  });

  it("donne un repère, une confusion plausible et une source pour les cas existants", () => {
    const cards = searchKqFieldGuide("");
    // The sciarid case is in the living incident engine, not the legacy care catalogue.
    expect(cards.map(card => card.id).sort()).toEqual([...KQ_CARE_PROBLEMS.map(problem => problem.code), "SCIARIDS"].sort());
    expect(cards.map(card => card.id).sort()).toEqual(Object.keys(KQ_INCIDENT_RULES).sort());
    for (const card of cards) {
      expect(card.signs.length).toBeGreaterThan(20);
      expect(card.distinguish.length).toBeGreaterThan(20);
      expect(card.spread.length).toBeGreaterThan(20);
      expect(card.play.length).toBeGreaterThan(20);
      expect(card.watch.length).toBeGreaterThan(20);
      expect(new URL(card.source.url).protocol).toBe("https:");
      expect(card.source.label.length).toBeGreaterThan(10);
    }
  });

  it("permet de comparer les symptômes sans nom prérempli", () => {
    expect(searchKqFieldGuide("nervures vieilles").map(card => card.id)).toContain("MAGNESIUM");
    expect(searchKqFieldGuide("mes vieilles feuilles ont les nervures vertes").map(card => card.id)).toContain("MAGNESIUM");
    expect(searchKqFieldGuide("nervures anciennes").map(card => card.id)).toContain("MAGNESIUM");
    const stripedLeaves = searchKqFieldGuide("stries argentées").map(card => card.id);
    expect(stripedLeaves).toContain("THRIPS");
    expect(stripedLeaves).toContain("MITES");
    expect(searchKqFieldGuide("tétranyques")).toEqual(searchKqFieldGuide("TETRANYQUES"));
    expect(searchKqFieldGuide("strie argentée")).toEqual(searchKqFieldGuide("stries argentées"));
    expect(searchKqFieldGuide("fil").map(card => card.id)).toEqual(expect.arrayContaining(["MITES", "MILDEW"]));
    expect(searchKqFieldGuide("a de")).toEqual(searchKqFieldGuide(""));
    expect(searchKqFieldGuide("xyz")).toEqual([]);
  });

  it("rend les raccourcis utiles et recherche pendant la frappe", () => {
    expect(searchKqFieldGuide("nervu").map(card => card.id)).toContain("IRON");
    for (const [clue, expected] of [["Taches blanches", "MILDEW"], ["Feuilles qui tombent", "ROOTS"]]) {
      expect(searchKqFieldGuide(clue).map(card => card.id)).toContain(expected);
    }
    expect(searchKqFieldGuide("de", { requireClue: true })).toEqual([]);
  });

  it("ne présente pas les carences comme contagieuses", () => {
    const deficiencies = searchKqFieldGuide("").filter(card => card.family === "Carences");
    expect(deficiencies).toHaveLength(6);
    expect(deficiencies.every(card => card.spread.includes("Ne passe pas d’un plant à l’autre"))).toBe(true);
  });
});
