import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KqIncidentObservationVisual } from "./KqIncidentObservationVisual";

const render = (...symptoms: string[]) => renderToStaticMarkup(createElement(
  KqIncidentObservationVisual, { symptoms, observationId: "identifiant-prive" },
));
const lower = "Des plages claires se dessinent sur les feuilles du bas.";
const old = "Les nervures restent vertes sur le feuillage ancien.";
const young = "Les nervures restent plus vertes sur le feuillage jeune.";
const contrast = "Le réseau de nervures contraste de plus en plus avec les zones claires.";

describe("Loupe de l’examen", () => {
  it("ne complète pas une série partielle, même si le dernier signe est visible", () => {
    const html = render(lower, contrast);
    expect(html).toContain('data-zone="lower"');
    expect(html).toContain(lower);
    expect(html).toContain("Contraste");
    expect(html).not.toContain(contrast);
    expect(html).not.toMatch(/identifiant-prive|nervures vertes|magnésium|magnesium|intrant/i);
  });
  it.each([old, young])("ne déduit aucune position de l’âge du feuillage (%s)", text => {
    expect(render(text)).not.toContain("data-zone");
    expect(render(text)).toContain("Nervures vertes");
  });
  it("ne transforme pas des points en insectes", () => {
    const html = render("De petits points se rassemblent sous certaines feuilles.");
    expect(html).toContain("Points groupés");
    expect(html).not.toMatch(/insecte|puceron|collant/i);
  });
  it("garde un signe inédit tel quel sans lui attribuer de dessin", () => {
    const text = "Une seule feuille du bas paraît différente.";
    const html = render(text, lower, old, young);
    expect(html).toContain(text);
    expect(html).not.toMatch(/data-zone|<svg/);
    expect(html.match(/<button/g)).toHaveLength(4);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(render()).toBe("");
  });
});
