import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { LotteryCollectionPageState } from "@/types/lottery";
import { AlbumBinder, hasRewardChoice } from "./AlbumBinder";

function chapter(rarity: "common" | "silver", first: number, count: number): LotteryCollectionPageState {
  const slots = Array.from({ length: count }, (_, i) => {
    const cardNumber = first + i;
    const code = `HH2026-${String(cardNumber).padStart(3, "0")}`;
    return {
      cardNumber, slotIndex: i, cardDefinitionId: code, code, rarity, name: "Test " + cardNumber,
      imageUrl: "", description: "", isOwned: i > 0, ownedCount: i === 0 ? 0 : i === 1 ? 3 : 1,
      burnableCount: 0, burnableInstanceIds: [],
    };
  });
  return {
    rarity, pageNumber: rarity === "common" ? 1 : 2, label: rarity, title: rarity,
    totalSlots: count, ownedUnique: count - 1, missingCount: 1, duplicateCopies: 2,
    completionPercent: 100 * (count - 1) / count, isComplete: false, rewardStatus: "locked",
    rewardOptions: [], burnOffer: null, slots, duplicateGroups: [],
  };
}

function render(requestedPage: string) {
  const action = vi.fn();
  const pages = [chapter("common", 20, 13), chapter("silver", 10, 4)];
  const original = structuredClone(pages);
  const html = renderToStaticMarkup(createElement(AlbumBinder, {
    pages, requestedPage, storageKey: "test", onPageChange: action, onRead: action, onClaim: action, onPioneers: action,
  }));
  expect(action).not.toHaveBeenCalled();
  expect(pages).toEqual(original);
  return html;
}

describe("Album binder", () => {
  it("only offers a choice for an unclaimed reward with server options", () => {
    const page = chapter("silver", 10, 4);
    page.rewardStatus = "claimable";
    expect(hasRewardChoice(page)).toBe(false);
    page.rewardOptions.push({
      rewardDefinitionId: "test", code: "test", title: "Test", description: "", kind: "discount_percent",
      imageUrl: "", customPayload: {}, priority: 1, isActive: true,
    });
    expect(hasRewardChoice(page)).toBe(true);
    page.rewardStatus = "claimed";
    expect(hasRewardChoice(page)).toBe(false);
    page.rewardStatus = "locked";
    expect(hasRewardChoice(page)).toBe(false);
  });

  it("keeps all slots and server chapter totals when splitting into leaves", () => {
    const html = render("");
    expect(html.match(/data-album-sheet=/g)).toHaveLength(4);
    expect(html.match(/data-album-slot=/g)).toHaveLength(17);
    expect(html).toContain("12 / 13");
    expect(html).toContain("3 / 4");
    expect(html).toContain("×3");
    expect(html).toContain("Page 1 sur 4");
    expect(html).not.toContain("hh2026-020-scene");
    expect(html).toContain("hh2026-021-scene");
    expect(html).toContain("hh2026-026-scene");
    expect(html).not.toContain("hh2026-032-scene");
  });

  it("resolves incoming rarity links to the correct leaf without loading the other end of the binder", () => {
    const html = render("silver");
    expect(html).toContain("Page 4 sur 4");
    expect(html).toContain("hh2026-011-scene");
    expect(html).not.toContain("hh2026-021-scene");
    expect(render("invalid")).toContain("Page 1 sur 4");
  });
});
