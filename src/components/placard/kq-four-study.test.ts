import {describe,expect,it} from "vitest";
import {advance,branches,initialStudy,recover,section,type Study} from "./kq-four-study";

const four=()=>({...initialStudy(),stage:3});
function grow(s:Study,count:number){
 for(let i=0;i<count;i++)s=advance(s);
 return s;
}
const branch=(s:Study,key:string)=>branches(s).find(b=>b.key===key)!;
const reload=(s:object)=>recover(JSON.stringify({version:1,...s}));

describe("illustration 2D isolée",()=>{
 it("conserve les quatre axes et leur identité à travers les poses",()=>{
  const s=four();
  let next=s;
  for(const key of ["0","1","2","3"])next=section(next,key,Number(key)%2);
  next=grow(next,7);
  expect(branches(next)).toHaveLength(12);
  for(const b of branches(s)){
   const current=branch(next,b.key);
   expect(current.j).toEqual(b.j);
   expect(current.points).toEqual(b.points);
   expect(branch(next,b.key+":0").j).toEqual(b.joins[current.cut!.level]);
  }
  expect(branches({...reload({...next,stage:0}),stage:3})).toEqual(branches(next));
 });
 it("fige le nœud retaillé au quatrième relevé sans bloquer sa voisine",()=>{
  const state=grow(section(four(),"1",1),4);
  const old=branch(state,"1:0"),cut=section(state,"1:0",0),after=grow(cut,4);
  expect(branch(after,"1:0").points).toEqual(old.points);
  expect(branch(after,"1:0:1").j).toEqual(old.joins[0]);
  expect(branch(after,"1:1").scale).toBeGreaterThan(branch(state,"1:1").scale);
  expect(branch(after,"1:1").j).toEqual(branch(state,"1:1").j);
  expect(branches(reload(after))).toEqual(branches(after));
 });
 it("permet une succession de tailles des deux côtés sans plafond de génération",()=>{
  let state=four(),key="3";
  for(let i=0;i<24;i++){
   const before=branch(state,key);
   state=section(state,key,i%2);
   expect(section(state,key,i%2)).toBe(state);
   state=grow(state,3);
   expect(section(state,key+":0",0)).toBe(state);
   state=reload(advance(state));
   for(const wing of [0,1]){
    expect(branch(state,key+":"+wing).j).toEqual(before.joins[i%2]);
    expect(branch(state,key+":"+wing).ready).toBe(true);
   }
   key+=":"+(i%2);
  }
  expect(new Set(branches(state).map(b=>b.key)).size).toBe(52);
 });
 it("pivote la descendance solidaire autour de la même attache",()=>{
  const state=grow(section(grow(section(four(),"0",1),7),"0:0",1),7);
  const bent=reload({...state,angles:{"0:0":.55}});
  const a=branch(state,"0:0:1"),b=branch(bent,"0:0:1");
  expect(branch(bent,"0:1")).toEqual(branch(state,"0:1"));
  expect(branch(bent,"0:0").j).toEqual(branch(state,"0:0").j);
  expect(b.j).toEqual(branch(bent,"0:0").joins[1]);
  expect(b.angle-a.angle).toBeCloseTo(.55);
  expect(b.j).not.toEqual(a.j);
 });
 it("ignore les données locales invalides et les références orphelines",()=>{
  expect(recover("{")).toEqual(initialStudy());
  for(const bad of [
   {stage:4},{cuts:{"2:1":{level:0,readings:1,frozen:4}}},
   {cuts:{"1":{level:0,readings:1.2}}},{angles:{"1:1":.5}},{angles:{"2":999}},
  ])expect(reload({...four(),...bad})).toEqual(initialStudy());
 });
});
