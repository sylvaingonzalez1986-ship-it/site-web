import {describe, expect, it} from "vitest";
import {branches, initialStudy, type Study} from "./kq-four-study";
import {naturalFloralLayout} from "./kq-plant-floral-layout";

const sample = (bloom=0,induction=0):Study => ({
 ...initialStudy(),progress:{"0":6,"1":6,"2":6,"3":6},
 blooms:{"2":bloom},induction:{"2":induction},
});
const leader = (state:Study) => branches(state).find(b=>b.key==="2")!;

describe("natural flower illustration",()=>{
 it("shows nothing before the recorded floral state",()=>{
  expect(naturalFloralLayout(leader(sample()))).toEqual([]);
 });
 it("places first marks at retained nodes rather than at the tip",()=>{
  const b=leader(sample(.03,.6)), layout=naturalFloralLayout(b);
  expect(layout.length).toBeGreaterThan(2);
  expect(layout.some(s=>s.point===b.tip)).toBe(false);
  for(const n of b.nodes)expect(layout.some(s=>s.point===n.p)).toBe(true);
 });
 it("does not paint an extra projected stamp over a recorded floret",()=>{
  const b=leader(sample(.4,.8));
  b.nodes[0].floret=.2;
  b.nodes[1].status="removed";
  const l=naturalFloralLayout(b);
  expect(l.some(s=>s.point===b.nodes[0].p||s.point===b.nodes[1].p)).toBe(false);
 });
 it("does not erase retained decorations when leaves are removed",()=>{
  const s=sample(.5,1),b=leader(s);
  const after=leader({...s,removed:b.leaves.map(l=>l.id)});
  expect(naturalFloralLayout(after)).toEqual(naturalFloralLayout(b));
 });
 it("retains real geometry after a change of branch angle; no decorations on cut crown",()=>{
  const s=sample(.7,1),b=leader(s);
  const moved=leader({...s,angles:{"2":.4}});
  expect(naturalFloralLayout(moved).map(x=>x.point)).not.toEqual(naturalFloralLayout(b).map(x=>x.point));
  expect(naturalFloralLayout(leader({...s,cuts:{"2":{level:0,readings:1,modern:true}}}))).toEqual([]);
 });
 it("retains the recorded floral quantities and is deterministic without mutating state",()=>{
  const s=sample(.8,1), b=leader(s), before=JSON.stringify({s,b});
  expect(naturalFloralLayout(b)).toEqual(naturalFloralLayout(b));
  expect(naturalFloralLayout(b).every(x=>x.amount===b.bloom&&x.induction===b.induction)).toBe(true);
  expect(JSON.stringify({s,b})).toBe(before);
 });
});
