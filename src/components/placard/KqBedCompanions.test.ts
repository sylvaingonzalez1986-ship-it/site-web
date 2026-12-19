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

it("pairs the stage portrait with three independent readings and a location marker", () => {
  const html = render(47, 81, "flowering");
  expect(html).toContain("/placard/bed-companions/v1/basil-flowering.webp");
  expect(html).toContain("left:11.5%");
  expect(html.match(/aria-valuenow="\d+"/g)).toEqual([
    'aria-valuenow="81"', 'aria-valuenow="80"', 'aria-valuenow="47"',
  ]);
  expect(html).toMatch(/aria-expanded="false" aria-controls=/);
  expect(html).toContain("Eau &lt; 65");
});

it("keeps a missing reading distinct from an empty pot", () => {
  const missing = render(12, null), dry = render(12, 0);
  expect(missing.match(/role="meter"/g)).toHaveLength(2);
  expect(missing).toContain("Eau non relevée");
  expect(dry.match(/role="meter"/g)).toHaveLength(3);
  expect(dry).toContain('aria-valuenow="0"');
  expect(dry).toContain("Biomasse ≥ 35");
});

it("shows a single confirmation beside the targeted plant even for matching species", () => {
  const companion = (id: string, position: number, x: number): KqBedCompanion => ({
    id, position, placement: { x, layer: 0 }, species: "white-clover", container: "bed",
    stage: "seedling", biomass: 12, water: 81, cover: 12, roots: 8, flowers: 0, plantedAt: "2026-12-19",
  });
  const html = renderToStaticMarkup(createElement(KqBedCompanions, {
    bed: {
      area: 1, volumeMl: 250000, revision: 1, cycles: 0, covered: true, springtails: false, careDue: false,
      feedReadyAt: null, reserve: 2, companions: [companion("a",0,150), companion("b",1,430)],
    },
    zoneId: "bac", options: { potCents: 0, prices: { "white-clover": 250 } }, cash: 500, disabled: true,
    choose: vi.fn(), pendingId: "a", confirmation: createElement("span", null, "Confirm-a"),
  }));
  expect(html.match(/Confirm-a/g)).toHaveLength(1);
  expect(html).toMatch(/data-bed-companion="a".+left:15%.+Confirm-a<\/span><\/li><li data-bed-companion="b".+left:43%/);
  expect(html).toContain("Couper et laisser");
  expect(html).not.toContain("white-clover-seedling.webp");
  expect(html).not.toContain("Pot séparé");
});
