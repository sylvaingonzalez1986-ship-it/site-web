import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect, it} from "vitest";
import type {KqBedResources} from "@/lib/kq-bed-resources";
import type {KqBedFoodWeb} from "@/lib/kq-bed-food-web";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import {KqBedNutritionLedger} from "./KqBedNutritionLedger";
import {KqBedResourceReading, kqBedRootTransfer} from "./KqBedResourceReading";

const zero = {n:0,p:0,k:0,mg:0};
const resources: KqBedResources = {
  version:1, legacy:false, projected:true, opening:{n:12,p:5,k:10,mg:4}, inputs:{...zero,n:8},
  available:{n:9,p:1,k:5,mg:2}, slow:{n:6,p:2,k:5,mg:2}, exports:{...zero,n:5,p:1}, plant:{...zero,p:1},
  mycoTakenP:1, surfaceTakenN:0, compostSteps:0, savedN:0, nextStep:1, observed:{p:0,k:0},
};
const web: KqBedFoodWeb = {
  version:1, inputs:20, organic:4, soil:6, fungi:[3,2,1], dormant:1, fauna:2, residues:1,
  respired:0, host:0, symbiosis:0, exports:0, accessP:0, grazed:12, deaths:4, droppings:4,
};
const mycorrhiza = {state:"established", runId:"crop", appliedAt:"2026-01-01", progress:8, mobilizedP:7} as const;
const render = (bed: Partial<KqLivingBed>, panel:"reserve"|"life"="reserve",
 magnesium?: Parameters<typeof KqBedResourceReading>[0]["magnesium"]) =>
  renderToStaticMarkup(createElement(KqBedResourceReading,{bed,panel,magnesium}));
const life = (foodWeb: KqBedFoodWeb) => render({colonies:{habitat:{foodWeb}} as KqLivingBed["colonies"]},"life");

it("distingue le solde courant, les sorties des cultures passées et le N de surface",()=>{
  const text=render({resources,mycorrhiza,nitrogen:{released:5,absorbed:1,available:4,tracking:true,lastSaved:false,threshold:12}});
  expect(text).toContain("Disponible · 9 N · 1 P · 5 K · 2 Mg");
  expect(text).toContain("Azote de surface à part · 4 N");
  expect(text).toContain("Sorties</th><td>5</td><td>1</td>");
  expect(text).toContain("Réserve lente</th><td>6</td>");
  expect(text).toContain("mycorhizes sur cette culture · 1 P");
  expect(text).not.toContain("C/m²");
  const legacy=render({resources:{...resources,legacy:true,projected:undefined}});
  expect(legacy).toContain("Dernier relevé");
  expect(legacy).toContain("reprise de la sauvegarde");
  expect(legacy).toContain("non relevé");
});

it("ne remplace ni un bilan absent ni une incohérence par un zéro",()=>{
  expect(render({})).toBe("");
  expect(render({},"life")).toBe("");
  expect(render({resources:{...resources,inputs:zero}})).toBe("<p>Stocks minéraux indisponibles.</p>");
  expect(life({...web,inputs:19})).toBe("<p>Bilan du carbone indisponible.</p>");
  expect(render({resources:{...resources,opening:zero,inputs:zero,available:zero,slow:zero,exports:zero,plant:zero,mycoTakenP:0}}))
    .toContain("Disponible · 0 N · 0 P · 0 K · 0 Mg");
});

it("sépare carbone par couche et transferts cumulés des points minéraux",()=>{
  const text=life(web);
  expect(text).toContain("3 / 2 / 1 C/m²");
  expect(text).toContain("12 C/m²");
  expect(text).toContain("Total avec le stock initial</dt><dd>20</dd>");
  expect(text).not.toContain("phosphore");
});

it("anime uniquement les prélèvements P enregistrés pour la culture active",()=>{
  expect(kqBedRootTransfer({mycorrhiza},true)).toBeUndefined();
  expect(kqBedRootTransfer({mycorrhiza,resources:{...resources,inputs:zero}},true)).toBeUndefined();
  expect(kqBedRootTransfer({mycorrhiza,resources},false)).toBeUndefined();
  expect(kqBedRootTransfer({mycorrhiza:{...mycorrhiza,state:"ended"},resources},true)).toBeUndefined();
  expect(kqBedRootTransfer({mycorrhiza,resources},true)).toEqual({run:"crop",points:1});
  expect(kqBedRootTransfer({mycorrhiza:{...mycorrhiza,mobilizedP:8},resources},true)).toEqual({run:"crop",points:1});
});

it("n’attribue le cumul mycorhizien ni à une autre culture ni à un autre stade",()=>{
  const at="2026-12-18T12:00:00Z";
  const p={at,demand:3,taken:2,availableBefore:2,credited:0,remaining:0,shortStreak:1,deficiencyActive:false,status:"short"} as const;
  const ledger=(runId:string, atStage:string, historical=false)=>{
    const bed={mycorrhiza,resources:historical?undefined:resources,cultureObservation:{runId,at,cycle:{
      stage:"flowering",events:[{kind:"flowering",rootPK:{p}}]}}} as unknown as KqLivingBed;
    return renderToStaticMarkup(createElement(KqBedNutritionLedger,{bed,readings:{p:{...p,at:atStage}}}));
  };
  expect(ledger("crop",at)).toContain("Phosphore prélevé grâce aux mycorhizes depuis le semis · 1 P");
  expect(ledger("other",at)).not.toContain("depuis le semis");
  expect(ledger("crop","2026-12-13T12:00:00Z")).not.toContain("depuis le semis");
  expect(ledger("crop",at,true)).toContain("7 mis à portée par les mycorhizes");
});

it("débite l’entretien du bilan N sans ajouter de points disponibles",()=>{
  const paid={...resources,savedN:12,inputs:{...resources.inputs,n:20}};
  const text=render({resources:paid});
  expect(text).toContain("Entretien</th><td>12</td><td>0</td><td>0</td><td>0</td>");
  expect(text).toContain("Disponible · 9 N");
  expect(render({resources:{...resources,savedN:12}})).toContain("indisponibles");
});

it("explique les sources du Mg au repos sans inventer sa dernière entrée",()=>{
  const text=render({resources});
  expect(text).toContain("Disponible</dt><dd>2 pts");
  expect(text).toContain("En réserve lente</dt><dd>2 pts");
  expect(text).toContain("Dernière entrée de Mg</dt><dd>Provenance non journalisée");
  expect(text).not.toContain("Absorption au relevé");
  expect(text).not.toContain("complément reconnus");
  expect(render({resources:{...resources,projected:undefined}})).toContain("Disponible au dernier relevé</dt>");
});

it("sépare le stock du blocage racinaire et le complément reconnu de la dernière entrée",()=>{
  const text=render({resources},"reserve",{
    at:"2026-12-21T12:00:00Z",status:"access-limited",taken:0,demand:2,
    availableBefore:2,credited:3,remaining:5,shortStreak:0,deficiencyActive:false,
  });
  expect(text).toContain("Absorption freinée");
  expect(text).toContain("Disponible</dt><dd>2 pts");
  expect(text).toContain("+3 pts de complément reconnus");
  expect(text).toContain("Provenance non journalisée");
  expect(text).not.toContain("Carence simulée");
});

it("présente les comptes exclusifs en barres sans compter les résidus deux fois ni inventer de tissu",()=>{
 const html=render({resources});
 expect(html).toContain('data-bed-resource-flow');
 expect(html).toContain('data-flow-element="mg"');
 expect(html).toContain('Prélèvement des compagnes non suivi');
 expect(html).toContain('Total comptable 20');
 expect(html).not.toContain('Compagnes (cumul) 0');
 expect(html).not.toContain('data-bed-different-needs');
});

it("ne signale des besoins différents que sur des relevés confirmés, pas sur la quantité comparée",()=>{
 const reading={at:"2026-12-21T12:00:00Z",taken:1,demand:2,availableBefore:2,credited:0,remaining:1,shortStreak:1,deficiencyActive:false,status:"short"} as const;
 const html=renderToStaticMarkup(createElement(KqBedResourceReading,{bed:{resources},panel:"reserve",readings:{p:reading,k:{...reading,taken:2,remaining:0,shortStreak:0,status:"covered"}}}));
 expect(html).toContain('data-bed-different-needs');
 expect(html).toContain('Apport insuffisant');
 expect(html).toContain('Besoin couvert');
 expect(html).not.toContain('Potassium excessif');
});
