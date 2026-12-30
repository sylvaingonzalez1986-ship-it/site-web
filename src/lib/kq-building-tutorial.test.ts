import { describe, expect, it } from "vitest";
import { BUILDING_TUTORIALS, tutorialForLocation } from "./kq-building-tutorial";

describe("L’aide de l’Arène", () => {
  it("guide vers les trois actions directes sans exiger d’engager un duel", () => {
    expect(tutorialForLocation({ view: "competition" })).toBe("competition");
    const { moves } = BUILDING_TUTORIALS.competition;
    expect(moves.map(move => move.target)).toEqual([
      "[data-arena-other-modes]",
      "[data-arena-station=competition-table]",
      "[data-arena-station=competition-board]",
    ]);
    expect(moves[1].tip).toContain("Quand le classé est ouvert");
    expect(moves[2].result).toContain("sans t’inscrire");
  });

  it("garde la Bibliothèque, l’aide de l’exploitation et le jury séparés", () => {
    expect(tutorialForLocation({ view: "school", school: "learn" })).toBe("encyclopedia");
    expect(tutorialForLocation({ view: "game" })).toBe("culture");
    expect(tutorialForLocation({ view: "arena" })).toBe("arena");
  });
});
