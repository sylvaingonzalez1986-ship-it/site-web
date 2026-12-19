import type { KqSchoolCrossword, KqSchoolCrosswordEntry } from "../kanab-quest-school-content";

// These three unscored practice grids are public. Keep each lesson and its
// sources intact, but rearrange the crossings for the English spelling.
type Clue = [source: string, word: string, row: number, col: number, direction: KqSchoolCrosswordEntry["direction"], hint: string];
const puzzles: Record<string, Clue[]> = {
  "crossword-plant": [
    ["FLEUR", "Flower", 0, 3, "down", "The plant’s reproductive structure."],
    ["POLLEN", "Pollen", 2, 2, "across", "Tiny grains carried mainly by wind in hemp."],
    ["RACINE", "Root", 4, 7, "down", "Anchors the plant and absorbs water."],
    ["FEUILLE", "Leaf", 4, 9, "down", "Captures light for photosynthesis."],
    ["TRICHOME", "Trichome", 5, 2, "across", "A tiny growth on a plant’s surface, sometimes glandular."],
    ["TERPENE", "Terpene", 5, 2, "down", "Limonene is one of these aromatic compounds."],
    ["GRAINE", "Seed", 9, 1, "across", "The part of hemp commonly sown to grow a new plant."],
    ["TIGE", "Stem", 11, 0, "across", "The main axis supporting leaves and flowers."],
  ],
  "crossword-uses": [
    ["PREUVE", "Evidence", 0, 3, "down", "Information that supports a claim within certain limits."],
    ["SOURCE", "Source", 1, 1, "down", "A document you can consult to verify a claim."],
    ["CHENEVOTTE", "Hurds", 3, 0, "across", "Pieces of the woody stem core used in construction."],
    ["FIBRE", "Fiber", 4, 8, "down", "Strand from the stem that can be spun into yarn."],
    ["PAPIER", "Paper", 5, 5, "down", "A writing surface that can be made from hemp fibers."],
    ["HUILE", "Oil", 5, 7, "across", "Fat pressed from seeds, distinct from a product enriched with CBD."],
    ["CHENEVIS", "Hempseed", 7, 2, "across", "Seed of the hemp plant, written as one word."],
    ["TISSU", "Fabric", 9, 2, "across", "Material made by weaving threads."],
  ],
  "terpenes-crossword": [
    ["TERPENE", "Terpene", 0, 0, "across", "An isoprene-based hydrocarbon such as limonene."],
    ["ESTER", "Ester", 0, 1, "down", "Chemical family of propyl hexanoate, a non-terpene compound."],
    ["ODEUR", "Odor", 1, 9, "down", "What you perceive with your nose, distinct from a measured concentration."],
    ["SEUIL", "Threshold", 2, 1, "across", "The limit of perception measured under defined conditions."],
    ["ISOMERE", "Isomer", 4, 4, "across", "A molecule with the same molecular formula as another but a different arrangement."],
    ["MELANGE", "Mixture", 4, 7, "down", "A combination of substances that may smell different together than apart."],
  ],
};

export function englishCrossword(data: KqSchoolCrossword): KqSchoolCrossword {
  const clues = puzzles[data.id];
  if (!clues) return data;
  let width = 0, height = 0, number = 0, start = "";
  const entries = clues.map(([key, displayAnswer, row, col, direction, clue]) => {
    const source = data.entries.find(entry => entry.answer === key);
    if (!source) throw new Error("Missing crossword entry " + data.id + "/" + key);
    const answer = displayAnswer.toUpperCase();
    width = Math.max(width, col + (direction === "across" ? answer.length : 1));
    height = Math.max(height, row + (direction === "down" ? answer.length : 1));
    const cell = row + ":" + col;
    if (cell !== start) number++;
    start = cell;
    return { number, answer, displayAnswer, row, col, direction, clue, sourceIds: source.sourceIds };
  });
  return { ...data, width, height, entries };
}
