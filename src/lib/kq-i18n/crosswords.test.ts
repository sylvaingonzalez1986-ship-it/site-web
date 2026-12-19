import { describe, expect, it } from "vitest";
import { KQ_SCHOOL_CROSSWORDS } from "../kanab-quest-school-content";
import { TERPENE_CROSSWORD } from "../kanab-quest-school-terpenes-crossword";
import { englishCrossword } from "./crosswords";

describe("English practice crosswords", () => {
  for (const original of [...KQ_SCHOOL_CROSSWORDS, TERPENE_CROSSWORD]) {
    it(original.id + " fits, crosses consistently and preserves lesson references", () => {
      const grid = englishCrossword(original);
      expect(grid).not.toBe(original);
      expect(grid.lessonId).toBe(original.lessonId);
      expect(grid.id).toBe(original.id);
      const sources = (x: typeof grid) => x.entries.map(entry => entry.sourceIds.join(",")).sort();
      expect(sources(grid)).toEqual(sources(original));
      const letters = new Map<string, string>();
      const crossings = new Set<string>();
      for (const word of grid.entries) {
        expect(word.answer).toMatch(/^[A-Z]+$/);
        expect(word.displayAnswer.toUpperCase()).toBe(word.answer);
        [...word.answer].forEach((letter, i) => {
          const y = word.row + (word.direction === "down" ? i : 0);
          const x = word.col + (word.direction === "across" ? i : 0);
          expect(y >= 0 && y < grid.height && x >= 0 && x < grid.width).toBe(true);
          const key = y + ":" + x;
          if (letters.has(key)) {
            expect(letters.get(key)).toBe(letter);
            crossings.add(key);
          }
          letters.set(key, letter);
        });
      }
      expect(crossings.size).toBeGreaterThanOrEqual(grid.entries.length - 1);
    });
  }
});
