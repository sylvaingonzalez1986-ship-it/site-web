import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import type {KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import {KqBedJournalNutrition} from "./KqBedJournalNutrition";
const at="2026-12-21T12:00:00Z";
const n={at,demand:2,availableBefore:2,credited:0,taken:2,remaining:0,shortStreak:0,deficiencyActive:false,status:"covered"} as const;
const render=(events:unknown[])=>renderToStaticMarkup(createElement(KqBedJournalNutrition,{cycle:{events} as KqCultureCycle}));
it("rend le prélèvement historique réel avec distinction du zéro et du non relevé",()=>{
 const html=render([{kind:"growth",openedAt:at,rootNitrogen:n,rootMg:{...n,observedReturn:0,taken:0,remaining:2,status:"short",shortStreak:1}}]);
 expect(html).toContain('data-nutrition-journal-stage="growth"');
 expect(html).toContain('Azote 2 sur 2 prélevés');
 expect(html).toContain('Magnésium 0 sur 2 prélevés');
 expect(html).toContain('Phosphore non relevé');
 expect(html).toContain('Potassium non relevé');
});
it("ignore un relevé d’une autre date et toute étape future sans reçu",()=>{
 expect(render([{kind:"growth",openedAt:"2026-12-22T12:00:00Z",rootNitrogen:n},{kind:"flowering"}])).toBe("");
});
it("présente les différents bilans dans l’ordre inverse des événements",()=>{
 const after="2026-12-22T12:00:00Z";const html=render([{kind:"growth",openedAt:at,rootNitrogen:n},{kind:"flowering",openedAt:after,rootNitrogen:{...n,at:after}}]);
 expect(html.indexOf('data-nutrition-journal-stage="flowering"')).toBeLessThan(html.indexOf('data-nutrition-journal-stage="growth"'));
});
