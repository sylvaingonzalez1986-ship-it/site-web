import {branchCode} from "./kq-plant-art";
import {type Study,lastReading,exposure,thinImpact,sectionImpact} from "./kq-four-study";

type Reading=ReturnType<typeof exposure>;
export const percent=(n:number)=>n>0&&n<.01?"< 1 %":(n>=1?100:Math.min(99,Math.round(n*100)))+" %";
export const units=(n:number)=>n>0&&n<.01?"< 0,01":n.toFixed(2).replace(".",",");
export const lightLabel=(n:number)=>n===1?"Pleine":n>0?"Partielle":"Ombre";
export function loss(s:Study,key:string,level?:number){
 const impact=level===undefined?thinImpact(s,key):sectionImpact(s,key,level);
 const {branches,leaves,flowers}=impact;
 return [level===undefined?"":"sommet",branches?branches+" rameau"+(branches>1?"x":""):"",leaves?leaves+" feuille"+(leaves>1?"s":""):"",flowers?flowers+" site"+(flowers>1?"s":"")+" en fleurs":""].filter(Boolean).join(", ");
}
export function losesLastLeaf(before:Reading,after:Reading,tool:string) {
 return tool!=="orient" && before.leaves.length>0 && after.leaves.length===0;
}

export function summary(a:Reading,b:Reading,focus?:string){
 const capture=units(a.capture)+(a===b?"":" → "+units(b.capture))+" u.";
 // A nearby site can have a very similar label (2G and 2G²). Keep the
 // confirmation tied to the selected site instead of the biggest gain.
 if(focus&&a!==b)return "Captation "+capture+" · "+focus+" · capacité "+units(a.budget)+" → "+units(b.budget)+" u.";
 const tips=new Map(a.tips.map(t=>[t.key,t]));
 const changes=b.tips.map(t=>({t,delta:t.direct-(tips.get(t.key)?.direct??t.direct)})).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
 const best=changes[0];
 const nodes=new Map(a.nodes.map(n=>[n.id,n]));
 const axil=b.nodes.filter(n=>n.status==="dormant"||n.status==="waking").map(n=>({n,delta:n.direct-(nodes.get(n.id)?.direct??n.direct)})).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))[0];
 const change=axil&&Math.abs(axil.delta)>.001?" · bourgeon "+branchCode(axil.n.childKey)+" "+percent(nodes.get(axil.n.id)!.direct)+" → "+percent(axil.n.direct):"";
 const count=b.tips.filter(t=>t.bloom>0).length+b.nodes.filter(n=>n.floret>0).length;
 const note=a===b?count+" site"+(count===1?"":"s")+" en fleurs":
  best&&Math.abs(best.delta)>.001?"pointe "+branchCode(best.t.key)+" "+percent(tips.get(best.t.key)!.direct)+" → "+percent(best.t.direct):"éclairement des pointes conservées stable";
 return "Captation "+capture+" · "+note+change+(a===b?"":" · capacité "+units(a.budget)+" → "+units(b.budget)+" u.");
}
export function indicators(r:Reading){
 const waking=r.nodes.filter(n=>n.status==="waking").length;
 const weak=r.tips.filter(t=>t.weak).length;
 return waking+" bourgeon"+(waking===1?"":"s")+" en réveil · "+weak+" gourmand"+(weak===1?"":"s")+" possible"+(weak===1?"":"s")+
  " · capacité "+units(r.budget)+" u."+(r.mass>0?" · masse florale "+units(r.mass)+" u. · structure florale "+percent(r.quality)+" · homogénéité "+percent(r.uniformity):"");
}
export function tipRows(a:Reading,b:Reading){
 const tips=new Map(a.tips.map(t=>[t.key,t]));
 return b.tips.map(t=>{
  const before=tips.get(t.key);
  return [branchCode(t.key)+(t.weak?" *":""),lightLabel(t.direct)+" "+(before&&Math.abs(before.direct-t.direct)>.001?percent(before.direct)+" → ":"")+percent(t.direct),percent(t.progress/lastReading),t.bloom?percent(t.bloom):t.induction?"Ind. "+percent(t.induction):"—"];
 });
}
export function nodeRows(a:Reading,b:Reading){
 const nodes=new Map(a.nodes.map(n=>[n.id,n]));
 return b.nodes.map(n=>{
  const before=nodes.get(n.id);
  const state=n.status==="removed"?"Retiré":n.status==="growing"?"Rameau":n.status==="waking"?"Réveil "+percent(n.wake):n.floret?"Fleurs "+percent(n.floret):n.floretInduction?"Ind. "+percent(n.floretInduction):n.drive>0?"Stimulé":"Dormant";
  return [branchCode(n.childKey),n.level?"Haut":"Bas",n.status==="removed"?"—":(before&&Math.abs(before.direct-n.direct)>.001?percent(before.direct)+" → ":"")+percent(n.direct),state];
 });
}
