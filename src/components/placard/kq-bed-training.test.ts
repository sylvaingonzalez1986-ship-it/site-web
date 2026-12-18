import {describe,expect,it} from "vitest";
import {kqBedCanopyLayout} from "./kq-bed-canopy";
import {EMPTY_KQ_BED_TRAINING as empty,nearestBedTrainingTarget,reviseBedTraining} from "./kq-bed-training";
const plant={phase:2,shoot:.83,stretch:.61,late:0,flowers:[]};
describe("interactive visual bed",()=>{
 it("a supported stem stays anchored and only the selected branch is moved",()=>{
  const base=kqBedCanopyLayout(plant,0,empty)!;
  const withStake=reviseBedTraining(empty,{kind:"stake",side:1});
  const visible=kqBedCanopyLayout(plant,0,withStake)!;
  const marker=visible.targets!.find(x=>x.tool==="tie")!;
  expect(reviseBedTraining(empty,{kind:"gesture",tool:"tie",id:marker.id})).toBe(empty);
  expect(reviseBedTraining(withStake,{kind:"gesture",tool:"tie",id:"branch-1/-1"})).toBe(withStake);
  const drawn=kqBedCanopyLayout(plant,0,reviseBedTraining(withStake,{kind:"gesture",tool:"tie",id:marker.id}))!;
  expect(drawn.base).toEqual(base.base);expect(drawn.stem).toEqual(base.stem);
  expect(drawn.branches.length).toBe(base.branches.length);
  expect(drawn.ties?.anchor.x).toBe(drawn.stake?.foot.x);
  expect(drawn.targets?.find(x=>x.id===marker.id)?.x).not.toBe(marker.x);
 });
 it("removes precisely one leaf group and does not create a fork",()=>{
  const base=kqBedCanopyLayout(plant,0,empty)!;
  const target=base.targets!.find(x=>x.tool==="leaf")!;
  const next=reviseBedTraining(empty,{kind:"gesture",tool:"leaf",id:target.id});
  const cut=kqBedCanopyLayout(plant,0,next)!;
  expect(cut.leaves.length).toBe(base.leaves.length-5);
  expect(cut.stem).toEqual(base.stem);expect(cut.cut).toBeUndefined();
  expect(cut.targets!.some(x=>x.id===target.id)).toBe(false);
  expect(reviseBedTraining(next,{kind:"gesture",tool:"leaf",id:target.id})).toBe(next);
 });
 it("retires leaf targets at the trial limit and preserves the other gestures",()=>{
  const layout=(state:typeof empty)=>kqBedCanopyLayout(plant,0,state)!;
  const leaves=layout(empty).targets!.filter(t=>t.tool==="leaf");
  expect(leaves.length).toBeGreaterThan(5);
  const capped=leaves.slice(0,5).reduce((state,{id})=>reviseBedTraining(state,{kind:"gesture",tool:"leaf",id}),empty);
  expect(capped.leaves).toHaveLength(5);
  expect(reviseBedTraining(capped,{kind:"gesture",tool:"leaf",id:leaves[5].id})).toBe(capped);
  const after=layout(reviseBedTraining(capped,{kind:"stake",side:1}));
  expect(after.targets!.some(t=>t.tool==="leaf")).toBe(false);
  expect(after.targets!.some(t=>t.tool==="tie")).toBe(true);
  expect(after.targets!.some(t=>t.tool==="tip")).toBe(true);
  expect(after.leaves.some(t=>t.id===leaves[5].id+"-0")).toBe(true);
 });
 it("keeps the cut visible and grows two offshoots on successive fictional readings",()=>{
  const base=kqBedCanopyLayout(plant,0,empty)!;
  const pruned=reviseBedTraining(empty,{kind:"gesture",tool:"tip",id:"apex"});
  const drawA=kqBedCanopyLayout(plant,0,pruned)!;
  const grown=reviseBedTraining(pruned,{kind:"observation"});
  const drawB=kqBedCanopyLayout(plant,0,grown)!;
  const growAgain=reviseBedTraining(grown,{kind:"observation"});
  const drawC=kqBedCanopyLayout(plant,0,growAgain)!;
  const leaves=(shape:typeof drawA)=>shape.leaves.filter(x=>x.id.startsWith("reprise"));
  expect(drawA.cut).not.toEqual(base.tip);expect(drawA.tip.y).toBeGreaterThan(base.tip.y);
  expect(drawB.cut).toEqual(drawA.cut);expect(leaves(drawA)).toHaveLength(0);
  expect(new Set(leaves(drawB).map(x=>x.origin.x)).size).toBe(2);
  const starts=drawB.branches.filter(b=>b.axillaryRestart);
  expect(starts.every(b=>b.begin.y>drawA.tip.y)).toBe(true);
  expect(starts).toHaveLength(2);
  expect(starts[0].begin.y).not.toBe(starts[1].begin.y);
  expect(drawB.stem).toEqual(drawA.stem);
  expect(drawB.branches.some(b=>b.begin.x===drawB.cut?.x&&b.begin.y===drawB.cut?.y)).toBe(false);
  expect(leaves(drawC)[0].origin.y).toBeLessThan(leaves(drawB)[0].origin.y);
  expect(reviseBedTraining(growAgain,{kind:"observation"})).toBe(growAgain);
 });
 it("does not mistake a different kind of point for the chosen gesture",()=>{
  const layout=kqBedCanopyLayout(plant,0,empty)!;
  expect(nearestBedTrainingTarget(layout.targets!,"tip",layout.tip.x,layout.tip.y,5)?.id).toBe("apex");
  expect(nearestBedTrainingTarget(layout.targets!,"tie",layout.tip.x,layout.tip.y,100)).toBeUndefined();
 });
});
