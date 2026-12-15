// Presentation only: reading a result never advances the culture or changes XP.
export const KQ_DICE_RESULTS_READ_PREFIX = "kq:dice-result-read:v1:";
type ResultStorage = Pick<Storage, "getItem" | "setItem">;

export function hasReadKqDiceResult(storage: ResultStorage, result: string) {
  try {
    return storage.getItem(KQ_DICE_RESULTS_READ_PREFIX + result) === "1";
  } catch { return false; }
}

export function saveReadKqDiceResult(storage: ResultStorage, result: string) {
  storage.setItem(KQ_DICE_RESULTS_READ_PREFIX + result, "1");
}
