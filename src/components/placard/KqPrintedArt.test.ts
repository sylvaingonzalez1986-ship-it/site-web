import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KqPrintedArt } from "./KqPrintedArt";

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
