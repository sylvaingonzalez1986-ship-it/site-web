import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KqBedFlowerContribution } from "./KqBedFlowerContribution";

const base = {zoneId:"bac",area:1,slots:8,favorable:8,active:8,terpenes:6,cannabinoids:4};

describe("apport du bac sur le lot sélectionné", () => {
  it("distingue un relevé absent d'un relevé à zéro", () => {
    expect(renderToStaticMarkup(createElement(KqBedFlowerContribution))).toBe("");
    expect(renderToStaticMarkup(createElement(KqBedFlowerContribution,{profile:{...base,terpenes:0,cannabinoids:0}})))
      .toContain("Aucun bonus sur ce lot.");
  });
  it("ne présente pas les points avant séchage comme le résultat du lot sec", () => {
    const screen = renderToStaticMarkup(createElement(KqBedFlowerContribution,{profile:base}));
    expect(screen).toContain("+6 pts de terpènes · +4 pts de cannabinoïdes");
    expect(screen).toContain("Indices de jeu avant séchage");
    expect(renderToStaticMarkup(createElement(KqBedFlowerContribution,{profile:{...base,cannabinoids:0}})))
      .not.toContain("cannabinoïdes");
  });
});
