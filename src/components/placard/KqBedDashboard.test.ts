import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import {KqBedDashboard} from "./KqBedInstruments";
import type {KqRootNitrogen} from "@/lib/kq-root-nitrogen";

const reading=(status:KqRootNitrogen["status"]):KqRootNitrogen=>({
 status,at:"2026-01-01T00:00:00Z",demand:2,availableBefore:2,credited:0,taken:1,remaining:1,shortStreak:1,deficiencyActive:status==="deficient",
});
const control={onClick:()=>{throw new Error("Observation only");}};
describe("Tableau du bac : alertes indépendantes",()=>{
 it("signale simultanément eau, habitants et nutrition sans ajouter de bouton",()=>{
  const html=renderToStaticMarkup(createElement(KqBedDashboard,{
   water:30,air:61,waterAlert:true,lifeAlert:true,nutritionAlert:true,
   readings:{n:reading("short"),mg:reading("deficient"),p:reading("access-limited")},
   notice:"Carence simulée · Mg",controls:{water:control,air:control,life:control,reserve:control},
  }));
  expect(html.match(/<button /g)).toHaveLength(4);
  expect(html.match(/aria-label="À surveiller"/g)).toHaveLength(3);
  expect(html).toContain("Carence simulée : Mg · Absorption freinée : P · Apport insuffisant : N");
 });
 it("ne transforme pas un relevé ancien ou absent en état favorable",()=>{
  const html=renderToStaticMarkup(createElement(KqBedDashboard,{
   readings:{},notice:"Cadrans : état actuel du bac",controls:{water:control,air:control,life:control,reserve:control},
  }));
  expect(html.match(/aria-label="Non relevé"/g)).toHaveLength(2);
  expect(html).toContain("Pas de bilan de ce stade");
  expect(html).not.toContain('aria-label="À surveiller"');
  expect(html).toContain("Cadrans : état actuel du bac");
 });
});
