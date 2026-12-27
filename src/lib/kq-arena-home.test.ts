import {describe,it,expect} from "vitest";
import {projectArenaHome} from "./kq-arena-home";
const day="2026-12-27",now=Date.parse(day+"T14:00:00Z");
const daily={kind:"open" as const,day,now,endsAt:now+21600000};
const weekly=[{id:7,rank:1,pts:450},{id:5,rank:2,pts:350},{id:8,rank:3,pts:100}];
const history=[{day:"2026-12-26",rank:2,pts:50},{day:"2026-12-25",rank:1,pts:100}];
const encounters=[{day:"2026-12-26",id:7},{day:"2026-12-25",id:8}];
const board={day,liveDay:day,now,me:{id:5},history,encounters,weekly,game:null,revision:null,rows:[],entries:[]};
const project=(raw:unknown=board,values:Record<string,unknown>={},state:typeof daily|{kind:"deposited";day:string;now:number;endsAt:number}=daily)=>projectArenaHome(raw,state,()=>key=>values[key]);
describe("single arena entrance, authoritative board",()=>{
 it("takes the server's own week rank and points, not pulse deposits or last day",()=>{
  expect(project()?.weekly).toEqual({kind:"ranked",rank:2,count:3,points:350});
  expect(project()?.play).toBe("ready");
  expect(project({...board,weekly:weekly.slice(0,1),history:[],encounters:[]})?.play).toBe("new");
  expect(project({...board,weekly:[...weekly,{id:5,rank:1,pts:500}]})?.weekly.kind).toBe("unavailable");
 });
 it("resumes only a confirmed game and saved step",()=>{
  expect(project({...board,game:{at:3,over:false},revision:5})).toMatchObject({play:"resume",completedSteps:3});
  expect(project({...board,game:{at:3,over:false},revision:null})?.play).toBe("unknown");
 });
 it("separates lone deposit, zero points and ranked provisional score",()=>{
  const dep={...daily,kind:"deposited" as const};
  expect(project({...board,entries:[{id:5}],rows:[{id:5,rank:null,pts:null}]},{},dep)?.today).toEqual({kind:"unranked",count:0});
  expect(project({...board,entries:[{id:5},{id:7}],rows:[{id:5,rank:2,pts:0},{id:7,rank:1,pts:100}]},{},dep)?.today).toEqual({kind:"ranked",rank:2,points:0,count:2});
 });
 it("keeps explicitly held results protected even with preference false; reveal only the exact day",()=>{
  const flags={"suspense":false,"soir122.2026-12-26.hold":true,"soir122.2026-12-25.hold":true};
  const protectedBoard=project(board,flags);
  expect(protectedBoard?.weekly).toEqual({kind:"protected",days:["2026-12-26","2026-12-25"]});
  expect(protectedBoard?.closed.latestDay).toEqual({day:"2026-12-26",rank:null,points:null,protected:true});
  expect(project(board,{...flags,"soir122.2026-12-26.all":true})?.weekly).toEqual({kind:"protected",days:["2026-12-25"]});
  expect(project(board,{...flags,"soir122.2026-12-26.all":true,"soir122.2026-12-25.seen.8":true})?.weekly.kind).toBe("ranked");
  expect(project(board,{"suspense":false,"soir122.2026-12-26.prepared":true})?.weekly.kind).toBe("ranked");
  expect(project(board,{"soiree121":["2026-12-26"]})?.weekly.kind).toBe("protected");
 });
 it("masks unavailable ledger and malformed protected encounters; rejects stale/wrong cycle",()=>{
  expect(projectArenaHome(board,daily,()=>()=>{throw Error("storage");})?.weekly.kind).toBe("protected");
  expect(project({...board,encounters:[]},{suspense:true})?.weekly.kind).toBe("protected");
  expect(project({...board,now:now-1})).toBeNull();
  expect(project({...board,liveDay:"2026-12-26"})).toBeNull();
 });
});
