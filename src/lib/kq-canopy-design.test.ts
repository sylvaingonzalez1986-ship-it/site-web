import {test} from "vitest";
import assert from "node:assert/strict";
import {advanceCanopy,planCanopy,readCanopy,startCanopy,type CanopyAction,type CanopyContext,type CanopyState} from "./kq-canopy-design";
const growing:CanopyContext={stage:"croissance",vigor:75};
const late:CanopyContext={stage:"floraison",vigor:75};
function plan(state:CanopyState,action:CanopyAction,context=growing){
 const result=planCanopy(state,action,context);if(!result.ok)throw Error(result.reason);return result;
}
test("garder les feuilles est neutre ; un retrait gagne de la lumière mais enlève une feuille",()=>{
 const initial=startCanopy(1), after=plan(initial,{kind:"leaf",id:"s1"});
 assert.equal(initial.shoots[0].leaves,4);
 assert.equal(after.after.leaves,after.before.leaves-1);
 assert.ok(after.after.lowerLight!>after.before.lowerLight!);
 assert.equal(after.after.liveTips,after.before.liveTips);
});
test("la même coupe fatigue davantage un jeune plant que le témoin vigoureux",()=>{
 const initial=startCanopy(1),cmd={kind:"leaf",id:"s1"} as const;
 assert.ok(plan(initial,cmd,{stage:"installation",vigor:30}).after.stress>plan(initial,cmd).after.stress);
});
test("un effeuillage intégral ne donne pas une meilleure plante malgré le bas éclairé",()=>{
 let state=startCanopy(1);
 for(const shoot of state.shoots)for(let i=0;i<shoot.leaves;i++)state=plan(state,{kind:"leaf",id:shoot.id}).next;
 assert.equal(readCanopy(state).usefulLeaves,0);
 assert.equal(readCanopy(state).lowerLight,100);
 assert.ok(readCanopy(state).stress>50);
});
test("un sommet ne se dédouble pas instantanément, ni tard en floraison",()=>{
 const initial=startCanopy(1),cmd={kind:"tip",id:"s1"} as const;
 assert.equal(planCanopy(initial,cmd,late).ok,false);
 const cut=plan(initial,cmd).next;
 assert.equal(readCanopy(cut).liveTips,2);
 assert.equal(readCanopy(advanceCanopy(cut,1,growing)).liveTips,2);
 assert.equal(readCanopy(advanceCanopy(cut,2,growing)).liveTips,4);
 assert.equal(readCanopy(advanceCanopy(cut,2,late)).liveTips,2);
});
test("un seul bourgeon disponible donne un seul nouveau départ",()=>{
 const cut=plan(startCanopy(1),{kind:"tip",id:"s2"}).next;
 assert.equal(advanceCanopy(cut,2,growing).shoots.filter(s=>s.parent==="s2").length,1);
});
test("supprimer une branche supprime ses descendants et ne touche pas les voisines",()=>{
 const cut=plan(startCanopy(1),{kind:"tip",id:"s2"}).next, grown=advanceCanopy(cut,2,growing);
 const cleaned=plan(grown,{kind:"thin",id:"s2"}).next;
 assert.deepEqual(cleaned.shoots.map(s=>s.id),["s1","s3"]);
 assert.equal(planCanopy(cleaned,{kind:"leaf",id:"s2"},growing).ok,false);
});
test("le tuteur ne redistribue pas la lumière ; le filet n’a d’effet qu’avec un déplacement",()=>{
 const initial=startCanopy(1),tied={kind:"tie",id:"s1",strip:2} as const;
 const stake=plan(initial,{kind:"support",support:"stake"});
 const net=plan(initial,{kind:"support",support:"net"});
 assert.equal(net.after.lowerLight,stake.after.lowerLight);
 assert.equal(planCanopy(stake.next,tied,growing).ok,false);
 assert.ok(plan(net.next,tied).after.lowerLight!>net.after.lowerLight!);
 assert.equal(planCanopy(net.next,tied,late).ok,false);
});
test("densité et ombre sont liées mais le prototype ne fabrique pas un rendement ni un taux",()=>{
 const sparse=readCanopy(startCanopy(1)),dense=readCanopy(startCanopy(3));
 assert.ok(dense.lowerLight!<sparse.lowerLight!);
 assert.equal("yield" in dense,false);assert.equal("cbd" in dense,false);
});
test("relevé répété sans effet ; rattrapage équivalent sur la même fenêtre",()=>{
 const cut=plan(startCanopy(1),{kind:"tip",id:"s1"}).next;
 assert.equal(advanceCanopy(cut,0,growing),cut);
 assert.deepEqual(advanceCanopy(cut,5,growing),advanceCanopy(advanceCanopy(cut,2,growing),5,growing));
});
