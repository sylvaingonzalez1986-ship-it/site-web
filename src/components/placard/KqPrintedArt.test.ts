import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KqPrintedArt, KqEstranArt } from "./KqPrintedArt";
import { KQ_HARVEST_LOT_ART, KQ_HARVEST_COMMERCE_ART } from "./KqPostHarvestArtwork";

describe("Atelier dans le menu du Quartier", () => {
  it("utilise le format compact des autres destinations sans changer les illustrations d’aide", () => {
    const menu = renderToStaticMarkup(createElement(KqPrintedArt, { kind: "help-workshop", variant: "menu" }));
    const help = renderToStaticMarkup(createElement(KqPrintedArt, { kind: "help-workshop" }));
    const reference = renderToStaticMarkup(createElement(KqPrintedArt, { kind: "warehouse", variant: "menu" }));
    const className = (html: string) => html.match(/<span class="([^"]+)/)?.[1];
    expect(className(menu)).toBe(className(reference));
    expect(className(menu)).not.toBe(className(help));
    expect(menu).toContain('/placard/ui/help-workshop-v1.webp');
    expect(menu).toContain('width="112"');
  });
});

describe("Gravures de la version Estran", () => {
  it("grave la silhouette du bac et ses racines sans changer les illustrations hors du jeu", () => {
    for (const [kind, mark] of [["culture", "livingBed"], ["help-care", "rootCare"], ["culture-tab-care", "rootCare"]] as const) {
      const children = createElement(KqPrintedArt, {kind});
      const game = renderToStaticMarkup(createElement(KqEstranArt, null, children));
      expect(game).toContain(`data-kq-emblem="${mark}"`);
      expect(game).not.toContain("<img");
      expect(decodeURIComponent(renderToStaticMarkup(children))).toContain("/placard/ui/");
    }
  });

  it("dessine l’aide du jeu sans requête d’habillage ; conserve le contexte marchand par défaut", () => {
    for (const kind of ["commerce", "warehouse", "help-accounts", "help-culture", "help-time", "help-plan", "mailbox"] as const) {
      const children = createElement(KqPrintedArt, {kind});
      const game = renderToStaticMarkup(createElement(KqEstranArt, null, children));
      expect(game).toContain("data-kq-emblem");
      expect(game).not.toContain("<img");
      expect(decodeURIComponent(renderToStaticMarkup(children))).toContain("/placard/ui/");
    }
  });
});

describe("Illustrations du menu Destinations", () => {
  it.each(["quarter", "harvest", "warehouse", "commerce", "help-workshop", "accounts",
    "staff", "social", "missions", "school", "card-shop", "field-guide", "arena", "harbour-sign"] as const)(
    "utilise le dessin original pour %s même avec le thème Estran", kind => {
      const game = renderToStaticMarkup(createElement(KqEstranArt, null,
        createElement(KqPrintedArt, { kind, variant: "destination" })));
      expect(game).toContain(kind === "harvest" ? KQ_HARVEST_LOT_ART : kind === "commerce" ? KQ_HARVEST_COMMERCE_ART : `/placard/ui/navigation/${kind}-v2.webp`);
      expect(game).toContain('alt=""');
      expect(game).toContain('aria-hidden="true"');
      expect(game).not.toContain("data-kq-emblem");
    });
  it("ne remplace pas l’illustration d’aide de l’Atelier", () => {
    const game = renderToStaticMarkup(createElement(KqEstranArt, null,
      createElement(KqPrintedArt, { kind: "help-workshop" })));
    expect(game).toContain('data-kq-emblem="atelier"');
    expect(game).not.toContain("help-workshop-v2.webp");
  });
});
