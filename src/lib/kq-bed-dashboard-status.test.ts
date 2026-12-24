import {describe,expect,it} from "vitest";
import {getKqDashboardNutritionNotice} from "./kq-bed-dashboard-status";
import type {KqRootNitrogen} from "./kq-root-nitrogen";
const reading=(status:KqRootNitrogen["status"]):KqRootNitrogen=>({
 at:"2026-01-01T00:00:00Z",status,demand:2,availableBefore:2,credited:0,taken:status==="covered"?2:1,remaining:status==="covered"?0:1,shortStreak:status==="short"||status==="deficient"?1:0,deficiencyActive:status==="deficient",
});
describe("Cadrans : plusieurs besoins de nutrition",()=>{
 it("ne masque ni les éléments freinés ni les autres besoins actifs",()=>{
  expect(getKqDashboardNutritionNotice({n:reading("short"),p:reading("covered"),k:reading("access-limited"),mg:reading("deficient")},"Carence simulée · Mg")).toBe("Carence simulée : Mg · Absorption freinée : K · Apport insuffisant : N");
 });
 it("conserve l'information d'origine pour une seule catégorie ou un relevé ancien",()=>{
  expect(getKqDashboardNutritionNotice({n:reading("short"),mg:reading("short")},"Apport insuffisant · N, Mg")).toBe("Apport insuffisant · N, Mg");
  expect(getKqDashboardNutritionNotice({},"Cadrans : état actuel du bac")).toBe("Cadrans : état actuel du bac");
  expect(getKqDashboardNutritionNotice({},undefined)).toBeUndefined();
 });
});
