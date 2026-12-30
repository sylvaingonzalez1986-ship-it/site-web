import { describe, expect, it } from "vitest";
import { getKqLoicCycleHref, reconcileKqLoicCycle, readKqLoicCycle, mergeKqLoicCycles } from "./kq-loic-cycle";
import { getSylvainGuide, updateSylvainGuide, type SylvainState } from "./kanab-quest-sylvain-guide";

const first = {zoneId:"bac",runId:"culture-1"};
const lot = { ...first, flowerId:"lot-a" };
describe("l’identité du premier lot de Loïc", () => {
  it("ignore une autre récolte du même bac et suit l’identité jusqu’à la vente", () => {
    expect(reconcileKqLoicCycle(first,{zoneId:"bac",runId:"culture-2",flowerId:"lot-b"})).toBe(first);
    const chosen = reconcileKqLoicCycle(first, lot);
    expect(chosen).toEqual(lot);
    const transferred = reconcileKqLoicCycle(chosen,{flowerId:"lot-a",transferred:true});
    const sold = reconcileKqLoicCycle(transferred,{flowerId:"lot-a",sold:true});
    expect(sold).toEqual({...lot,transferred:true,sold:true});
    expect(getKqLoicCycleHref(sold!,"bed")).toBe("/arene/placard?view=game&zone=bac");
    expect(getKqLoicCycleHref(sold!,"jury")).toBe("/arene/placard?view=harvests&section=storage&flower=lot-a");
    expect(getKqLoicCycleHref(sold!,"sales")).toBe("/arene/placard?view=market&section=sales&flower=lot-a");
  });
  it("permet un changement volontaire sans transférer ni vendre automatiquement", () => {
    const changed = reconcileKqLoicCycle({...lot,sold:true},{zoneId:"bac",runId:"culture-2",flowerId:"lot-b"},true);
    expect(changed).toEqual({zoneId:"bac",runId:"culture-2",flowerId:"lot-b"});
    expect(readKqLoicCycle({runId:"culture-2",sold:true})).toEqual({runId:"culture-2"});
  });
  it("fusionne des preuves, pas deux lots distincts", () => {
    expect(mergeKqLoicCycles([{...lot,steps:["drying"]},{flowerId:"lot-a",transferred:true,steps:["transfer"]},{...first,runId:"culture-2",flowerId:"lot-b"}]))
      .toEqual([{...lot,steps:["drying","transfer"],transferred:true},{...first,runId:"culture-2",flowerId:"lot-b"}]);
  });
  it("retombe sur l’étape utile quand une ancienne culture a précédé le devis", () => {
    const state: SylvainState = {mode:"active",completed:["warehouse","install","prepare","launch","harvest"],skipped:[],selected:null};
    const result = getSylvainGuide(state,{achieved:[],relevant:["drying"],hints:{},activeCycle:false});
    expect(result.pastFirstCulture).toBe(true);
    expect(result.current?.id).toBe("drying");
    expect(result.initialComplete).toBe(false);
  });
  it("ne reporte pas la vente du lot A sur le lot B", () => {
    let state: SylvainState = {mode:"active", completed:["launch","next"], skipped:[], selected:null,cycle:lot};
    state = updateSylvainGuide(state,{type:"observe",observations:{achieved:["sale"],relevant:["sale"],hints:{},cycleEvidence:{...lot,sold:true}}});
    const evidence = {zoneId:"bac",runId:"culture-2",flowerId:"lot-b"};
    const other = updateSylvainGuide(state,{type:"follow-lot",evidence});
    expect(other.cycle?.sold).toBeUndefined();
    expect(other.cycleHistory?.some(entry=>entry.flowerId==="lot-a"&&entry.sold)).toBe(true);
    expect(getSylvainGuide(other,{achieved:[],relevant:["sale"],hints:{}}).current?.id).toBe("sale");
  });
});
