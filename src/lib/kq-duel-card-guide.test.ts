import { describe, expect, it } from "vitest";
import { duelCardGuide } from "./kq-duel-card-guide";
import { KQ_ACTIVE_CARDS } from "./kanab-quest-game";
import engine from "./kq-v8/moteur.mjs";

describe("Capitainerie · cartes de duel", () => {
  it("affiche seulement les 24 cartes et les étapes du moteur de duel", () => {
    const stages = engine.stages as [string,number[],string][];
    expect(duelCardGuide.size).toBe(24);
    for(const [stage,ids] of stages) {
      for(const id of ids) {
        const code = `BOTTE-${String(id).padStart(3,"0")}`;
        expect(duelCardGuide.get(code)?.stage, code).toBe(stage);
        expect(duelCardGuide.get(code)?.effect).toBeTruthy();
      }
    }
    expect(duelCardGuide.has("BOTTE-001")).toBe(false);
  });
  it("décrit l'effet réel de la Loupe, sans le confondre avec son bonus de culture", () => {
    expect(KQ_ACTIVE_CARDS.find(card => card.code === "BOTTE-032")?.name).toBe("Loupe à trichomes");
    const loup = engine.C[32][2] as (dice:number[])=>number[]|null;
    expect(loup([3,1,5,0])).toEqual([0,3,0,0]);
    expect(loup([1,3,5,0])).toBeNull();
    expect(engine.unit(1,3)).toContain("0,6");
    expect(duelCardGuide.get("BOTTE-032")?.effect).toContain("0,6 point");
  });
});
