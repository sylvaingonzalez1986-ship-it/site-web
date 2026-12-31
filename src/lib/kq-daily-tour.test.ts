import { describe, expect, it } from "vitest";
import { dailyTourActions, dailyTourDate, dailyCultureActionKey, dailyCultureCopy, getDailyCulture, markDailyTourSeen, parseDailyCulture, shouldOpenDailyTour, parseDailyTourSeen, parseDailyReminderPreference, mergeDailyTourSeen, parseDailyResultReceipts } from "./kq-daily-tour";
import type { KqRemoteActiveRun, KqStorageSnapshot } from "./kanab-quest-api";
import type { KqCultureCycle, KqCultureEventStatus } from "./kanab-quest-culture-cycle";
const now = Date.parse("2026-12-26T17:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const runId = "c0a00002-0000-4000-8000-000000000002";
function run(phase: string, status: KqCultureEventStatus, index = 1): KqRemoteActiveRun {
  const events = ["installation","growth","flowering","maturation","harvest"].map((kind,i)=>({kind,id:kind,status:i===index?status:"upcoming", opensAt:iso(now-1000), closesAt:iso(now+1000)})) as KqCultureCycle["events"];
  return {runId,zoneId:"culture-1",state:{phase,stageIndex:index,cultureCycle:{version:1,profileVersion:1,plantedAt:iso(now-10000),stage:events[index].kind,events}}} as KqRemoteActiveRun;
}
const open = {kind:"open" as const,day:"2026-12-26",now,endsAt:now+10800000};
describe("tour quotidien attesté",()=>{
  it.each([["prepare","available","bilan"],["rolled","available","enregistrer"],["resolved","resolved",null],["prepare","upcoming",null],["rolled","expired",null]] as const)("%s/%s", (phase,status,kind)=>{
    const rows=getDailyCulture([run(phase,status)],iso(now))!;
    expect(rows[0]?.kind??null).toBe(kind);
  });
  it("récolte manuelle demeure distincte du bilan",()=>{
    for(const status of ["resolved","expired"] as const) expect(getDailyCulture([run("resolved",status,4)],iso(now+2000))![0].kind).toBe("recolte");
  });
  it("ne classe pas un bilan hors fenêtre ni données inconnues",()=>{
    expect(getDailyCulture([run("prepare","available")],iso(now+1000))).toEqual([]);
    expect(getDailyCulture([run("prepare","available")],undefined)).toBeNull();
    expect(parseDailyCulture([{kind:"bilan",runId,eventId:"growth"}])).toBeNull();
    expect(dailyTourActions(null,null,null,{kind:"unavailable"})).toEqual([]);
  });
  it("campagne dédupliquée, culture éteinte ou transférée ignorée",()=>{
    const r=run("prepare","available");r.state.campaign={id:"campaign",leaderRunId:runId,members:[{runId,zoneId:"culture-1"}]} as typeof r.state.campaign;
    expect(getDailyCulture([r,{...r,runId:"c0a00001-0000-4000-8000-000000000001"}],iso(now))).toHaveLength(1);
    expect(getDailyCulture([{...r,state:{...r.state,cultureDead:true}},{...r,state:{...r.state,bedReleasedForDrying:true}}],iso(now))).toEqual([]);
  });
  it("trois catégories maximum, priorité stockage exposé puis bilan puis rendez-vous",()=>{
    const storage={lots:[{flowerId:"f",flowerStatus:"available",projection:{stage:"ready",capacity:{overflowUnits:1}}}]} as unknown as KqStorageSnapshot;
    const actions=dailyTourActions(getDailyCulture([run("prepare","available")],iso(now)),storage,2,open);
    expect(actions.map(a=>a.kind)).toEqual(["lot","culture","arena"]);
    expect(dailyTourActions([],null,0,{...open,kind:"deposited"})).toEqual([]);
  });
  it("fermer, retourner et actualiser ne rouvrent pas le même événement; nouvel événement critique seulement",()=>{
    const culture=getDailyCulture([run("prepare","available")],iso(now))!;
    const actions=dailyTourActions(culture,null,1,open);
    const day=dailyTourDate(now)!;
    expect(day).toBe("2026-12-26");expect(shouldOpenDailyTour(day,actions,null)).toBe(true);
    const seen=markDailyTourSeen(day,actions,null);
    expect(shouldOpenDailyTour(day,actions,seen)).toBe(false);
    expect(shouldOpenDailyTour(day,dailyTourActions([],null,2,open),seen)).toBe(false);
    const review=dailyTourActions([{...culture[0],kind:"enregistrer"}],null,1,open);
    expect(shouldOpenDailyTour(day,review,seen)).toBe(true);
    const reviewed=markDailyTourSeen(day,review,seen);
    expect(shouldOpenDailyTour(day,review,reviewed)).toBe(false);
    expect(shouldOpenDailyTour(day,review,seen,false)).toBe(false);
    expect(shouldOpenDailyTour(day,dailyTourActions([{...culture[0],eventId:"next"}],null,1,open),seen)).toBe(true);
    expect(shouldOpenDailyTour("2026-12-27",actions,seen)).toBe(true);
  });
  it("preserves old preparation receipts without hiding a review to record",()=>{
    const culture=getDailyCulture([run("prepare","available")],iso(now))![0];
    const day=dailyTourDate(now)!;
    const legacy={day,keys:[culture.runId+":"+culture.eventId]};
    expect(shouldOpenDailyTour(day,dailyTourActions([culture],null,0,undefined),legacy)).toBe(false);
    const review={...culture,kind:"enregistrer" as const};
    expect(shouldOpenDailyTour(day,dailyTourActions([review],null,0,undefined),legacy)).toBe(true);
    expect(dailyCultureActionKey(review)).not.toBe(dailyCultureActionKey(culture));
  });
  it("keeps every pending culture's exact target and deadline, earliest first",()=>{
    const first=getDailyCulture([run("prepare","available")],iso(now))![0];
    const second={...first,runId:"c0a00001-0000-4000-8000-000000000001",zoneId:"culture-2",zoneName:"Zone 2",kind:"enregistrer" as const,deadline:now+2000};
    const [action]=dailyTourActions([first,second],null,0,undefined);
    expect(action).toMatchObject({kind:"culture",count:2,cultures:[first,second]});
    expect(dailyCultureCopy(first,"fr")).toMatchObject({title:"Étape de culture à vérifier",button:"Ouvrir l’étape"});
    expect(dailyCultureCopy(second,"fr")).toMatchObject({title:"Bilan à enregistrer",button:"Ouvrir pour enregistrer",zone:"Zone 2"});
    expect(dailyCultureCopy(second,"en").deadline).toMatch(/Before.*Paris/);
    const harvest=getDailyCulture([run("resolved","resolved",4)],iso(now+2000))![0];
    expect(dailyCultureCopy(harvest,"fr")).toMatchObject({title:"Récolte à préparer",button:"Ouvrir la récolte",deadline:null});
  });

});

describe("daily result receipt and optional in-game reminders",()=>{
 const after={...open,day:"2026-12-27",now:Date.parse("2026-12-26T20:01:00Z")};
 const receipt={day:"2026-12-26",rank:2,points:64.5};
 const before=dailyTourActions([],null,0,open), seen=markDailyTourSeen("2026-12-26",before,null);
 it("keeps the existing 3-category limit and both arena actions",()=>{
  const culture=getDailyCulture([run("prepare","available")],iso(now));
  const actions=dailyTourActions(culture,null,1,after,receipt);
  expect(actions.map(a=>a.kind)).toEqual(["culture","lot","arena"]);
  expect(actions[2]).toMatchObject({kind:"arena",result:receipt,currentOpen:true});
 });
 it("late confirmed result opens once; no replay at midnight, recovery or a later visit",()=>{
  expect(shouldOpenDailyTour("2026-12-26",dailyTourActions([],null,0,after),seen)).toBe(false);
  const actions=dailyTourActions([],null,0,after,receipt);
  expect(shouldOpenDailyTour("2026-12-26",actions,seen)).toBe(true);
  const marked=markDailyTourSeen("2026-12-26",actions,seen);
  expect(shouldOpenDailyTour("2026-12-26",actions,marked)).toBe(false);
  const resultOnly=dailyTourActions([],null,0,{...after,kind:"deposited"},receipt);
  expect(shouldOpenDailyTour("2026-12-27",resultOnly,marked)).toBe(false);
  const next=markDailyTourSeen("2026-12-27",[],marked);
  expect(next.results).toEqual(["2026-12-26"]);
  expect(shouldOpenDailyTour("2026-12-27",resultOnly,next)).toBe(false);
 });
 it("unranked deposit is readable but not treated as a prize; previous-day validation",()=>{
  const actions=dailyTourActions([],null,0,{...after,kind:"deposited"},{day:"2026-12-26",rank:null,points:null});
  expect(actions[0]).toMatchObject({kind:"arena",currentOpen:false,result:{rank:null,points:null}});
  expect(shouldOpenDailyTour("2026-12-26",actions,null)).toBe(false);
  expect(dailyTourActions([],null,0,{kind:"unavailable"},receipt)).toEqual([]);
  expect(dailyTourActions([],null,0,{...after,kind:"deposited"},{...receipt,day:"2026-12-25"})).toEqual([]);
 });
 it("opt out is local, leaves critical and arena actions intact",()=>{
  expect(parseDailyReminderPreference(null)).toBe(true);
  expect(parseDailyReminderPreference("off")).toBe(false);
  expect(parseDailyReminderPreference(null,false)).toBe(false);
  const actions=dailyTourActions(getDailyCulture([run("prepare","available")],iso(now)),null,2,after,receipt);
  expect(actions).toHaveLength(3);
  expect(shouldOpenDailyTour("2026-12-26",actions,null,false)).toBe(false);
  expect(shouldOpenDailyTour("2026-12-26",actions,null,true)).toBe(true);
  expect(parseDailyTourSeen(JSON.stringify({day:"2026-12-26",keys:["culture"]}))?.results).toEqual([]);
 });
});

it("retains shown result receipts after a reset while keeping the new save's activity keys distinct",()=>{
 const seen=mergeDailyTourSeen("2026-12-27",null,null,parseDailyResultReceipts('["2026-12-26"]'));
 const action=dailyTourActions([],null,0,{...open,kind:"deposited",day:"2026-12-27"},{day:"2026-12-26",rank:2,points:64.5});
 expect(shouldOpenDailyTour("2026-12-27",action,seen)).toBe(false);
 expect(mergeDailyTourSeen("2026-12-27",{day:"2026-12-27",keys:["a"]},{day:"2026-12-27",keys:["b"],results:["2026-12-26"]},[])?.keys).toEqual(["a","b"]);
 expect(shouldOpenDailyTour("2026-12-27",action,null)).toBe(true);
});

it("does not ask for a second jury on an evaluated or exhausted lot",()=>{
 const base={flowerId:"f",flowerStatus:"available",projection:{stage:"ready",capacity:{overflowUnits:0,totalUnits:100}}};
 const snapshot={lots:[{...base,individualJury:{scoreTenths:83}},{...base,flowerId:"empty",projection:{stage:"ready",capacity:{overflowUnits:0,totalUnits:0}}}]} as unknown as KqStorageSnapshot;
 expect(dailyTourActions([],snapshot,0,undefined)).toEqual([]);
 expect(dailyTourActions([],snapshot,1,undefined)[0]).toMatchObject({kind:"lot",matured:false,count:1});
});
