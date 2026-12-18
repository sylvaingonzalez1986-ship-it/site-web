import {describe,expect,it} from "vitest";
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {applyCutTrialCommand,blankCutTrial,cutTrialIdentity,unpackCutTrial,type CutTrialCommand,type CutTrialSnapshot} from "./kq-bed-cut-save-trial";
import {freeCutSpecimen,trialBranchHandles} from "./kq-bed-cut-specimen";
import {visiblePlant} from "./kq-bed-cut-graph";
const zone={owner:"fixture-owner",zoneId:"bed-01",runId:"cycle-01"};
describe("conservation de la coupe 2D dans un témoin isolé",()=>{
 it("rattache une forme à une culture, jamais à son stade",()=>{
  const growing={...zone,stageIndex:2,phase:"vegetative",updatedAt:"J4"};
  const later={...zone,stageIndex:3,phase:"stretch",updatedAt:"J8"};
  expect(cutTrialIdentity(growing)).toBe(cutTrialIdentity(later));
  expect(cutTrialIdentity({...later,zoneId:"bed-02"})).not.toBe(cutTrialIdentity(later));
  expect(cutTrialIdentity({...later,runId:"cycle-02"})).not.toBe(cutTrialIdentity(later));
  expect(cutTrialIdentity({...later,owner:"other"})).not.toBe(cutTrialIdentity(later));
  expect(blankCutTrial({...later,zoneId:null})).toBeNull();
 });
 it("conserve l’autre rameau et le travail, en rechargeant depuis un vrai fichier local",()=>{
  const dir=mkdtempSync(join(tmpdir(),"kq-cut-"));
  const file=join(dir,"trial.json");
  try{
   let row=blankCutTrial(zone)!;
   let id=0;
   function act(command:CutTrialCommand){
    const out=applyCutTrialCommand(row,zone,row.revision,"event-"+(++id),command);
    expect(out.status).toBe("applied");
    row=out.snapshot;
   }
   act({kind:"cut",segment:"tronc3"});
   for(let i=0;i<14;i++)act({kind:"reading"});
   act({kind:"bend",shoot:"p2",angle:-.35});
   act({kind:"bend",shoot:"p3",angle:.46});
   const before=unpackCutTrial(row);
   const other=(state:ReturnType<typeof unpackCutTrial>)=>{
    const graph=freeCutSpecimen(state),shape=visiblePlant(graph,state);
    return {tip:trialBranchHandles(state).find(h=>h.id==="p3"),leaves:shape.leaves.filter(l=>l.ownerShoot==="p3")};
   };
   const beforeB=other(before);
   expect(beforeB.leaves).toHaveLength(6);
   act({kind:"cut",segment:"ext2"});
   expect(other(unpackCutTrial(row))).toEqual(beforeB);
   const expectedRevision=row.revision;
   const strip={kind:"strip",line:21} as const;
   const first=applyCutTrialCommand(row,zone,expectedRevision,"strip-01",strip);
   expect(first.status).toBe("applied");
   expect(first.receipt?.workMinutes).toBeGreaterThan(0);
   expect(first.receipt?.workMinutes).toBe(2*new Set(first.snapshot.state.removed).size);
   writeFileSync(file,JSON.stringify(first.snapshot));
   row=JSON.parse(readFileSync(file,"utf8")) as CutTrialSnapshot;
   const later={...zone,stageIndex:3,phase:"next"};
   expect(cutTrialIdentity(later)).toBe(row.identity);
   const restored=unpackCutTrial(row);
   const shape=visiblePlant(freeCutSpecimen(restored),restored);
   expect(shape.stems.some(s=>s.id==="ext2b")).toBe(false);
   expect(restored.bends).toEqual({p2:-.35,p3:.46});
   expect(other(restored)).toEqual(beforeB);
   const redo=applyCutTrialCommand(row,later,expectedRevision,"strip-01",strip);
   expect(redo.status).toBe("replayed");
   expect(redo.snapshot).toBe(row);
   expect(redo.receipt).toEqual(first.receipt);
   expect(applyCutTrialCommand(row,later,expectedRevision,"strip-02",strip).status).toBe("stale");
   expect(applyCutTrialCommand(row,later,row.revision,"strip-01",{kind:"strip",line:2}).status).toBe("reused");
   expect(applyCutTrialCommand(row,later,row.revision,"strip-02",strip).status).toBe("noop");
   for(const isolated of [{...zone,zoneId:"bed-02"},{...zone,runId:"cycle-02"},{...zone,owner:"other"}]){
    expect(applyCutTrialCommand(row,isolated,row.revision,"attempt",strip).status).toBe("scope");
    const fresh=blankCutTrial(isolated)!;
    expect(fresh.state.limits).toEqual({});
    expect(fresh.state.removed).toEqual([]);
    expect(fresh.workMinutes).toBe(0);
   }
  }finally{rmSync(dir,{recursive:true,force:true});}
 });
});
