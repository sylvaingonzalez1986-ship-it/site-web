import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { KqCommerceStock } from "@/lib/kanab-quest-commerce";
import type { KqProcessingJob } from "@/lib/kanab-quest-processing-work";
import { KqCommerceWorkshopScene } from "./KqCommerceWorkshopScene";

const start = Date.parse("2026-12-25T10:00:00Z");
function stock(status: KqProcessingJob["status"]): KqCommerceStock {
  return {
    id:"stock", flowerId:"lot", name:"Lot fictif", route:"dry-sift", batchRoute:"dry-sift",juryScore:8,
    initialUnits:100,remainingUnits:100,equivalentUnits:1000,originalUnits:1000,baseUnitCents:100,repExact:0,repRounded:0,professionalUnits:0,counted:false,
    processingWork:{version:1,flowerId:"lot",route:"dry-sift",inputGrams:100,completedGrams:10,fundedGrams:50,remainingGrams:90,nominalHours:2,remainingNominalHours:1.9,status,
      startedAt:new Date(start).toISOString(),readyAt:new Date(start+600000).toISOString(),finalReadyAt:new Date(start+1200000).toISOString(),
      delegated:false,actor:null,bookedHours:1,activeHours:1,remainingHours:0,plan:{version:1,profileVersion:1,inputGrams:100,nominalHours:2,passiveHours:0,machines:[],sources:[],estimated:true}}
  };
}
describe("workshop prop motion never predicts confirmed work", () => {
  it("only moves an active prop with a valid current deadline", () => {
    const html=renderToStaticMarkup(createElement(KqCommerceWorkshopScene,{stock:stock("running"),now:start+100}));
    expect(html).toContain('data-working-prop="true"');
  });
  it.each(["blocked","passive","completed"] as const)("does not move the prop in %s", status => {
    expect(renderToStaticMarkup(createElement(KqCommerceWorkshopScene,{stock:stock(status),now:start}))).not.toContain("data-working-prop");
  });
  it.each([undefined,start+700000])("stops movement if the clock is missing or the deadline elapsed (%s)", now=>{
    expect(renderToStaticMarkup(createElement(KqCommerceWorkshopScene,{stock:stock("running"),now}))).not.toContain("data-working-prop");
  });
});
