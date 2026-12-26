import {describe,expect,it} from "vitest";
import {checkKqWorldRead,confirmedKqWorldLifeChanges,readKqWorldLife,nextKqWorldLifeBaseline,retainKqWorldLifeChanges,kqWorldLifeOmitKeys,type KqWorldLifeSource} from "./kq-world-life";
const date=(minute:number)=>new Date(Date.UTC(2026,11,26,12,minute)).toISOString();
const storage=(minute:number, stage="curing")=>({
  serverNow:date(minute),dryingTransfers:[{flowerId:"f1",varietyName:"Récolte Alpha",units:1200,readyAt:date(10)}],
  lots:[{flowerId:"f2",varietyName:"Récolte Beta",flowerStatus:"available",projection:{stage,readyAt:date(10)}}]
});
const mission=(claimable=false,claimed=false)=>({code:"first-harvest",track:"culture",target:1,progress:claimable||claimed?1:0,claimed,unlocked:true,claimable,rewardAvailable:true});
const old:KqWorldLifeSource={scope:"test-save-1",sequence:1,storage:storage(0),commerce:{revision:1,clients:1,prospectedShops:[]},missions:{missions:[mission()]}};
const next:KqWorldLifeSource={scope:"test-save-1",sequence:2,storage:storage(11,"ready"),commerce:{revision:2,clients:3,prospectedShops:[{id:"rennes:1",name:"Boutique A",city:"Rennes"}]},missions:{missions:[mission(true)]}};
const delta=(before:KqWorldLifeSource|null,after:KqWorldLifeSource)=>confirmedKqWorldLifeChanges(before?readKqWorldLife(before):null,readKqWorldLife(after));
describe("quarter read ordering", () => {
  const scope = JSON.stringify(["owner", "save1"]);
  const check = (previous: Parameters<typeof checkKqWorldRead>[0], source: Parameters<typeof checkKqWorldRead>[4]) =>
    checkKqWorldRead(previous, scope, "owner", "owner", source);

  it("does not revive 48 stale clients on a mission refresh or celebrate a return to 57", () => {
    const current = { revision: 10, clients: 57, prospectedShops: [] };
    const stale = { revision: 7, clients: 48, prospectedShops: [] };
    const first = check(null, current);
    expect(first?.revision).toBe(10);
    const rejected = check(first, stale);
    expect(rejected).toBeNull();
    const failed = { scope, sequence: 2, commerce: rejected ? stale : null };
    const refreshed = { ...failed, sequence: 3, missions: next.missions };
    expect(readKqWorldLife(refreshed).clients).toBeNull();
    expect(check(first, { revision: 9 })).toBeNull();
    expect(check(first, current)).toEqual(first);
    const back = { ...refreshed, sequence: 4, commerce: current };
    expect(delta(refreshed, back)).toEqual([]);
    expect(delta(back, { ...back, sequence: 5, commerce: { ...current, revision: 11, clients: 58 } })
      .map(row => row.key)).toEqual(["clients:11"]);
  });

  it("keeps independent timestamps and revisions across errors, including stale ready lots", () => {
    const first = check(check(null, { revision: 10 }), storage(15));
    expect(first).toEqual({ scope, revision: 10, time: Date.parse(date(15)) });
    expect(check(first, { serverNow: "not-a-date" })).toBeNull();
    expect(check(first, { revision: NaN })).toBeNull();
    const later = check(first, { revision: 11 });
    expect(check(later, storage(11, "ready"))).toBeNull();
    const resumed = check(later, storage(15));
    expect(resumed).toEqual(later);
    expect(check(resumed, { revision: 10 })).toBeNull();
    expect(check(resumed, storage(16))?.time).toBe(Date.parse(date(16)));
    const before = readKqWorldLife({ ...old, storage: storage(15) });
    const regressed = nextKqWorldLifeBaseline(before, readKqWorldLife(next));
    expect(regressed.available.map(row => row.kind)).toEqual(["mission"]);
    expect(regressed.drying).toBeNull();
    expect(regressed.lots).toBeNull();
    expect(regressed.clients).toBe(3);
  });

  it("rejects foreign or missing owner headers and resets both limits on a new save", () => {
    const first = check(check(null, { revision: 10 }), storage(15));
    for (const owner of ["other", null, ""]) {
      expect(checkKqWorldRead(first, scope, "owner", owner, { revision: 999 })).toBeNull();
      expect(checkKqWorldRead(first, scope, "owner", owner, storage(60))).toBeNull();
    }
    expect(check(first, { revision: 11 })?.revision).toBe(11);
    const newSave = JSON.stringify(["owner", "save2"]);
    const reset = checkKqWorldRead(first, newSave, "owner", "owner", { revision: 0 });
    expect(reset).toEqual({ scope: newSave, revision: 0 });
    expect(checkKqWorldRead(reset, newSave, "owner", "owner", storage(0))?.time).toBe(Date.parse(date(0)));
  });
});
describe("read-only world moments",()=>{
  it("shows confirmed current tasks at first mount without replaying a success animation",()=>{
    expect(readKqWorldLife(next).available.map(e=>e.key)).toEqual(["drying:f1","storage:f2","mission:first-harvest"]);
    expect(delta(null,next)).toEqual([]);
  });
  it("only emits named transitions from consecutive accepted same-save snapshots",()=>{
    const result=delta(old,next);
    expect(result.map(e=>e.key)).toEqual(["drying:f1","storage:f2","shop:rennes:1","clients:2","mission:first-harvest"]);
    expect(result.find(e=>e.kind==="clients")?.detail).toContain("+ 2 (solde");
    expect(result.find(e=>e.kind==="shop")?.detail).toBe("Boutique A · Rennes");
  });
  it("suppresses replay, account switch, reverse sequence and stale source revisions",()=>{
    expect(delta(next,next)).toEqual([]);
    expect(delta(next,old)).toEqual([]);
    expect(delta(old,{...next,scope:"test-save-2"})).toEqual([]);
    expect(delta(old,{...next,commerce:{...next.commerce!,revision:1}}).filter(e=>e.kind==="shop"||e.kind==="clients")).toEqual([]);
    expect(delta(old,{...next,storage:{...next.storage!,serverNow:date(0)}}).filter(e=>e.kind==="storage"||e.kind==="drying")).toEqual([]);
  });
  it("does not celebrate the return of a known source after an older receipt",()=>{
    const regressed=nextKqWorldLifeBaseline(readKqWorldLife(next),readKqWorldLife({...old,sequence:3}));
    expect(confirmedKqWorldLifeChanges(regressed,readKqWorldLife({...next,sequence:4})).filter(e=>e.kind!=="mission")).toEqual([]);
  });
  it("permanently discards existing commerce notices on failed readings instead of reviving them",()=>{
    const fresh=delta(old,next);
    const unavailable=readKqWorldLife({...next,sequence:3,commerce:null});
    const retained=retainKqWorldLifeChanges(fresh,unavailable);
    expect(retained.some(entry=>entry.kind==="shop"||entry.kind==="clients")).toBe(false);
    const recovered=readKqWorldLife({...next,sequence:4});
    expect(retainKqWorldLifeChanges(retained,recovered).some(entry=>entry.kind==="shop"||entry.kind==="clients")).toBe(false);
    expect(confirmedKqWorldLifeChanges(unavailable,recovered)).toEqual([]);
  });
  it("omits only identities named by other activities, not market aggregate counts",()=>{
    expect(kqWorldLifeOmitKeys({lotKeys:["ready:1"],pinnedMission:"pinned",missionKeys:["mission:visible"],primaryFlowerId:"f3"})).toEqual(["mission:visible","mission:pinned","claimed:pinned","storage:f3"]);
    expect(kqWorldLifeOmitKeys({lotKeys:["matured:f2","exposed:f2","ready:8"]})).toEqual(["storage:f2"]);
  });
  it("does not interpret missing reads, duplicate rows or invalid data as zero/new events",()=>{
    expect(delta({...old,storage:null,commerce:null,missions:null},next)).toEqual([]);
    expect(readKqWorldLife({...next,storage:{...next.storage!,lots:undefined}}).available.filter(e=>e.kind==="drying"||e.kind==="storage")).toEqual([]);
    expect(readKqWorldLife({...next,storage:{...next.storage!,dryingTransfers:[...next.storage!.dryingTransfers!,...next.storage!.dryingTransfers!]}}).available.filter(e=>e.kind==="drying")).toEqual([]);
    expect(delta(old,{...next,commerce:{...next.commerce!,clients:Number.NaN}}).some(e=>e.kind==="clients")).toBe(false);
  });
  it("deduplicates stored/transferred flower identity and does not infer a storage outcome from its deadline",()=>{
    let value=readKqWorldLife({...next,storage:{...next.storage!,lots:[...next.storage!.lots!,{flowerId:"f1",varietyName:"Alpha",flowerStatus:"available",projection:{stage:"curing",readyAt:date(10)}}]}});
    expect(value.available.some(e=>e.key==="drying:f1")).toBe(false);
    value=readKqWorldLife({...next,storage:storage(11,"curing")});
    expect(value.available.some(e=>e.kind==="storage")).toBe(false);
  });
  it("a claimed mission no longer offers the award; a new confirmed claim only shows status, not another gain",()=>{
    const after={...next,sequence:3,missions:{missions:[mission(false,true)]}};
    expect(readKqWorldLife(after).available.some(e=>e.kind==="mission")).toBe(false);
    expect(delta(next,after).find(e=>e.key==="claimed:first-harvest")).toMatchObject({title:"Récompense déjà acquise",detail:"Réclamation confirmée · aucun gain supplémentaire"});
    expect(delta(after,{...after,sequence:4})).toEqual([]);
  });
  it("does not mark a claim when only the progress is enough or reward not available",()=>{
    const value=readKqWorldLife({...next,missions:{missions:[{...mission(true),rewardAvailable:false}]}});
    expect(value.available.some(e=>e.kind==="mission")).toBe(false);
  });
});
