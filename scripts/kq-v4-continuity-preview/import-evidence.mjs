import {readFile,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
const input=process.argv[2];if(!input)throw new Error("Usage : node scripts/kq-v4-continuity-preview/import-evidence.mjs rapport.json");
const r=JSON.parse(await readFile(input,"utf8"));
assert.ok(r.scope?.includes("isolated fictitious"));
assert.equal(r.snapshots?.length,3);assert.equal(r.final.cycles,3);assert.equal(r.final.lots.length,3);
const runMap=new Map(r.snapshots.map(s=>[s.run,"cycle-"+s.cycle]));
const lotMap=new Map(r.snapshots.map(s=>[s.receipt.flowerId,"lot-"+s.cycle]));
const phases=["before","sow","picked","complete","stored","ready"];
function reading(s){
 return {label:s.label,at:s.at,cashCents:s.cashCents,workMinutes:s.workMinutes,reserve:s.reserve,revision:s.revision,cycles:s.cycles,
  activeRun:s.activeRun?runMap.get(s.activeRun)??null:null,careDue:s.careDue,resources:s.resources,markers:s.markers.map(m=>({...m,runId:m.runId?runMap.get(m.runId):undefined})),
  lots:s.lots.map(l=>({flower_id:lotMap.get(l.flower_id)??"lot-non-nommé",original_units:l.original_units,receipt:l.receipt&&{units:l.receipt.units,transferredAt:l.receipt.transferredAt}}))};
}
const snapshots=r.snapshots.map(s=>{
 assert.equal(s.tidyReceipts,1);assert.equal(s.receipt.replayed,false);assert.ok(s.receipt.units>0);
 return {cycle:s.cycle,run:runMap.get(s.run),...Object.fromEntries(phases.map(p=>[p,reading(s[p])])),receipt:{units:s.receipt.units,replayed:s.receipt.replayed},tidyReceipts:s.tidyReceipts};
});
const out={scope:r.scope,clock:r.clock,provenance:"rpc-verified",snapshots,final:reading(r.final),
 missing:["Semis public non testé : le scénario insère une culture fictive puis utilise les transitions du jeu.",
 "Équipement de séchage et bocaux de test installés par le témoin : leur prix et leur achat ne sont pas inclus.",
 "Aucune vente jouée. Les masses sont celles des reçus d’origine, pas une projection de stock vendable.",
 "Même graine et scénario de secours fictif pour les trois cultures : un rendement identique ne démontre pas que la réserve reste suffisante.",
 "Pilotes V4 de traçabilité minérale et sénescence non activés dans cette chaîne ; recyclage V3 non enrôlé. Leurs tests sont distincts.",
 "Horloge de recette contrôlée et graines de jeu synthétiques ; aucune donnée physique ou réelle."]};
await writeFile("scripts/kq-v4-continuity-preview/evidence.json",JSON.stringify(out,null,2));
console.log("Témoin importé :",snapshots.map(s=>({cycle:s.cycle,units:s.receipt.units,lots:s.ready.lots.length,cash:s.ready.cashCents})));
