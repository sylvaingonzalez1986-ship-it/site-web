import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KQ_BUDDIES } from "@/lib/kanab-quest-game";
import { KqCultureRunHeader } from "./KqCultureRunHeader";

const acdc = KQ_BUDDIES.find(buddie => buddie.name === "ACDC")!;
const summary = { title: "ACDC", zoneLabel: "Zone 01 · 1 m²", xp: 6, projectedQuality: 3, pressure: 0 };

describe("KqCultureRunHeader", () => {
  it("uses the variety’s own card and keeps all three live stats visible", () => {
    const html = renderToStaticMarkup(createElement(KqCultureRunHeader, { ...summary, buddie: acdc }));
    expect(html).toContain('aria-label="Voir la fiche de ACDC"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("Zone 01 · 1 m²");
    expect(html).toContain("<dt>XP</dt><dd>6</dd>");
    expect(html).toContain("<dt>Qualité estimée</dt><dd>3 <small>pts</small></dd>");
    expect(html).toContain("<dt>Pression</dt><dd>0<small> / 4</small></dd>");
  });

  it("does not invent a thumbnail for a group or show unreliable XP as a number", () => {
    const html = renderToStaticMarkup(createElement(KqCultureRunHeader, { ...summary, title: "Ma campagne", xp: null, pressure: 3 }));
    expect(html).not.toContain("data-culture-variety-thumbnail");
    expect(html).toContain("À vérifier");
    expect(html).toContain('data-pressure="high"');
    expect(html).not.toContain("Recommencer");
  });
});
