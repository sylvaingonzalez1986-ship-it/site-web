import {describe,expect,it} from "vitest";
import {advancePlantCutReading,applyPlantCut,findPlantCut,initialPlantCutState as empty,previewPlantCut,previewPlantDefoliation,visiblePlant,type PlantGraph} from "./kq-bed-cut-graph";
const g:PlantGraph={
 stems:[
 {id:"bas",parent:null,from:{x:50,y:100},to:{x:50,y:75}},
 {id:"milieu",parent:"bas",from:{x:50,y:75},to:{x:50,y:50}},
 {id:"haut",parent:"milieu",from:{x:50,y:50},to:{x:50,y:25}}],
 leaves:[
 {id:"feuille-basse",segment:"bas",attach:.75,center:{x:70,y:76},radius:9},
 {id:"feuille-milieu",segment:"milieu",attach:.8,center:{x:64,y:55},radius:9},
 {id:"feuille-haute",segment:"haut",attach:.8,center:{x:80,y:31},radius:6}],
 shoots:[
 {id:"a",segment:"milieu",attach:.3,point:{x:64,y:70},rate:.18},
 {id:"b",segment:"bas",attach:.85,point:{x:38,y:76},rate:.27}]
};
describe("coupe libre du bac 2D",()=>{
 it("touche un vrai point, sectionne au milieu et préserve ce qui reste sous la coupe",()=>{
  const cut=findPlantCut(g,empty,"stem",{x:51,y:62.5},3);
  expect(cut).toEqual({kind:"stem",id:"milieu",at:.5});
  const p=previewPlantCut(g,empty,cut!,{x:64,y:0});
  expect(p.leafLoss).toEqual(["feuille-milieu","feuille-haute"]);
  expect(p.stemLoss).toEqual(["milieu","haut"]);
  expect(visiblePlant(g,p.after).stems.map(s=>[s.id,s.limit])).toEqual([["bas",1],["milieu",.5]]);
  expect(visiblePlant(g,p.after).shoots.map(s=>s.id)).toEqual(["a","b"]);
  expect(visiblePlant(g,empty).stems).toHaveLength(3);
  expect(findPlantCut(g,p.after,"stem",{x:50,y:35},3)).toBeNull();
  expect(findPlantCut(g,empty,"stem",{x:80,y:25},3)).toBeNull();
 });
 it("deux hauteurs produisent des ports différents",()=>{
  const low=previewPlantCut(g,empty,{kind:"stem",id:"milieu",at:.5},{x:64,y:0});
  const high=previewPlantCut(g,empty,{kind:"stem",id:"haut",at:.5},{x:64,y:0});
  expect(low.leafLoss).toEqual(["feuille-milieu","feuille-haute"]);
  expect(high.leafLoss).toEqual(["feuille-haute"]);
  expect(visiblePlant(g,low.after).stems.length).toBeLessThan(visiblePlant(g,high.after).stems.length);
 });
 it("la même feuille ne produit pas le même effet selon la position de la lumière",()=>{
  const cut={kind:"leaf",id:"feuille-milieu"} as const;
  const a=previewPlantCut(g,empty,cut,{x:64,y:0}),b=previewPlantCut(g,empty,cut,{x:99,y:0});
  expect(a.gains).toEqual(["a"]);
  expect(b.gains).toEqual([]);
  const double={...g,leaves:[...g.leaves,{...g.leaves[1],id:"second-masque",center:{x:64,y:36}}]};
  expect(previewPlantCut(double,empty,cut,{x:64,y:0}).gains).toEqual([]);
  expect(visiblePlant(g,a.after).stems).toHaveLength(3);
 });
 it("prévisualise sans avancer et laisse les départs éclairés croître à des rythmes distincts",()=>{
  const cut={kind:"stem",id:"milieu",at:.51} as const;
  const camera={x:48,y:-10};
  const cutState=applyPlantCut(g,empty,cut);
  expect(cutState.lengths).toEqual({});
  const a=advancePlantCutReading(g,cutState,camera),b=advancePlantCutReading(g,a,camera);
  expect(a.lengths.a).toBeGreaterThan(0);
  expect(a.lengths.b).toBeGreaterThan(0);
  expect(a.lengths.a).not.toBe(a.lengths.b);
  expect(b.lengths.a).toBeGreaterThan(a.lengths.a);
  expect(applyPlantCut(g,cutState,cut)).toBe(cutState);
 });
 it("effeuille sous le trait selon l’attache, avec coût croissant et sans toucher les tiges",()=>{
  const example={...g,leaves:g.leaves.map(l=>l.id==="feuille-milieu"?{...l,center:{x:65,y:93}}:l)};
  const lamp={x:64,y:0};
  const low=previewPlantDefoliation(example,empty,70,lamp),high=previewPlantDefoliation(example,empty,45,lamp);
  expect(low.leafLoss).toEqual(["feuille-basse"]);
  expect(high.leafLoss).toEqual(["feuille-basse","feuille-milieu"]);
  expect(high.workMinutes).toBeGreaterThan(low.workMinutes);
  expect(visiblePlant(example,high.after).stems).toEqual(visiblePlant(example,empty).stems);
  expect(visiblePlant(example,high.after).shoots).toEqual(visiblePlant(example,empty).shoots);
  expect(previewPlantDefoliation(example,high.after,45,lamp).workMinutes).toBe(0);
  expect(previewPlantDefoliation(example,empty,NaN,lamp).after).toBe(empty);
 });
});
