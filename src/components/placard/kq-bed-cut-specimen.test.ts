import {describe,expect,it} from "vitest";
import {type PlantCutState,applyPlantCut,findPlantCut,initialPlantCutState as empty,litPlantShoots,visiblePlant} from "./kq-bed-cut-graph";
import {advanceTrialBranches,findFreeSpecimenCut,freeCutSpecimen,moveTrialBranch,trialBranchHandles,trialLamp} from "./kq-bed-cut-specimen";
describe("plant illustré et rameaux",()=>{
 it("des points déjà attachés restent après une section intermédiaire",()=>{
  const graph=freeCutSpecimen(empty);
  const mid=applyPlantCut(graph,empty,{kind:"stem",id:"tronc3",at:.5});
  const survivor=visiblePlant(graph,mid);
  expect(survivor.stems.map(s=>s.id)).toEqual(["tronc1","tronc2","tronc3"]);
  expect(survivor.shoots.some(s=>s.id==="p2")).toBe(true);
  expect(survivor.shoots.some(s=>s.id==="p3")).toBe(true);
 });
 it("deux gestes sur le même entre-nœud visent sa coupe médiane, sans proposer la base",()=>{
  const graph=freeCutSpecimen(empty);
  const stem=graph.stems.find(s=>s.id==="tronc3")!;
  const point=(t:number)=>({x:stem.from.x+(stem.to.x-stem.from.x)*t,y:stem.from.y+(stem.to.y-stem.from.y)*t});
  expect(findFreeSpecimenCut(graph,empty,"stem",point(.22),6)).toEqual({kind:"stem",id:"tronc3",at:.5});
  expect(findFreeSpecimenCut(graph,empty,"stem",point(.81),6)).toEqual({kind:"stem",id:"tronc3",at:.5});
  expect(findFreeSpecimenCut(graph,empty,"stem",{x:499,y:105},6)).toBeNull();
 });
 it("un gourmand développé devient un vrai segment sélectionnable, préservé si sa base est sous la coupe",()=>{
  const state={...empty,limits:{tronc3:.5},lengths:{p2:.6}};
  const graph=freeCutSpecimen(state);
  const branch=visiblePlant(graph,state).stems.find(s=>s.id==="rameau2")!;
  expect(branch.parentAt).toBe(0);
  const mid={x:(branch.from.x+branch.to.x)/2,y:(branch.from.y+branch.to.y)/2};
  expect(findPlantCut(graph,state,"stem",mid,3)).toMatchObject({kind:"stem",id:"rameau2"});
  const cut=applyPlantCut(graph,state,{kind:"stem",id:"rameau2",at:.5});
  expect(visiblePlant(graph,cut).stems.some(s=>s.id==="ext2")).toBe(false);
  expect(visiblePlant(graph,cut).stems.find(s=>s.id==="tronc3")?.limit).toBe(.5);
 });

 it("oriente seulement le rameau choisi autour de son point d’attache",()=>{
  const state={...empty,limits:{tronc3:.5},lengths:{p2:.6,p3:.6}};
  const before=trialBranchHandles(state);
  const turned=moveTrialBranch(state,"p2",.7);
  const after=trialBranchHandles(turned);
  expect(after[0].base).toEqual(before[0].base);
  expect(after[0].tip).not.toEqual(before[0].tip);
  expect(after[1]).toEqual(before[1]);
  expect(visiblePlant(freeCutSpecimen(turned),turned).stems.length).toBe(visiblePlant(freeCutSpecimen(state),state).stems.length);
  expect(moveTrialBranch(state,"non",.7)).toBe(state);
  expect(moveTrialBranch(state,"p2",NaN)).toBe(state);
 });
 it("fait pousser deux branches à trois étages de feuilles, attachés aux vrais segments",()=>{
  const initial={...empty,limits:{tronc3:.5}};
  let state:PlantCutState=initial;
  for(let n=0;n<14;n++)state=advanceTrialBranches(state);
  const graph=freeCutSpecimen(state),shape=visiblePlant(graph,state);
  expect(trialBranchHandles(state).map(b=>b.id)).toEqual(["p2","p3"]);
  for(const id of ["p2","p3"]){
   const leaves=shape.leaves.filter(l=>l.ownerShoot===id);
   expect(new Set(leaves.map(l=>l.segment)).size).toBe(3);
   expect(leaves).toHaveLength(6);
  }
  const clipped=applyPlantCut(graph,state,{kind:"stem",id:"ext2",at:.5});
  const after=visiblePlant(graph,clipped);
  expect(after.leaves.filter(l=>l.ownerShoot==="p2").map(l=>l.segment)).toEqual(["rameau2","rameau2"]);
  expect(after.leaves.filter(l=>l.ownerShoot==="p3")).toHaveLength(6);
 });
 it("recalcule l’ombre sur les départs après un déplacement",()=>{
  const state={...empty,limits:{tronc3:.5},lengths:{p2:.85,p3:.85}};
  const variants=trialBranchHandles(state).flatMap(({id})=>[-1,-.75,-.4,0,.4,.75,1].map(angle=>{
   const moved=moveTrialBranch(state,id,angle);
   return litPlantShoots(freeCutSpecimen(moved),moved,trialLamp);
  }));
  expect(new Set(variants.map(x=>x.join(","))).size).toBeGreaterThan(1);
 });
});
