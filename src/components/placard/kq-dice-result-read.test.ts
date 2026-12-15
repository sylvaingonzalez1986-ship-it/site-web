import { describe, expect, it } from "vitest";
import { hasReadKqDiceResult, KQ_DICE_RESULTS_READ_PREFIX, saveReadKqDiceResult } from "./kq-dice-result-read";

function memory() {
  const records = new Map<string, string>();
  return { getItem: (key: string) => records.get(key) ?? null, setItem: (key: string, value: string) => { records.set(key, value); } };
}

describe("relecture d’un lancer", () => {
  it("mémorise le résultat fermé, pas le prochain résultat ni celui d’un autre lot", () => {
    const storage = memory();
    expect(hasReadKqDiceResult(storage, "lot-1:growth")).toBe(false);
    saveReadKqDiceResult(storage, "lot-1:growth");
    expect(hasReadKqDiceResult({ ...storage }, "lot-1:growth")).toBe(true);
    expect(hasReadKqDiceResult(storage, "lot-1:flowering")).toBe(false);
    expect(hasReadKqDiceResult(storage, "lot-2:growth")).toBe(false);
  });

  it("ignore une valeur illisible et ne perd pas le résultat d’un lot plus ancien", () => {
    const storage = memory();
    storage.setItem(KQ_DICE_RESULTS_READ_PREFIX + "lot-0:growth", "{illisible");
    expect(hasReadKqDiceResult(storage, "lot-0:growth")).toBe(false);
    for (let i = 0; i < 136; i++) saveReadKqDiceResult(storage, `lot-${i}:growth`);
    saveReadKqDiceResult(storage, "lot-135:growth");
    expect(hasReadKqDiceResult(storage, "lot-0:growth")).toBe(true);
    expect(hasReadKqDiceResult(storage, "lot-135:growth")).toBe(true);
  });
});
