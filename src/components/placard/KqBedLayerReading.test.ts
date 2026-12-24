import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import {KqBedLayerReading} from "./KqBedLayerReading";

const render=(props:Partial<Parameters<typeof KqBedLayerReading>[0]>={})=>renderToStaticMarkup(createElement(KqBedLayerReading,{
 profile:[0,52,80],water:44,air:61,layer:0,selectLayer:()=>{throw new Error("Observation only");},...props,
}));
describe("Lecture graphique des couches du bac",()=>{
 it("affiche exactement les trois relevés et distingue un zéro enregistré",()=>{
  const html=render();
  expect(html).toContain('aria-label="Surface : 0 sur 100. Observer la couche"');
  expect(html).toContain('aria-label="Milieu : 52 sur 100. Observer la couche"');
  expect(html).toContain('aria-label="Fond : 80 sur 100. Observer la couche"');
  expect(html).toContain('width:0%');
  expect(html).toContain('width:52%');
  expect(html).toContain('width:80%');
  expect(html).toContain("Le fond est nettement plus humide");
  expect(html).toContain("Relevé de la couche entière");
  expect(html).toMatch(/aria-pressed="true" data-bed-layer="0"/);
 });
 it("n'invente aucun stock, aucune mesure et aucun remplissage quand le relevé manque",()=>{
  const html=render({profile:null,water:null,air:null,layer:null});
  expect(html.match(/data-measured="false"/g)).toHaveLength(3);
  expect(html.match(/humidité non relevée/g)).toHaveLength(3);
  expect(html).not.toContain("width:");
  expect(html).not.toContain('aria-pressed="true"');
  expect(html).toContain("Pas encore de relevé par couche");
 });
 it("garde eau et air distincts même si une seule mesure arrive",()=>{
  const html=render({water:null,air:0,layer:2});
  expect(html).toContain("non relevée");
  expect(html).toMatch(/Air du bac : <b>0<\/b>/);
  expect(html).toMatch(/aria-pressed="true" data-bed-layer="2"/);
 });
});
