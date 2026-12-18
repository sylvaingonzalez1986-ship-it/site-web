import { describe, expect, it } from "vitest";
import { KQ_COMPETITION_CARD_CATALOG as catalog, getKqCompetitionCardAction, playKqCompetitionCard, validateKqCompetitionDeck } from "./kq-competition-cards";
import { KQ_BUDDIES, KQ_SITUATIONS, KQ_STAGES, rollKqDice, startKqGame } from "./kanab-quest-game";

describe("cartes de compétition", () => {
  it("référence les 42 droits historiques sans présenter les archives comme jouables", () => {
    expect(catalog).toHaveLength(42);
    expect(new Set(catalog.map(card => card.id)).size).toBe(42);
    expect(catalog.filter(card => card.status === "archive").map(card => card.id)).toEqual(["BOTTE-001", "BOTTE-007", "BOTTE-008", "BOTTE-009"]);
    expect(catalog.filter(card => card.status === "reserve")).toHaveLength(6);
    expect(catalog.filter(card => card.status !== "archive").every(card => card.stages.length)).toBe(true);
    expect(catalog.filter(card => card.status !== "archive").some(card => /définitivement brûlée/.test(card.tradeoff?.risk ?? ""))).toBe(false);
  });

  it("distingue la protection de Récolte et la relance polyvalente avant le départ", () => {
    expect(catalog.find(card => card.code === "BOTTE-034")?.stages).toEqual(["Récolte"]);
    expect(catalog.find(card => card.code === "BOTTE-006")?.stages).toEqual(KQ_STAGES);
  });

  it.each(catalog.filter(card => card.status !== "archive"))("$id dispose d’une fenêtre et d’un effet moteur", card => {
    const faces: [number, number, number][] = [[1, 2, 3], [1, 1, 1], [4, 4, 2], [6, 6, 6]];
    let verified = false;
    for (const situation of KQ_SITUATIONS.filter(s => card.situationCodes.includes(s.code))) {
      for (const dice of faces) {
        const state = startKqGame(14, { rulesVersion: 2, deckCodes: card.status === "deck" ? [card.id] : [], collectionCodes: [card.id] });
        state.xp = 6;
        state.pressure = 2;
        state.stageIndex = KQ_STAGES.indexOf(situation.stage);
        state.situationCodes[state.stageIndex] = situation.code;
        const prepared: typeof state = card.timing === "after-roll"
          ? { ...state, phase: "rolled", dice, revealedPest: situation.pest ?? null }
          : state;
        if (!getKqCompetitionCardAction(prepared, card.id).allowed) continue;
        const result = playKqCompetitionCard(prepared, card.id);
        expect(result).not.toBe(prepared);
        expect(result.usedCards).toEqual([card.id]);
        expect(result.collectionCodes).toEqual([card.id]);
        verified = true;
        break;
      }
      if (verified) break;
    }
    expect(verified).toBe(true);
  });

  it("contrôle possession, doublon, limite et retrait sans décrémenter le carnet", () => {
    const owned = Object.freeze({ "BOTTE-017": 1, "BOTTE-001": 1, "BOTTE-002": 1 });
    expect(validateKqCompetitionDeck(["BOTTE-017"], owned)).toEqual(["BOTTE-017"]);
    for (const deck of [["BOTTE-017", "BOTTE-017"], ["BOTTE-001"], ["BOTTE-002"], ["BOTTE-006"], Array(11).fill("BOTTE-017")]) {
      expect(() => validateKqCompetitionDeck(deck, owned)).toThrow();
    }
    expect(owned["BOTTE-017"]).toBe(1);
  });

  it("garde Main verte effective, prise d’XP et pas de double effet", () => {
    const card = "BOTTE-017";
    const buddie = KQ_BUDDIES[0];
    const state = startKqGame(14, { rulesVersion: 2, varietyCode: buddie.code, deckCodes: [card], collectionCodes: [card] });
    expect(state.xp).toBe(1 + buddie.advantageLevel);
    const played = playKqCompetitionCard(state, card);
    expect(played.xp).toBe(state.xp - 2);
    expect(state.usedCards).toEqual([]);
    expect(played.collectionCodes).toEqual([card]);
    expect(rollKqDice(played).bonusDie).not.toBeNull();
    expect(rollKqDice(state).bonusDie).toBeNull();
    expect(() => playKqCompetitionCard(played, card)).toThrow("déjà jouée");
    expect(getKqCompetitionCardAction({ ...state, collectionCodes: [] }, card).allowed).toBe(false);
    expect(getKqCompetitionCardAction({ ...state, rulesVersion: 3 }, card).allowed).toBe(false);
  });

  it("exige un diagnostic et une cible compatible dans la réserve", () => {
    const state = startKqGame(10, { rulesVersion: 2, deckCodes: ["BOTTE-004"], collectionCodes: ["BOTTE-004", "BOTTE-002", "BOTTE-022"] });
    state.situationCodes[2] = "SIT-014"; // thrips
    state.stageIndex = 2;
    state.handCodes = ["BOTTE-004"];
    expect(getKqCompetitionCardAction(state, "BOTTE-002").allowed).toBe(false);
    const inspected = playKqCompetitionCard(state, "BOTTE-004");
    const rolled: typeof state = { ...inspected, phase: "rolled", dice: [1, 2, 3] };
    expect(getKqCompetitionCardAction(rolled, "BOTTE-022").allowed).toBe(false);
    expect(playKqCompetitionCard(rolled, "BOTTE-002").dice).toContain(4);
  });
});
