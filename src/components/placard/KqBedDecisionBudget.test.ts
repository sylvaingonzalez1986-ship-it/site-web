import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import {KqBedDecisionBudget} from "./KqBedDecisionBudget";
const html=(cash:number|undefined,work:number|undefined)=>renderToStaticMarkup(createElement(KqBedDecisionBudget,{cash,work,cents:950,minutes:60}));
describe("Devis et solde après validation",()=>{
 it("présente la trésorerie et le travail restants séparément",()=>{
  const result=html(10000,720);
  expect(result).toContain("Après validation");expect(result).toMatch(/90,50\s*€/);expect(result).toContain("11 h");
 });
 it("ne traite pas un manque de données ou de ressources comme un vrai zéro",()=>{
  expect(html(undefined,undefined)).toBe("");
  expect(html(0,0)).toContain("Budget insuffisant");expect(html(0,0)).toContain("Temps insuffisant");
  expect(html(950,60)).toMatch(/0,00\s*€|0\s*€/);
  expect(html(950,undefined)).not.toContain("Travail restant");
 });
});
