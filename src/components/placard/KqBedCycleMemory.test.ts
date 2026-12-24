import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import {KqBedCycleMemory} from "./KqBedCycleMemory";
const render=(bed:Parameters<typeof KqBedCycleMemory>[0]["bed"])=>renderToStaticMarkup(createElement(KqBedCycleMemory,{bed}));
it("shows recorded zero as zero and missing observation as unknown",()=>{
 const html=render({cycles:4,cycleMemory:[{kind:"sow",at:"2026-07-01T10:00:00Z",water:0,worms:0},{kind:"close",at:"2026-07-03T10:00:00Z",water:42}]});
 expect(html).toContain("4 cycles terminés");
 expect(html).toContain("Culture terminée");
 expect(html).toContain("jusqu’à 48");
 expect(html).toContain('<span>0</span>');
 expect(html).toContain('<span>—</span>');
 expect(html).toContain("Fin de culture ≠ récolte garantie");
});
it("reports legacy coverage and does not fabricate a sowing date",()=>{
 const html=render({cycles:1,timeline:{events:[{kind:"close",at:"2026-07-03T10:00:00Z"}]}});
 expect(html).toContain("Relevé partiel");
 expect(html).toContain("Non relevé");
 expect(html).toContain("Repères du journal récent uniquement");
 expect(render({cycles:9})).toBe("");
});
