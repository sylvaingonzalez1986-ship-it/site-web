import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WarehouseModules, type KqWarehouseModule } from "./KqWarehousePilotage";

const render = (active: KqWarehouseModule = "production", disabled = false) => renderToStaticMarkup(
  createElement(WarehouseModules, { id: "warehouse", active, disabled, onOpen: () => undefined }),
);

describe("menu de pilotage sur mobile", () => {
  it("affiche les cinq vues de travail sans les activités de l’après-récolte", () => {
    const html = render("irrigation");
    const picker = html.match(/<select[^>]*data-warehouse-module-select[^>]*>.*?<\/select>/)?.[0];
    expect(picker).toBeDefined();
    expect(picker?.match(/<option/g)).toHaveLength(5);
    expect(picker).toContain('value="irrigation" selected=""');
    expect(picker).not.toMatch(/value="(?:storage|drying|processing)"/);
    expect(html).toContain('data-warehouse-module="storage"');
  });
  it("donne un chemin de retour depuis un accès direct au séchoir", () => {
    const html = render("drying");
    expect(html).toContain("Revenir au pilotage");
    expect(html).not.toContain("data-warehouse-module-select");
    expect(html).toContain('data-warehouse-module="drying"');
  });
  it("bloque le menu lorsque le plan n’est pas navigable", () => {
    expect(render("production", true)).toMatch(/<select[^>]*disabled=""[^>]*data-warehouse-module-select/);
  });
});
