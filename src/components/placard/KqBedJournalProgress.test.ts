import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import {KqBedJournalProgress} from "./KqBedJournalProgress";
import type {KqBedTimelineEvent} from "@/lib/kq-medium-recipes";
const at="2026-12-24T08:00:00Z";
const render=(events:KqBedTimelineEvent[])=>renderToStaticMarkup(createElement(KqBedJournalProgress,{timeline:{events}}));
it("shows cost, action and observed result as separate stages; old missing cost stays unknown",()=>{
 const html=render([{kind:"mulch",at,cost:{cents:0,minutes:30},water:0,worms:0},{kind:"remove",at:"2026-12-24T09:00:00Z"}]);
 expect(html).toContain("Coût enregistré");expect(html).toContain("Action enregistrée");expect(html).toContain("Relevé associé");
 expect(html).toContain("Non relevé dans ce journal");expect(html).toContain("Pas de relevé associé");
 expect(html).toContain('data-journal-cost-state="recorded"');expect(html).toContain('data-journal-cost-state="unknown"');
 expect(html).toContain("0 €");expect(html).toContain("30 min");expect(html).toContain("0/100");
 expect(html).toContain("Gestes précédents");expect(html).toContain("pas une preuve");
});
it("never displays a cost on an unsupported record or a fake zero",()=>{
 const html=render([{kind:"sow",at,cost:{cents:500,minutes:30}}]);
 expect(html).not.toContain("Coût enregistré");expect(html).not.toContain("5 €");
 expect(html).toContain("Pas de relevé associé");expect(render([])).toContain("Aucun événement");
});
