import { describe, expect, it } from "vitest";
import { canRetryKqFilPost, parseKqFilRetry } from "./kq-fil-retry";
import type { KqSocialHistoryEntry } from "./kanab-quest-social-types";

const createdAt = "2026-12-07T09:25:14Z";
const post = { action: "publish", filIntegrated: true, platform: "x", createdAt } as KqSocialHistoryEntry;
const id = "879ce7ee-eeb3-4e1d-afd1-e5987716b164";

describe("relance ciblée de la réaction du fil", () => {
  it("n’accepte qu’un identifiant de post sans texte ni action de jeu", () => {
    expect(parseKqFilRetry({ action: "retry-fil-reaction", postId: id })).toBe(id);
    expect(parseKqFilRetry({ action: "retry-fil-reaction", postId: id, text: "un autre post" })).toBeNull();
    expect(parseKqFilRetry({ action: "fil-publish", postId: id })).toBeNull();
    expect(parseKqFilRetry({ action: "retry-fil-reaction", postId: "incorrect" })).toBeNull();
  });
  it("attend que la génération initiale ait eu le temps de finir", () => {
    expect(canRetryKqFilPost(post, Date.parse(createdAt) + 44_999)).toBe(false);
    expect(canRetryKqFilPost(post, Date.parse(createdAt) + 45_000)).toBe(true);
  });
  it("exclut les réponses, les anciennes publications hors fil et les dates invalides", () => {
    expect(canRetryKqFilPost({ ...post, action: "reply" }, Infinity)).toBe(false);
    const now = Date.parse(createdAt) + 60_000;
    expect(canRetryKqFilPost({ ...post, action: "reply" }, now)).toBe(false);
    expect(canRetryKqFilPost({ ...post, filIntegrated: false }, now)).toBe(false);
    expect(canRetryKqFilPost({ ...post, createdAt: "incorrect" }, now)).toBe(false);
  });
});
