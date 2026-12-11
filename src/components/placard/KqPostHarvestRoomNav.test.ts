import { draftKqDryerAppliance } from "@/lib/kq-dryer-installation";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { KqFarmRoomSwitch } from "./KqFarmRoomSwitch";
import { KqPostHarvestRoomNav } from "./KqPostHarvestRoomNav";
import { KqWarehousePostHarvest } from "./KqWarehousePostHarvest";
import { createKqWarehouseStarter } from "@/lib/kanab-quest-warehouse";

const basic = createKqWarehouseStarter();
const allProps = { state: basic, disabled: false, onPlaceDevice: vi.fn(), onEditZone: vi.fn(),
  onUpgradeZone: vi.fn(), onMoveDryerObject: vi.fn(), onSetStorageClimate: vi.fn(), onSetDryingClimate: vi.fn(), roomControls: true };
const room = (kind: "drying" | "storage", view: "room" | "shop") =>
  renderToStaticMarkup(createElement(KqWarehousePostHarvest, { ...allProps, kind, view }));

describe("dedicated post-harvest shops", () => {
  it.each(["warehouse", "drying", "storage"] as const)("marks exactly one active farm room: %s", current => {
    const html = renderToStaticMarkup(createElement(KqFarmRoomSwitch, { current }));
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain(`aria-current="page" data-farm-room="${current}"`);
    for (const [id, section] of [["warehouse",""], ["drying","&amp;section=drying"], ["storage","&amp;section=storage"]]) {
      if (id !== current) expect(html).toContain(`href="/arene/placard?view=workshop${section}" data-farm-room="${id}"`);
    }
  });

  it("only offers an extension inside the dryer, with the exact next cost and no second draft", () => {
    const state = { ...basic, postHarvestLayout: 1 as const, dryerBays: 1 };
    const installedState = { ...basic, postHarvestLayout: 1 as const };
    const html = renderToStaticMarkup(createElement(KqWarehousePostHarvest, { ...allProps, state, installedState, kind: "drying", onExpandDryer: vi.fn(), view:"room" }));
    expect(html).toContain("120 m²");
    expect(html).toContain("Extension au devis");
    expect(html).toMatch(/disabled="">Agrandir de 20 m²/);
    expect(room("storage","room")).not.toContain("data-dryer-extension");
    expect(room("drying","shop")).not.toContain("data-dryer-extension");
  });
  it.each([["drying","Séchoir", "Mon séchoir"], ["storage","Stockage", "Mes lots"]] as const)("gives %s its own navigation and controlled panels", (kind, location, back) => {
    const html = renderToStaticMarkup(createElement(KqPostHarvestRoomNav, { kind, shop: true, controlsId: "test", onChange: vi.fn() }));
    if (kind === "storage") expect(html).toContain(`Boutique du ${location}`);
    if (kind === "drying") {
      expect(html).toContain("Retour au séchoir");
      expect(html.match(/<button/g)).toHaveLength(1);
      expect(html).toContain('aria-controls="test-room"');
    } else {
      expect(html).toContain(back);
      expect(html).toContain('aria-pressed="true" aria-controls="test-shop"');
      expect(html).toContain('aria-pressed="false" aria-controls="test-room"');
    }
  });
  it("only offers compatible supports in the dryer and keeps the climate controls out of the store", () => {
    const store = room("drying", "shop");
    expect(store.match(/data-post-harvest-device=/g)).toHaveLength(3);
    expect(store).toContain("Filet suspendu");
    expect(store).toContain("Claies grande capacité");
    expect(store).not.toContain("LP-SUPER-1L");
    expect(store).not.toContain("data-drying-control");
    expect(room("drying", "room")).toContain("data-drying-control");
    expect(room("drying", "room")).not.toContain("data-post-harvest-device=");
  });
  it("lists only the new appliances under Séchoir and explains why temperature is locked without a heater", () => {
    const store = room("drying", "shop");
    expect(store.match(/data-drying-appliance-product=/g)).toHaveLength(5);
    expect(room("storage", "shop")).not.toContain("data-drying-appliance-product=");
    expect(store).toContain("Prima Klima PK125-TC");
    const plan = draftKqDryerAppliance(basic, "KQ-DRY-FAN", "fan")!;
    const management = renderToStaticMarkup(createElement(KqWarehousePostHarvest, { ...allProps, state: plan, kind: "drying", view: "room" }));
    expect(management).toContain('data-drying-appliance-installed="KQ-DRY-FAN"');
    expect(management).toMatch(/data-drying-thermostat="true"[^>]*disabled=""/);
    expect(management).toMatch(/data-drying-control="airflow" aria-pressed="true"/);
  });
  it("exposes the airflow map and a move action only in the dryer room", () => {
    const plan = draftKqDryerAppliance(basic, "KQ-DRY-FAN", "fan-preview")!;
    const make = (view: "room" | "shop") => renderToStaticMarkup(createElement(KqWarehousePostHarvest, { ...allProps, state: plan, kind:"drying",view }));
    expect(make("room")).toContain("Plan du séchoir");
    expect(make("room")).toContain('data-dryer-fitting="KQ-DRY-FAN"');
    expect(make("room")).toContain('data-dryer-cell="still"');
    expect(make("room")).toMatch(/<details class="[^"]+" data-dryer-climate-details="true"/);
    expect(room("drying","room")).toContain("Plan du séchoir");
    expect(make("room")).toContain("Déplacer le ventilateur");
    expect(make("room")).toContain("data-dryer-fan-handle");
    expect(make("room")).not.toContain("Emplacement : Ventilateur");
    expect(make("shop")).not.toContain("Plan du séchoir");
  });
  it("distinguishes the circulation reach from the switched extraction mark", () => {
    const fan = draftKqDryerAppliance(basic, "KQ-DRY-FAN", "fan")!;
    const both = draftKqDryerAppliance(fan, "KQ-DRY-EXTRACT", "extract")!;
    const render = (state: typeof both) => renderToStaticMarkup(createElement(KqWarehousePostHarvest, { ...allProps, state, kind:"drying", view:"room" }));
    expect(render(fan)).toContain('data-dryer-reach-cell="0:3"');
    expect(render(fan)).not.toContain('data-dryer-flow="extraction"');
    const off = render(both);
    expect(off).toContain('data-dryer-flow="extraction" data-flow-running="false"');
    const on = render({ ...both, dryingClimate: { ...both.dryingClimate!, airflow:false, exhaust:true } });
    expect(on).not.toContain("data-dryer-reach-cell");
    expect(on).toContain('data-dryer-flow="extraction" data-flow-running="true"');
    expect(on).toContain('data-dryer-cell="still"');
  });
  it("puts the move targets on installed objects rather than keeping a separate legend", () => {
    const heat = draftKqDryerAppliance(basic, "KQ-DRY-HEAT-TUBE", "heat-key")!;
    const dryer = draftKqDryerAppliance(heat, "KQ-DRY-DEHU", "dehu-key")!;
    const view = renderToStaticMarkup(createElement(KqWarehousePostHarvest, { ...allProps, state: dryer, kind:"drying", view:"room" }));
    expect(view).toContain('data-dryer-object-handle="heat-key"');
    expect(view).toContain('data-dryer-object-handle="dehu-key"');
    expect(view).toContain('aria-label="Déplacer : Chauffage tubulaire ECOHEAT"');
    expect(view).not.toContain('data-dryer-appliance-key');
  });
  it("shows glanceable values on room disclosures and moves grade comparisons to the dryer shop", () => {
    const plan = draftKqDryerAppliance(basic, "KQ-DRY-FAN", "fan-preview")!;
    const make = (view:"room" | "shop") => renderToStaticMarkup(createElement(KqWarehousePostHarvest, { ...allProps, state: plan, kind:"drying",view }));
    const managing = make("room");
    for (const kind of ["air","climate","extension","equipment"]) expect(managing).toContain(`data-dryer-heading="${kind}"`);
    expect(managing).toContain("18 °C");
    expect(managing).toContain("100 m²");
    expect(managing).not.toContain('data-postharvest-guide="drying"');
    expect(make("shop")).toContain('data-postharvest-guide="drying"');
  });
  it("only draws installed objects on the dryer plan, including model changes", () => {
    const fan = draftKqDryerAppliance(basic, "KQ-DRY-FAN", "fan-owned")!;
    const tube = draftKqDryerAppliance(fan, "KQ-DRY-HEAT-TUBE", "tube-owned")!;
    const draft = draftKqDryerAppliance(tube, "KQ-DRY-DEHU", "dehu-quote")!;
    const replacement = draftKqDryerAppliance(draft, "KQ-DRY-HEAT-BLOWER", "tube-replace")!;
    const render = (state:typeof tube, installedState:typeof tube, view:"room"|"shop" = "room") =>
      renderToStaticMarkup(createElement(KqWarehousePostHarvest, { ...allProps, state, installedState, kind:"drying", view }));
    const current = render(draft, tube);
    expect(current).toContain('data-dryer-machine-drawing="KQ-DRY-FAN"');
    expect(current).toMatch(/data-dryer-fitting="KQ-DRY-HEAT-TUBE" data-dryer-grid="\d+:\d+"/);
    expect(current).not.toContain('data-dryer-fitting="KQ-DRY-DEHU"');
    expect(current).not.toContain('data-drying-appliance-installed="KQ-DRY-DEHU"');
    expect(render(draft, tube, "shop")).toContain("Au devis");
    expect(render(draft, draft)).toContain('data-dryer-fitting="KQ-DRY-DEHU"');
    expect(render(replacement, tube)).not.toContain('data-dryer-fitting="KQ-DRY-HEAT-BLOWER"');
    expect(render(replacement, replacement)).not.toContain('data-dryer-fitting="KQ-DRY-HEAT-TUBE"');
    expect(render(replacement, replacement)).toContain('data-dryer-fitting="KQ-DRY-HEAT-BLOWER"');
  });
  it("keeps install choices in storage shop and installed status in the room", () => {
    const store = room("storage", "shop"), managing = room("storage", "room");
    expect(store.match(/data-post-harvest-device=/g)).toHaveLength(3);
    expect(store.match(/data-storage-climate-card=/g)).toHaveLength(3);
    expect(store).toContain("Bocaux en verre Le Parfait");
    expect(store).toContain("Fûts étanches CurTec");
    expect(store).not.toContain("Filet suspendu");
    expect(managing).toContain("data-storage-climate-current");
    expect(managing).not.toContain("data-storage-climate-card=");
  });
});
