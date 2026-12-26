import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KqPostHarvestActionScene, postHarvestActionArt } from "./KqPostHarvestActionScene";
import { KQ_HARVEST_LOT_ART, KQ_HARVEST_COMMERCE_ART } from "./KqPostHarvestArtwork";
import { KQ_STORAGE_CONTAINER_ARTWORK } from "@/lib/kanab-quest-storage-artwork";

describe("post-harvest prop sequences", () => {
  it.each(["transfer", "placement", "preparation", "sale"] as const)("never makes a preview a receipt (%s)", action => {
    const html = renderToStaticMarkup(createElement(KqPostHarvestActionScene, { action, phase:"preview" }));
    expect(html).toContain('data-action-phase="preview"');
    expect(html).not.toContain("data-postharvest-receipt-art");
    expect(html).not.toContain("Confirmé");
    expect(html).not.toContain("<button");
  });
  it.each(["transfer", "placement", "preparation", "sale"] as const)("reuses reviewed hemp art for %s", action => {
    const html = renderToStaticMarkup(createElement(KqPostHarvestActionScene, { action, phase:"confirmed" }));
    expect(html).toContain(KQ_HARVEST_LOT_ART);
    expect(html).not.toContain("harvest-v2.webp");
    expect(html).not.toContain("commerce-v2.webp");
    if (action === "sale") expect(html).toContain(KQ_HARVEST_COMMERCE_ART);
  });
  it("uses the chosen container artwork, not a generic jar", () => {
    const art = KQ_STORAGE_CONTAINER_ARTWORK["CURTEC-60L"].src;
    expect(postHarvestActionArt("placement", false, art).to).toBe(art);
  });
  it("matches the chosen preparation route without changing the quote", () => {
    expect(postHarvestActionArt("preparation", false).toLabel).toBe("Commerce");
    expect(postHarvestActionArt("preparation", true).toLabel).toBe("Atelier");
  });
  it.each(["confirmed","recovered"] as const)("keeps a sale receipt distinct from preview (%s)", phase => {
    const html = renderToStaticMarkup(createElement(KqPostHarvestActionScene, { action:"sale", phase }));
    expect(html).toContain('data-postharvest-receipt-art="commerce"');
    expect(html).toContain(`data-action-phase="${phase}"`);
  });
  it("does not render a coin reward if no positive payout was supplied", () => {
    const html = renderToStaticMarkup(createElement(KqPostHarvestActionScene,{action:"sale",phase:"confirmed"}));
    expect(html).not.toContain("data-action-coins");
    expect(renderToStaticMarkup(createElement(KqPostHarvestActionScene,{action:"sale",phase:"confirmed",showCoins:true}))).toContain("data-action-coins");
  });
  it("renders a recovered transfer without claiming a new event", () => {
    const html = renderToStaticMarkup(createElement(KqPostHarvestActionScene, {action:"transfer",phase:"recovered"}));
    expect(html).toContain('data-postharvest-receipt-art="storage"');
    expect(html).toContain('data-action-phase="recovered"');
    expect(html).not.toContain('data-action-phase="confirmed"');
  });
});
