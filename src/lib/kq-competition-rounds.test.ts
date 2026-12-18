import { expect, test } from "vitest";
import { competitionRounds } from "./kq-competition-rounds";

test("le critère et le départage sont conservés, les notes et les gagnants changent de perspective", () => {
  const receipt = [
    { label: "Aspect", winner: "opponent", playerScore: 0, opponentScore: 71.4, explanation: "Aspect et vigueur." },
    { label: "Arôme", winner: "player", playerScore: 81.1, opponentScore: 81.1, tieBreak: true },
    { label: "Ancienne manche", winner: "player" },
  ];
  const a = competitionRounds(receipt, true);
  const b = competitionRounds(receipt, false);
  expect(a[0]).toMatchObject({ ownScore: 0, opponentScore: 71.4, won: false, explanation: "Aspect et vigueur." });
  expect(b[0]).toMatchObject({ ownScore: 71.4, opponentScore: 0, won: true, explanation: "Aspect et vigueur." });
  expect(a[1]).toMatchObject({ won: true, tieBreak: true });
  expect(b[1]).toMatchObject({ won: false, tieBreak: true });
  expect(a[2]).toEqual({ label: "Ancienne manche", won: true, tieBreak: false });
  expect(competitionRounds([null], false)[0].won).toBeUndefined();
});
