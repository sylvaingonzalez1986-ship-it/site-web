import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KqPostHarvestReceiptArt, KqPostHarvestRibbon, postHarvestStage } from "./KqPostHarvestRibbon";

describe("post-harvest visual continuity", () => {
  it.each(["overflow","storage","trim","trim-check","curing"] as const)("keeps %s in storage", state => expect(postHarvestStage(state)).toBe("storage"));
  it.each(["jury","queued","duel"] as const)("keeps %s in jury", state => expect(postHarvestStage(state)).toBe("jury"));
  it.each(["ready","empty"] as const)("places %s in commerce", state => expect(postHarvestStage(state)).toBe("commerce"));
  it("uses drying when the lot is still in the dryer", () => expect(postHarvestStage("ready", true)).toBe("drying"));
  it("only identifies the current step, never implies a button or prior completion", () => {
    const html = renderToStaticMarkup(createElement(KqPostHarvestRibbon,{stage:"storage"}));
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toContain('data-postharvest-ribbon="storage"');
    expect(html).not.toContain("<button");
    expect(html.match(/<img/g)).toHaveLength(4);
  });
  it("marks recovered receipts as static", () => {
    expect(renderToStaticMarkup(createElement(KqPostHarvestReceiptArt,{stage:"commerce",replay:true}))).toContain('data-replayed="true"');
    expect(renderToStaticMarkup(createElement(KqPostHarvestReceiptArt,{stage:"commerce"}))).not.toContain("data-replayed");
  });
});
