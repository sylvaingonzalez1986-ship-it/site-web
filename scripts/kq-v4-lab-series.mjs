// Run using Node 24, strip-types enabled. Completely fictitious game model.
import {writeFileSync,mkdirSync} from 'node:fs';
import {advanceLab,labCycleReading,newLab,validLab} from '../src/lib/kq-bed-v4-lab.ts';
import assert from 'node:assert/strict';
const out=process.argv[2]||'output/bed-v4-lab';mkdirSync(out,{recursive:true});
const E=['n','p','k','mg'];
const profiles=[{name:'initial équilibré',stock:{n:120,p:120,k:120,mg:120}},{name:'initial hétérogène',stock:{n:180,p:80,k:150,mg:60}},{name:'initial limité',stock:{n:64,p:64,k:64,mg:64}}];
const patterns=[{name:'stable',at:()=> 'calm'},{name:'intermittent',at:t=>t%7<3?'disrupted':'calm'},{name:'perturbé',at:t=>t%5===0?'calm':'disrupted'}];
const policies=[
 {name:'Sorties intégrales',action:()=>({disposition:'export',companion:true})},
 {name:'Conserver',action:()=>({disposition:'retain',companion:true})},
 {name:'Stocker sans reprendre',action:()=>({disposition:'store',companion:true})},
 {name:'Stocker puis reprendre',action:s=>({disposition:'store',companion:true,reclaim:s.turn%4===0&&s.turn>0})},
 {name:'Entretien régulier',action:s=>({disposition:'retain',companion:true,maintenance:s.turn%2===0})},
 {name:'Entretien et achats',action:s=>({disposition:'retain',companion:true,maintenance:s.turn%2===0,buy:s.turn%8===0})},
 {name:'Sorties + achats',action:s=>({disposition:'export',companion:true,buy:s.turn%4===0})},
 {name:'Sans compagne',action:()=>({disposition:'retain',companion:false})},
 {name:'Alternance de présence',action:s=>({disposition:'retain',companion:Math.floor(s.turn/4)%2===0})},
 {name:'Entretien ponctuel',action:s=>({disposition:'retain',companion:true,maintenance:s.structure<45})},
 {name:'Entretien + stockage',action:s=>({disposition:'store',companion:true,maintenance:s.structure<45,reclaim:s.turn%4===0&&s.turn>0})},
 {name:'Achats par carte',action:s=>({disposition:'retain',companion:true,buy:s.turn%4===0})},
];
const defaultAction={weather:'calm',disposition:'retain',companion:true,buy:false,reclaim:false,maintenance:false};
const stats=[];const series=[];let balanceChecks=0,receiptChecks=0,flowChecks=0,costChecks=0;
function independentlyAudit(s){
 // Independent replay of the immutable journal, not a call to validLab or advanceLab.
 const pools=Object.fromEntries(Object.keys(s.pools).map(k=>[k,Object.fromEntries(E.map(e=>[e,k==='available'?Math.floor(s.opening[e]/2):k==='slow'?s.opening[e]-Math.floor(s.opening[e]/2):0]))]));
 const inputs=Object.fromEntries(E.map(e=>[e,0]));let credits=s.openingCredits,earned=0,spent=0,cycleExports=0,expectedTurn=0;
 const keys=new Set();
 for(const r of s.receipts){
  const [expected,, ,buy,reclaim,maintenance]=JSON.parse(r.fingerprint);assert.equal(expected,expectedTurn++);assert.ok(!keys.has(r.key));keys.add(r.key);
  assert.equal(r.spent,(buy?8:0)+(reclaim?1:0)+(maintenance?3:0));assert.ok(r.spent>=0&&r.spent<=credits);credits-=r.spent;spent+=r.spent;
  assert.equal(r.flows.filter(f=>f.from==='external').length,buy?1:0);
  for(const f of r.flows){
   assert.notEqual(f.from,'exports');assert.ok(f.from!==f.to);
   for(const e of E){const q=f.points[e];assert.ok(Number.isSafeInteger(q)&&q>=0);if(f.from==='external'){inputs[e]+=q;}else{assert.ok(pools[f.from][e]>=q);pools[f.from][e]-=q;}pools[f.to][e]+=q;if(f.to==='exports')cycleExports+=q;flowChecks++;}
  }
  assert.equal(r.earned,r.turn%4===0?Math.floor(cycleExports/12):0);if(r.turn%4===0)cycleExports=0;credits+=r.earned;earned+=r.earned;receiptChecks++;
 }
 assert.deepEqual(pools,s.pools);assert.deepEqual(inputs,s.inputs);assert.equal(credits,s.credits);assert.equal(earned,s.earned);assert.equal(spent,s.spent);costChecks++;
}
for(const [i,p] of profiles.entries())for(const [j,w] of patterns.entries())for(const [k,policy] of policies.entries()){
 let s=newLab(p.stock,160),denied=0;const cycles=[];
 for(let t=0;t<80;t++){
  const command={...defaultAction,...policy.action(s),key:`${i}-${j}-${k}-${t}`,expectedTurn:s.turn,weather:w.at(t)};
  const cost=(command.buy?8:0)+(command.reclaim?1:0)+(command.maintenance?3:0);
  if(cost>s.credits){denied++;command.buy=false;command.reclaim=false;command.maintenance=false;}
  const next=advanceLab(s,command);assert.ok(validLab(next));assert.equal(advanceLab(next,command),next);s=next;
  for(const e of E){assert.equal(s.opening[e]+s.inputs[e],Object.values(s.pools).reduce((n,p)=>n+p[e],0));balanceChecks++;}
  if((t+1)%4===0)cycles.push(labCycleReading(s));
 }
 independentlyAudit(s);
 const id=`lab-${i}-${j}-${k}`;const end=cycles.at(-1),by10=cycles[9];
 series.push({id,label:`${policy.name} · ${p.name} · ${w.name}`,cycles});
 const sum=(p)=>Object.values(p).reduce((n,v)=>n+v,0);
 stats.push({id,policy:policy.name,profile:p.name,pattern:w.name,cycle10:{...by10.observations,reserve:sum(by10.accounts.available)+sum(by10.accounts.slow)},cycle20:{...end.observations,reserve:sum(end.accounts.available)+sum(end.accounts.slow),retained:sum(end.accounts.litter)+sum(end.accounts.stored)+sum(end.accounts.organisms)+sum(end.accounts.companions)},denied,zero:sum(end.delta)===0});
}
// Check competing objectives rather than stack arbitrary weights or pretend a real output.
const objectives=['demandCovered','structure','credits','reserve','exported'];
let fronts=[];for(const p of profiles)for(const w of patterns){const cases=stats.filter(s=>s.profile===p.name&&s.pattern===w.name);const pareto=cases.filter(x=>!cases.some(y=>x!==y&&objectives.every(o=>y.cycle20[o]>=x.cycle20[o])&&objectives.some(o=>y.cycle20[o]>x.cycle20[o])));fronts.push({profile:p.name,pattern:w.name,front:pareto.map(s=>s.policy)});}
const result={schema:'kq-v4-conservation-1',mode:'lab-fictional',unit:'game-points',source:{commit:null,provenance:'Moteur expérimental V4 de jeu, scénarios synthétiques ; aucune donnée de joueur, ni mesure réelle, ni simulation du moteur SQL V3.',measured:false},series};
writeFileSync(`${out}/bilans-v4.json`,JSON.stringify(result));writeFileSync(`${out}/v4-series-summary.json`,JSON.stringify({status:'pass',configurations:series.length,cycles:series.length*20,turns:series.length*80,balanceChecks,receiptChecks,flowChecks,costChecks,objectives,fronts,stats},null,2));
console.log(JSON.stringify({configurations:series.length,cycles:series.length*20,turns:series.length*80,balanceChecks,receiptChecks,flowChecks,costChecks,frontSizes:fronts.map(f=>f.front.length)},null,2));
