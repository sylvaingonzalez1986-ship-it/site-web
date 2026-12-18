import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KqDryingInventorySummary } from "./KqDryingInventorySummary";
import { KqDryingBalance } from "./KqDryingBalance";

describe("quantités visibles du Séchoir", () => {
  it("announces provisional and confirmed summaries separately without manufacturing free capacity", () => {
    const html = renderToStaticMarkup(createElement(KqDryingInventorySummary, { completeRead: true, installedDryGrams: 1000,
      lines: [{ id: "run:a", phase: "drying", reservedDryGrams: 320, expectedDryGrams: 172 },
        { id: "flower:a", phase: "ready", confirmedDryGrams: 130 },
        { id: "flower:b", phase: "ready" }] }));
    expect(html).toMatch(/172\s*g sec attendu/);
    expect(html).toMatch(/Sous-total · 130\s*g sec confirmé/);
    expect(html).toContain("Réservation relevée · partielle");
    expect(html).toMatch(/Capacité libre : (?:<!-- -->)?Indisponible/);
  });

  it("shows confirmed grams, unknown historical fresh mass and never uses net as reservation", () => {
    const html = renderToStaticMarkup(createElement(KqDryingBalance, {
      lot: { flowerId: "test-lot", varietyName: "Lot témoin", units: 1280, readyAt: "2026-12-17T14:00:00Z" },
      now: Date.parse("2026-12-17T16:00:00Z"), freeUnits: 3000, controlClass: "control", onTransfer: () => undefined,
    }));
    expect(html).toMatch(/Sec net confirmé<\/dt><dd>128\s*g/);
    expect(html).toContain("Frais récolté</dt><dd>Non enregistré");
    expect(html).toContain("Réservé au séchoir</dt><dd>Indisponible");
    expect(html).toContain("Transférer au Stockage");
  });
});
