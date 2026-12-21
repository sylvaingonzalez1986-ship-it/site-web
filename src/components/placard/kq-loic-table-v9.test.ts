import { describe, expect, it } from "vitest";
import { loicDiceProofKey, readLoicTable, recordLoicTableProof, saveLoicTable, startLoicTable } from "../../../public/kanab-quest/arene-v9/loic-session-v1.mjs";

function memory() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
}
const move = { dice:[1, 3, 5, 0], id:0, boost:-1 };

describe("preuve du parcours Loïc à la Table V9", () => {
  it("crédite seulement le profil de l’essai terminé et jamais à cinq étapes", () => {
    const session = memory(), local = memory();
    const run = startLoicTable(session, "débutant", "fixture-0001", 1);
    expect(saveLoicTable(session, run, Array(5).fill(move))).toBe(false);
    for (let i=1;i<=5;i++) expect(saveLoicTable(session, run, Array(i).fill(move))).toBe(true);
    expect(recordLoicTableProof(session, local, "débutant")).toBe(false);
    expect(startLoicTable(session, "débutant", "fixture-0002", 2)).toMatchObject({ id:run.id, moves:Array(5).fill(move) });
    expect(saveLoicTable(session, run, Array(6).fill(move))).toBe(true);
    expect(recordLoicTableProof(session, local, "second-profil")).toBe(false);
    expect(recordLoicTableProof(session, local, "débutant")).toBe(true);
    expect(recordLoicTableProof(session, local, "débutant")).toBe(true);
    expect(local.getItem(loicDiceProofKey("débutant"))).toBe("loic-v9:fixture-0001");
    expect(local.getItem(loicDiceProofKey("second-profil"))).toBeNull();
    expect(saveLoicTable(session, run, Array(6).fill(move))).toBe(false);
  });

  it("préserve la preuve de l’ancienne Table même après un nouvel exercice", () => {
    const session = memory(), local = memory(), owner = "ancien";
    const key = loicDiceProofKey(owner);
    local.setItem(key, "loic-example:preuve-existante");
    const run = startLoicTable(session, owner, "fixture-0003", 3);
    for (let i=1;i<=6;i++) saveLoicTable(session, run, Array(i).fill(move));
    expect(recordLoicTableProof(session, local, owner)).toBe(true);
    expect(local.getItem(key)).toBe("loic-example:preuve-existante");
    startLoicTable(session, owner, "fixture-0004", 4);
    expect(readLoicTable(session)).toMatchObject({ id:"fixture-0004", moves:[] });
    expect(recordLoicTableProof(session, local, owner)).toBe(false);
    expect(local.getItem(key)).toBe("loic-example:preuve-existante");
  });

  it("ne traite ni un geste invalide ni la tentative d’un autre profil comme la suite du parcours", () => {
    const session = memory();
    const run = startLoicTable(session, "a", "fixture-0005", 5);
    expect(saveLoicTable(session, run, [{ ...move, dice:[1, 3, 3, 0] }])).toBe(false);
    expect(saveLoicTable(session, run, [move])).toBe(true);
    expect(saveLoicTable(session, run, [{...move, id:2}, move])).toBe(false);
    startLoicTable(session, "b", "fixture-0006", 6);
    expect(saveLoicTable(session, run, [move, move])).toBe(false);
    expect(readLoicTable(session)).toMatchObject({ owner:"b", moves:[] });
  });
});
