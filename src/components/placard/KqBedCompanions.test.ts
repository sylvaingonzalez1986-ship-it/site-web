import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { KqBedCompanion } from "@/lib/kq-bed-companions";
import { KqBedCompanions } from "./KqBedCompanions";

function render(biomass: number, water: number | null, stage: KqBedCompanion["stage"] = "growing") {
  return renderToStaticMarkup(createElement(KqBedCompanions, {
    bed: {
      area: 1, volumeMl: 250000, revision: 1, cycles: 0, covered: true, springtails: false, careDue: false,
      feedReadyAt: null, reserve: 2, companions: [{ id: "p", species: "basil", container: "pot", position: 0,
        stage, biomass, water, cover: 80, roots: 0, flowers: 0, plantedAt: "2026-12-01" }],
    },
    zoneId: "bac", options: { potCents: 0, prices: {} }, cash: 0, disabled: false, choose: vi.fn(),
  }));
}

it("explains the independent biomass and pot water limits at the controls", () => {
  const below = render(34, 64);
  expect(below).toContain("Biomasse 34/100 · taille possible dès 35.");
  expect(below).toContain("Couvert : 80/100");
  expect(below).toMatch(/aria-describedby="[^"]+-prune-p" disabled="">Tailler/);
  expect(below).toMatch(/aria-describedby="[^"]+-water-p">Arroser le pot/);
  const at = render(35, 65);
  expect(at).toContain("Arrosage possible sous 65/100");
  expect(at).toMatch(/aria-describedby="[^"]+-prune-p">Tailler/);
  expect(at).toMatch(/aria-describedby="[^"]+-water-p" disabled="">Arroser le pot/);
  expect(render(35, null)).toContain("Arrosage indisponible sans relevé");
});

it("offers removal alone for a senescent companion", () => {
  const html = render(35, 64, "senescent");
  expect(html).toContain("retire la plante pour libérer le pot");
  expect(html).toContain(">Retirer</button>");
  expect(html).not.toMatch(/Arroser le pot|Tailler|taille possible|Arrosage possible/);
});
