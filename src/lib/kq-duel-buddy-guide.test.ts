import { describe, expect, it } from "vitest";
import engine from "./kq-v8/moteur.mjs";
import profiles from "./kq-v8/profils.json";
import { duelBuddieGuide } from "./kq-duel-buddy-guide";

describe("Buddie signature shown in the shared collection", () => {
  it("uses the canonical duel signature for every published engine profile", () => {
    for (const profile of profiles) {
      const skill = engine.skill[engine.signature(profile.id)]!;
      expect(duelBuddieGuide(profile.buddieCode)).toEqual({ name: skill[0], detail: skill[2] });
    }
  });
  it("never invents a signature for an unrelated or absent Buddie", () => {
    expect(duelBuddieGuide("inconnu")).toBeNull();
  });
});
