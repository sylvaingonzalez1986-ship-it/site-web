import { describe, expect, it } from "vitest";
import { betaNoticeStorageKey, dismissBetaNotice, hasDismissedBetaNotice } from "./arena-beta-notice";
import { getKqBetaGenerationStorageKey, KQ_INITIAL_BETA_GENERATION, KQ_LIVING_BED_BETA_GENERATION, synchronizeKqBetaGeneration } from "./kq-beta-generation";

function storage(initial: [string, string][] = []): Storage {
  const values = new Map(initial);
  return {
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: key => { values.delete(key); },
    clear: () => { values.clear(); },
  };
}

describe("Kanab Quest beta generation", () => {
  it("cleans previous game drafts once, including with unchanged character; doesn't clear receipts/identity/other owners", () => {
    const owner = "owner:test", escaped = encodeURIComponent(owner);
    const local = storage([
      [`kq:loic:stage:${escaped}`,"old"],
      [`chanvrier-editor:v1:${escaped}:draft`,"old profile draft"],
      ["kq:loic:stage:another","untouched"], ["shopping-cart", "untouched"],
      ["notebook:entries", "retained"], ["quarter-character-generation:owner%3Atest","same character"],
    ]);
    const session = storage([[`lcb:warehouse-draft:${escaped}:route`, "old"]]);
    dismissBetaNotice(owner, "beta-old", local, "reset");
    synchronizeKqBetaGeneration(owner, KQ_LIVING_BED_BETA_GENERATION, [local, session]);
    expect(local.getItem(getKqBetaGenerationStorageKey(owner))).toBe(KQ_LIVING_BED_BETA_GENERATION);
    for(const key of [`kq:loic:stage:${escaped}`,`chanvrier-editor:v1:${escaped}:draft`]) expect(local.getItem(key)).toBeNull();
    expect(session.getItem(`lcb:warehouse-draft:${escaped}:route`)).toBeNull();
    expect(local.getItem("kq:loic:stage:another")).toBe("untouched");
    expect(local.getItem("shopping-cart")).toBe("untouched");
    expect(local.getItem("notebook:entries")).toBe("retained");
    expect(local.getItem("quarter-character-generation:owner%3Atest")).toBe("same character");
    expect(local.getItem(betaNoticeStorageKey(owner,"reset"))).toBe("beta-old");
    expect(hasDismissedBetaNotice(owner, KQ_LIVING_BED_BETA_GENERATION, local,"reset")).toBe(false);
    local.setItem(`kq:loic:stage:${escaped}`,"new");
    synchronizeKqBetaGeneration(owner, KQ_LIVING_BED_BETA_GENERATION, [local, session]);
    expect(local.getItem(`kq:loic:stage:${escaped}`)).toBe("new");
  });

  it("does not wipe drafts when no reset happened", () => {
    const store = storage([["kq:loic:stage:owner", "tutorial in progress"]]);
    synchronizeKqBetaGeneration("owner", KQ_INITIAL_BETA_GENERATION, [store]);
    expect(store.getItem("kq:loic:stage:owner")).toBe("tutorial in progress");
  });
});
