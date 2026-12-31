import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { KqGameState } from "@/lib/kanab-quest-game";
import { startKqGame } from "@/lib/kanab-quest-game";
import { createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseRunSnapshot } from "@/lib/kanab-quest-warehouse";
import { KqIncidentTreatment, KqReserveInputAction } from "./KqIncidentTreatment";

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
  it.each([1, 5])("ne répète pas le lâcher du bac avec une case active sur %i m²", area => {
    const state = startKqGame(31, { careInvestigations: true });
    const reserve = (inputShortcut: boolean) => renderToStaticMarkup(createElement(KqIncidentTreatment, {
      state, zoneId: "zone", disabled: false, loading: false, reserve: null, reserveError: "",
      onLoad() {}, onOpenPbi() {}, inputShortcut,
    }));
    const active = render(area) + reserve(true);
    expect(active.match(/data-bed-care-pbi/g)).toHaveLength(1);
    expect(active).toContain("Intrants sur cette case");
    expect(active).toContain("Intrants du bac");
    const pending = render(area, true) + reserve(false);
    expect(pending.match(/data-bed-care-pbi/g)).toHaveLength(1);
    expect(pending).toContain("Choisir un intrant");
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

describe("Intrants disponibles dans la réserve du bac", () => {
  const inventory = { "CARE-COMPOST-TEA": 20, "CARE-TERRALBA-FRASS-N": 10, "CARE-TERRALBA-EPSOM": 10, "CARE-TERRALBA-K51": 10 };
  const state = startKqGame(31, { warehouse: getKqWarehouseRunSnapshot(createKqWarehouseStarter(), 0, "starter"), careInvestigations: true });
  const control = (code: string, zoneId = "starter", stock = inventory) =>
    renderToStaticMarkup(createElement(KqReserveInputAction, { state, zoneId, code, reserve: { inventory: stock, prices: {}, cashCents: 0 },
      disabled: false, onChoose() {} }));
  it.each(Object.keys(inventory))("affiche Utiliser pour %s en stock et une case cultivée", code => {
    const html = control(code);
    expect(html).toContain(`data-reserve-use="${code}"`);
    expect(html).toContain("Utiliser · 1 charge");
    expect(html).not.toContain('disabled=""');
  });
  it("explique l’absence de case dans un autre bac", () => {
    const html = control("CARE-TERRALBA-EPSOM", "autre-bac");
    expect(html).toContain('disabled=""');
    expect(html).toContain("Aucune case cultivée");
  });
  it.each([5,10])("présente la zone complète de %i m² et le coût exact", area => {
    const base=createKqWarehouseStarter();
    const plan=getKqWarehouseQuote({...base,zones:[{...base.zones[0],width:5,height:area/5}]}).nextState;
    const multi={...startKqGame(31,{warehouse:getKqWarehouseRunSnapshot(plan,0,"starter"),careInvestigations:true}),incidentVersion:1 as const};
    const html=renderToStaticMarkup(createElement(KqReserveInputAction,{state:multi,zoneId:"starter",code:"CARE-TERRALBA-EPSOM",
      reserve:{inventory:{"CARE-TERRALBA-EPSOM":area},prices:{},cashCents:0},disabled:false,onChoose(){}}));
    expect(html).toContain(`Toute la zone · ${area} m²`);
    expect(html).toContain(`${area} charges`);
    expect(html).toMatch(/data-reserve-whole="CARE-TERRALBA-EPSOM"(?![^>]*disabled)[^>]*>/);
    expect(html).toContain("Un carré · 1 m²");
    const insufficient=renderToStaticMarkup(createElement(KqReserveInputAction,{state:multi,zoneId:"starter",code:"CARE-TERRALBA-EPSOM",
      reserve:{inventory:{"CARE-TERRALBA-EPSOM":area-1},prices:{},cashCents:0},disabled:false,onChoose(){}}));
    expect(insufficient).toContain("Stock insuffisant");
    expect(insufficient).toMatch(/data-reserve-whole="CARE-TERRALBA-EPSOM"[^>]*disabled=""/);
  });
  it("ne transforme pas une sélection partielle en application sur toute la zone", () => {
    const base=createKqWarehouseStarter();
    const plan=getKqWarehouseQuote({...base,zones:[{...base.zones[0],width:5,height:1}]}).nextState;
    const multi={...startKqGame(31,{warehouse:getKqWarehouseRunSnapshot(plan,0,"starter"),careInvestigations:true}),incidentVersion:1 as const};
    multi.care!.applications.push({productCode:"CARE-TERRALBA-EPSOM",stageIndex:0,target:{zoneId:"starter",x:0,y:0}});
    const html=renderToStaticMarkup(createElement(KqReserveInputAction,{state:multi,zoneId:"starter",code:"CARE-TERRALBA-EPSOM",
      reserve:{inventory:{"CARE-TERRALBA-EPSOM":10},prices:{},cashCents:0},disabled:false,onChoose(){}}));
    expect(html).toMatch(/data-reserve-whole="CARE-TERRALBA-EPSOM"[^>]*disabled=""/);
    expect(html).toContain("1 case(s) indisponible(s)");
  });
  it("n'autorise pas de charge absente", () => {
    const html = control("CARE-TERRALBA-EPSOM", "starter", { ...inventory, "CARE-TERRALBA-EPSOM": 0 });
    expect(html).toContain('disabled=""');
    expect(html).toContain("Aucune charge disponible");
  });
});
