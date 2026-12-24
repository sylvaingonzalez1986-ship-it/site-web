import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {it,expect} from "vitest";
import {KqBedCycleCompare} from "./KqBedCycleCompare";
import {kqBedMemoryChapters} from "@/lib/kq-bed-cycle-memory";
const marker=(kind:"sow"|"close",day:number,runId:string,values:object={})=>({kind,at:new Date(Date.UTC(2026,0,day)).toISOString(),runId,...values});
it("shows missing data as unknown and measured zero, compares two cycles rather than active one",()=>{
 const chapters=kqBedMemoryChapters([marker("sow",1,"a"),marker("close",2,"a",{water:0}),marker("sow",3,"b"),marker("close",4,"b",{water:0,worms:0}),marker("sow",5,"c")],undefined);
 const html=renderToStaticMarkup(createElement(KqBedCycleCompare,{chapters}));
 expect(html).toContain("Comparer mes cycles");expect(html).toContain("Cycle plus ancien");expect(html).toContain("Cycle plus récent");
 expect(html).toContain('data-cycle-delta="0"');expect(html).toContain("Identique");expect(html).toContain('data-cycle-delta="unknown"');
 expect(html).toContain("0/100");expect(html).toContain("Écart non relevé");expect(html).toContain("pas une preuve de cause");
});
it("never displays a comparison with an incomplete cycle",()=>{
 const chapters=kqBedMemoryChapters([marker("sow",1,"a")],undefined);
 expect(renderToStaticMarkup(createElement(KqBedCycleCompare,{chapters}))).toContain("Comparaison disponible avec deux cycles");
});
