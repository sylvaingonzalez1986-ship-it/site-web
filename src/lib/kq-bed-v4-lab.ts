/** Experimental Kanab Quest tabletop model. All units, outcomes, action costs and
 * coefficients are invented game points. NOT a crop model, not an agronomic forecast.
 * No production route imports this module. The V3 SQL engine is unchanged. */
export const elements = ["n", "p", "k", "mg"] as const;
export type Element = typeof elements[number];
export type Points = Record<Element, number>;
const accounts = ["available", "slow", "plant", "roots", "companions", "litter", "stored", "microbes", "decomposers", "fauna", "exports"] as const;
export type Account = typeof accounts[number];
type Pools = Record<Account, Points>;
export type Weather = "calm" | "variable" | "disrupted";
export type Disposition = "retain" | "store" | "export";
export type LabAction = {expectedTurn:number;key:string;weather:Weather;disposition:Disposition;buy:boolean;reclaim:boolean;maintenance:boolean;companion:boolean};
export type Transfer = {from:Account|"external";to:Account;points:Points};
export type Receipt = {key:string;fingerprint:string;turn:number;flows:Transfer[];covered:number;asked:number;work:number;spent:number;earned:number};
export type LabState = {version:4;turn:number;opening:Points;inputs:Points;pools:Pools;credits:number;openingCredits:number;spent:number;earned:number;structure:number;pressure:number;activity:number;receipts:Receipt[];covered:number;asked:number;work:number};
const zero=():Points=>({n:0,p:0,k:0,mg:0});
const copy=(p:Points):Points=>({...p});
const map=(fn:(e:Element)=>number):Points=>Object.fromEntries(elements.map(e=>[e,fn(e)])) as Points;
const total=(p:Points)=>elements.reduce((n,e)=>n+p[e],0);
const sum=(values:Points[])=>map(e=>values.reduce((n,p)=>n+p[e],0));
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
const validPoints=(p:Points)=>elements.every(e=>Number.isSafeInteger(p[e])&&p[e]>=0);
const purchasable:Points={n:11,p:9,k:10,mg:6}; // fictional resource card
export function newLab(initial:Points={n:120,p:120,k:120,mg:120},credits=160):LabState {
 if(!validPoints(initial)||!Number.isSafeInteger(credits)||credits<0)throw new Error("invalid lab opening");
 const pools=Object.fromEntries(accounts.map(a=>[a,zero()])) as Pools;
 pools.available=map(e=>Math.floor(initial[e]/2));pools.slow=map(e=>initial[e]-pools.available[e]);
 return {version:4,turn:0,opening:copy(initial),inputs:zero(),pools,credits,openingCredits:credits,spent:0,earned:0,structure:60,pressure:0,activity:0,receipts:[],covered:0,asked:0,work:0};
}
export function labDifference(s:LabState):Points{return map(e=>s.opening[e]+s.inputs[e]-accounts.reduce((v,a)=>v+s.pools[a][e],0));}
export function validLab(s:LabState):boolean {
 return s.version===4&&Number.isSafeInteger(s.turn)&&s.turn>=0&&s.receipts.length===s.turn&&new Set(s.receipts.map(r=>r.key)).size===s.turn&&s.receipts.every((r,i)=>r.turn===i+1)&&[s.opening,s.inputs,...accounts.map(a=>s.pools[a])].every(validPoints)&&total(labDifference(s))===0&&elements.every(e=>labDifference(s)[e]===0)&&[s.structure,s.pressure,s.activity].every(v=>Number.isInteger(v)&&v>=0&&v<=100)&&[s.credits,s.openingCredits,s.spent,s.earned,s.covered,s.asked,s.work].every(v=>Number.isSafeInteger(v)&&v>=0)&&s.covered<=s.asked&&s.credits===s.openingCredits+s.earned-s.spent;
}
function clone(s:LabState):LabState{return {...s,opening:copy(s.opening),inputs:copy(s.inputs),pools:Object.fromEntries(accounts.map(a=>[a,copy(s.pools[a])])) as Pools,receipts:[...s.receipts]};}
function fingerprint(a:LabAction){return JSON.stringify([a.expectedTurn,a.weather,a.disposition,a.buy,a.reclaim,a.maintenance,a.companion]);}
export function advanceLab(prior:LabState,a:LabAction):LabState {
 if(!validLab(prior))throw new Error("invalid prior state");
 if(!a.key||typeof a.key!=="string"||a.key.length>100||!["calm","variable","disrupted"].includes(a.weather)||!["retain","store","export"].includes(a.disposition)||![a.buy,a.reclaim,a.maintenance,a.companion].every(v=>typeof v==="boolean"))throw new Error("invalid action");
 const fp=fingerprint(a),prev=prior.receipts.find(r=>r.key===a.key);
 if(prev){if(prev.fingerprint!==fp)throw new Error("receipt conflict");return prior;}
 if(a.expectedTurn!==prior.turn)throw new Error("stale turn");
 const cost=(a.buy?8:0)+(a.maintenance?3:0)+(a.reclaim?1:0);
 if(cost>prior.credits)throw new Error("insufficient game credits");
 const s=clone(prior),flows:Transfer[]=[];s.turn++;s.credits-=cost;s.spent+=cost;
 const move=(from:Account,to:Account,requested:Points):Points=>{
  const p=map(e=>Math.min(s.pools[from][e],Math.max(0,Math.trunc(requested[e]))));
  if(total(p)){for(const e of elements){s.pools[from][e]-=p[e];s.pools[to][e]+=p[e];}flows.push({from,to,points:p});}return p;
 };
 const cap=(n:number)=>map(()=>n);
 const moveAll=(from:Account,to:Account)=>move(from,to,copy(s.pools[from]));
 // The time step, not observation, authorizes a transfer. Each stage spends material already present.
 if(a.buy){for(const e of elements){s.inputs[e]+=purchasable[e];s.pools.slow[e]+=purchasable[e];}flows.push({from:"external",to:"slow",points:copy(purchasable)});}
 if(a.reclaim)move("stored","litter",cap(12));
 const weatherPressure=a.weather==="disrupted"?12:a.weather==="variable"?5:0;
 s.pressure=clamp(s.pressure+weatherPressure-(a.maintenance?17:4));
 const processing=Math.max(0,Math.min(6,Math.floor((s.structure+35-s.pressure)/20)));
 // Guild accounts are exclusive. Return from yesterday's pool before new uptake, so no loop in one turn.
 const outgoing:Account[]=["microbes","decomposers","fauna"];
 for(const guild of outgoing){
  if(s.pressure>=65)move(guild,"litter",cap(2));
  else move(guild,"available",cap(Math.max(0,processing-1)));
 }
 // Finite material divided round-robin per element, rather than allowing every guild its own full copy.
 const allocation=map(e=>Math.min(s.pools.litter[e],processing*3));
 for(const [i,guild] of outgoing.entries())move("litter",guild,map(e=>Math.floor(allocation[e]/3)+(allocation[e]%3>i?1:0)));
 move("slow","available",cap(processing));
 // A fictional demand card, allocated jointly across three destinations at each stage.
 // No real-world growth/yield/cultivation correspondence is claimed.
 const stage=(s.turn-1)%4;
 const requests: {account:Account;points:Points}[]=[{account:"plant",points:cap([3,5,4,2][stage])},{account:"roots",points:cap([2,2,1,1][stage])}];
 if(a.companion)requests.push({account:"companions",points:cap(1)});
 const requestsLeft=requests.map(r=>({...r,points:copy(r.points)}));
 let covered=0;const asked=requests.reduce((n,r)=>n+total(r.points),0);
 for(const e of elements){
  // Rotate priority on each turn. No participant can receive the same point twice.
  for(let round=0;round<6;round++)for(let j=0;j<requestsLeft.length;j++){
   const r=requestsLeft[(j+s.turn)%requestsLeft.length];
   if(r.points[e]>0&&s.pools.available[e]>0){move("available",r.account,map(x=>x===e?1:0));r.points[e]--;covered++;}
  }
 }
 if(!a.companion)moveAll("companions",a.disposition==="retain"?"litter":a.disposition==="store"?"stored":"exports");
 if(stage===3){
  // The fictitious harvest is an export; never removed from the ledger. Roots and remaining tissue have their own receipts.
  move("plant","exports",map(e=>Math.floor(s.pools.plant[e]*3/4)));
  const dest=a.disposition==="retain"?"litter":a.disposition==="store"?"stored":"exports";
  moveAll("plant",dest);moveAll("roots",dest);
  if(a.companion)move("companions",dest,map(e=>Math.floor(s.pools.companions[e]/2)));
 }
 const guildWork=flows.filter(t=>t.from==="litter").reduce((n,t)=>n+total(t.points),0);
 const work=(a.maintenance?2:0)+(a.buy?1:0)+(a.reclaim?1:0);
 s.activity=clamp(Math.round(guildWork*2));
 s.structure=clamp(s.structure+(a.maintenance?5:0)+Math.min(3,Math.floor(guildWork/8))-1-Math.floor(s.pressure/30));
 // Separate fictional market objective: documented exports earn tokens only when a cycle closes.
 // No real-price, yield, weight or reward conversion. Residues never return from exports.
 const earned=stage===3?Math.floor([...prior.receipts.slice(Math.max(0,prior.turn-3)).flatMap(r=>r.flows),...flows].filter(t=>t.to==="exports").reduce((n,t)=>n+total(t.points),0)/12):0;
 s.earned+=earned;s.credits+=earned;
 s.covered+=covered;s.asked+=asked;s.work+=work;
 s.receipts.push({key:a.key,fingerprint:fp,turn:s.turn,flows,covered,asked,work,spent:cost,earned});
 if(!validLab(s))throw new Error("conservation failed");return s;
}
export function labAccounts(s:LabState){return {available:copy(s.pools.available),slow:copy(s.pools.slow),plant:copy(s.pools.plant),roots:copy(s.pools.roots),companions:copy(s.pools.companions),litter:copy(s.pools.litter),stored:copy(s.pools.stored),organisms:sum([s.pools.microbes,s.pools.decomposers,s.pools.fauna]),exports:copy(s.pools.exports)};}
export function labCycleReading(s:LabState){
 const cycle=Math.floor(s.turn/4),recent=s.receipts.slice(Math.max(0,s.turn-4)),flows=recent.flatMap(r=>r.flows);
 const flow=(predicate:(t:Transfer)=>boolean)=>sum(flows.filter(predicate).map(t=>t.points));
 return {cycle,opening:copy(s.opening),inputs:copy(s.inputs),accounts:labAccounts(s),transfers:{plant:flow(t=>t.to==="plant"||t.to==="roots"),companions:flow(t=>t.to==="companions"),residues:flow(t=>["plant","roots","companions"].includes(t.from)&&["litter","stored"].includes(t.to)),returned:flow(t=>["microbes","decomposers","fauna"].includes(t.from)&&t.to==="available")},delta:labDifference(s),observations:{structure:s.structure,pressure:s.pressure,activity:s.activity,credits:s.credits,spent:s.spent,earned:s.earned,work:s.work,exported:total(s.pools.exports),demandCovered:s.asked?Math.round(s.covered*100/s.asked):0,cycleDemand:recent.reduce((n,r)=>n+r.asked,0),cycleCovered:recent.reduce((n,r)=>n+r.covered,0)}};
}
