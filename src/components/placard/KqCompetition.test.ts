import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KqCompetition } from "./KqCompetition";

describe("Direct arena menu", () => {
  it("opens the five playable destinations and guided training without a lobby or decorative scene", () => {
    const html = renderToStaticMarkup(createElement(KqCompetition, {}));
    expect(html).toContain('data-loic-arena-modes="true"');
    for (const label of ["Partie du jour", "Classement des duels", "Mes cartes", "Duel à deux", "Entraînement", "Entraînement guidé avec Loïc"]) expect(html).toContain(label);
    expect(html).toContain('data-sylvain-target="arena-table"');
    expect(html).toContain('data-sylvain-target="arena-board"');
    expect(html).toContain('data-arena-training="true"');
    for (const art of ["daily", "ranking", "duel", "training", "guide"]) {
      expect(html).toContain(`/placard/ui/competition/menu-v1/${art}.webp`);
    }
    expect(html).toContain("tcg-card-back-sylvain-v2.webp");
    expect(html).not.toContain("menu-v1/cards.webp");
    expect(html).not.toContain('data-arena-hall');
    expect(html).not.toContain('data-arena-table-art');
    expect(html).not.toContain('<canvas');
    expect(html).not.toContain("Retour à l’intérieur");
  });
  it("preserves the direct standings shortcut", () => {
    const html = renderToStaticMarkup(createElement(KqCompetition, { initialTab: "duels" }));
    expect(html).toContain('data-loic-arena-board="true"');
    expect(html).toContain('/kanab-quest/arene-v9/index.html?vue=classement');
    expect(html).not.toContain('data-loic-arena-modes');
  });
});
