import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { KqGameState } from "@/lib/kanab-quest-game";
import { KqIncidentTreatment } from "./KqIncidentTreatment";

function render(area: number, pending = false, inBed = true) {
  const sector = { zoneId: "zone", x: 0, y: area > 1 ? 1 : 0 };
  const state = {
    warehouse: { activeAreaM2: area },
    incidentView: { pendingSectors: pending ? [sector] : [] },
  } as unknown as KqGameState;
  return renderToStaticMarkup(createElement(KqIncidentTreatment, {
    state, sector, target: "Case observée", disabled: false,
    loading: false, reserve: null, reserveError: "", onLoad() {},
    onOpenPbi: inBed ? () => {} : undefined, onApply: async () => {},
  }));
}

describe("Choix du soin dans Mon bac", () => {
  it("donne un seul accès aux lâchers sur 1 m² et conserve les intrants", () => {
    const html = render(1);
    expect(html).toContain("data-bed-care-pbi");
    expect(html).toContain('data-incident-category="input"');
    expect(html).not.toContain('data-incident-category="pbi"');
  });
  it("garde le ciblage exact d’une case en arrière de la coupe", () => {
    const html = render(5);
    expect(html).toContain("data-bed-care-pbi");
    expect(html).toContain('data-incident-category="pbi"');
  });
  it("attend le bilan sur une case qui a déjà reçu un soin", () => {
    const html = render(5, true);
    expect(html).not.toContain("data-bed-care-pbi");
    expect(html).toContain("Soin en cours");
  });
  it("laisse le choix classique aux contextes sans coupe", () => {
    const html = render(1, false, false);
    expect(html).not.toContain("data-bed-care-pbi");
    expect(html).toContain('data-incident-category="pbi"');
  });
});
