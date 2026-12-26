import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KqIndividualJuryScene } from "./KqIndividualJuryScene";
const receipt={scoreTenths:83,units:1224,judgedAt:"2026-12-26T01:00:00Z"};
describe("the individual sale jury scene",()=>{
 it("shows a preview without a grade or success stamp",()=>{
  const html=renderToStaticMarkup(createElement(KqIndividualJuryScene,{flowerId:"lot"}));
  expect(html).toContain('data-jury-phase="preview"');
  expect(html).not.toContain("Note du jury");
  expect(html).toContain("Sans duel");
 });
 it("shows the recorded note and evaluated mass, without fabricated component scores",()=>{
  const html=renderToStaticMarkup(createElement(KqIndividualJuryScene,{flowerId:"lot",receipt}));
  expect(html).toContain('data-jury-phase="recorded"');
  expect(html).toContain("8,3");
  expect(html).toContain("122,4 g évalués");
  expect(html).toContain("Stock conservé");
  expect(html.match(/width:100%/g)).toHaveLength(8);
  expect(html).toContain("width:30%");
 });
 it("only enters new reveal for a valid received grade",()=>{
  expect(renderToStaticMarkup(createElement(KqIndividualJuryScene,{flowerId:"lot",receipt,animate:true}))).toContain('data-jury-phase="new"');
  expect(renderToStaticMarkup(createElement(KqIndividualJuryScene,{flowerId:"lot",receipt:{...receipt,scoreTenths:101},animate:true}))).toContain('data-jury-phase="preview"');
 });
});
