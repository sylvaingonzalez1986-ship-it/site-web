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
  expect(html).toContain(">Libérer le pot</button>");
  expect(html).toContain("Emplacement occupé");
  expect(html).toContain("quantité de matière et de nutriments non mesurée");
  expect(html).not.toContain('data-reading="water"');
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
  expect(html).toContain("si le partage est actif");
  expect(html).not.toContain("white-clover-seedling.webp");
  expect(html).not.toContain("Pot séparé");
});

it("montre le partage avant la plantation lorsque le bac suit déjà les prélèvements", () => {
  const z = { n: 0, p: 0, k: 0, mg: 0 };
  const html = renderToStaticMarkup(createElement(KqBedCompanions, {
    bed: {
      area: 1, volumeMl: 250000, revision: 1, cycles: 0, covered: false, springtails: false, careDue: false,
      feedReadyAt: null, reserve: 2, resources: {
        version: 1, legacy: false, opening: z, available: z, slow: z, inputs: z, plant: z, exports: z, companionUptake: z,
        observed: { p: 0, k: 0 }, nextStep: 1, mycoTakenP: 0, savedN: 0, surfaceTakenN: 0, compostSteps: 0,
      },
    },
    zoneId: "bac", options: { potCents: 300, prices: { basil: 500 } }, cash: 900, disabled: false, choose: vi.fn(),
  }));
  expect(html).toMatch(/data-companion-sharing.*partage l’eau et les nutriments du bac.*data-bed-companion-plant/);
  expect(html).not.toContain("si le partage est actif");
});


it("les places en fin de vie restent occupées, le vivant et le résidu sont distincts",()=>{
 const mature:KqBedCompanion={id:"living",species:"thyme",container:"bed",position:1,stage:"flowering",biomass:60,water:70,cover:50,roots:20,flowers:2,plantedAt:"2026-12-01"};
 const deceased:KqBedCompanion={...mature,id:"end",species:"basil",position:0,stage:"senescent",biomass:12};
 const renderBed=(companions:KqBedCompanion[],measured:boolean)=>renderToStaticMarkup(createElement(KqBedCompanions,{
  bed:{area:1,volumeMl:250000,revision:2,cycles:4,covered:true,springtails:false,careDue:false,feedReadyAt:null,reserve:2,
   companions,...(measured?{companionLitter:{fresh:0,processed:2,nitrogenCredited:0}}:{})},
  zoneId:"bac",options:{potCents:300,prices:{basil:500}},cash:900,disabled:false,choose:vi.fn()
 }));
 const blocked=renderBed([deceased,mature],true);
 expect(blocked).toContain("<strong>1</strong> vivante");
 expect(blocked).toContain("<strong>1</strong> fin de vie");
 expect(blocked).toContain("Libérer l’emplacement");
 expect(blocked).toContain("cet emplacement reste occupé jusqu’au retrait");
 expect(blocked).toContain("Le bac est occupé, y compris par des compagnes en fin de vie.");
 expect(blocked).toMatch(/data-bed-companion-plant="true"[^>]+disabled=""/);
 expect(blocked).toContain("fraîche 0");
 expect(blocked).toContain("fragmentée non mesuré");
 expect(blocked).toContain("Azote déjà restitué : 0");
 const freed=renderBed([mature],false);
 expect(freed).not.toContain("Libérer l’emplacement");
 expect(freed).toContain("<strong>0</strong> fin de vie");
 expect(freed).not.toMatch(/data-bed-companion-plant="true"[^>]+disabled=""/);
 expect(freed).toContain("Matière des compagnes non relevée");
});

it("affiche le potentiel organique d'une coupe et son reçu sans inventer d'autres nutriments",()=>{
 const plant:KqBedCompanion={id:"thyme",species:"thyme",container:"bed",position:1,stage:"growing",biomass:60,water:70,cover:45,roots:20,flowers:0,plantedAt:"2026-12-01"};
 const bed={area:1,volumeMl:250000,revision:1,cycles:0,covered:true,springtails:false,careDue:false,feedReadyAt:null,reserve:2,companions:[plant],
  companionCuts:{previews:[{companionId:"thyme",matterPoints:20,nitrogenMilliPoints:800}],history:[{id:"old",companionId:"thyme",species:"thyme" as const,at:"2026-12-24",disposition:"keep" as const,matterPoints:13,nitrogenMilliPoints:520}]},
  companionLitter:{fresh:13,processed:0,nitrogenCredited:0}};
 const html=renderToStaticMarkup(createElement(KqBedCompanions,{bed,zoneId:"bac",options:{potCents:300,prices:{}},cash:500,disabled:false,choose:vi.fn()}));
 expect(html).toContain("Si tu laisses la coupe");
 expect(html).toContain("+20");
 expect(html).toContain("0,8 pt organique à recycler");
 expect(html).toContain("Pas d’apport immédiat. P, K et Mg non mesurés ici.");
 expect(html).toContain("Dernière coupe : 13 pts laissés");
 expect(html).toContain("0,52");
 expect(html).toContain("Tailler et laisser");
 const legacy=renderToStaticMarkup(createElement(KqBedCompanions,{bed:{...bed,companionCuts:undefined},zoneId:"bac",options:{potCents:300,prices:{}},cash:500,disabled:false,choose:vi.fn()}));
 expect(legacy).toContain("N</b> non mesuré");
 expect(legacy).not.toContain("0,8 pt organique");
});
