import {getKqDialReadings,KQ_DIAL_MINERALS,type KqDialMineral} from "@/lib/kq-bed-nutrient-dial";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import type {KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";

type Point={x:number;y:number};
type Mineral={symbol:KqDialMineral["symbol"];taken:number;demand:number};
const colors={N:"#b5f579",P:"#ffc363",K:"#e0afff",Mg:"#62f4c7"};
const unit=(t:number)=>Math.max(0,Math.min(1,t));

// The stage ledger is a snapshot, not an instantaneous rate. Rendering never
// spends a point. In particular surfaceTaken is only a subset of nitrogen.
export function kqBedUptake(cycle:KqCultureCycle|undefined,running:boolean,at:number):Mineral[]{
 if(!running||!cycle||cycle.harvestedAt||cycle.stage==="harvest"||!Number.isFinite(at))return [];
 const event=cycle.events.find(e=>e.kind===cycle.stage);
 if(!event||event.status==="upcoming")return [];
 const opening=Date.parse(event.openedAt??event.opensAt);
 if(!Number.isFinite(opening)||opening>at)return [];
 const readings=getKqDialReadings(cycle,true);
 const start=Date.parse(cycle.plantedAt);
 return KQ_DIAL_MINERALS.flatMap(({id,symbol})=>{
  const r=readings[id];
  if(!r)return [];
  const stamp=Date.parse(r.at);
  if(!(stamp>=start&&stamp>=opening&&stamp<=at)||event.openedAt!==undefined&&stamp!==opening
   ||!Number.isSafeInteger(r.taken)||!Number.isSafeInteger(r.demand)
   ||r.demand<=0||r.taken<0||r.taken>r.demand||r.status==="access-limited"&&r.taken>(r.accessLimit??0))return [];
  return [{symbol,taken:r.taken,demand:r.demand}];
 });
}

// The newest sealed sample is a transfer, not a rate. Never infer which
// plant absorbed from the cumulative balance, or from the water illustration.
export function kqBedCompanionUptake(bed:Pick<KqLivingBed,"companions"|"companionMineralReading">,at:number){
 const result:Record<string,KqDialMineral["symbol"][]>={};
 const reading=bed.companionMineralReading;
 const stamp=Date.parse(reading?.at??"");
 if(!Number.isFinite(stamp)||!Number.isFinite(at)||stamp>at||!Array.isArray(reading?.plants))return result;
 for(const p of bed.companions?.slice(0,4)??[]){
  if(p.container!=="bed"||p.stage==="senescent"||p.roots<=0)continue;
  const rows=reading.plants.filter(row=>row?.id===p.id);
  if(rows.length!==1)continue;
  const active=KQ_DIAL_MINERALS.flatMap(({id,symbol})=>{
   const n=rows[0].taken?.[id];
   return typeof n==="number"&&Number.isSafeInteger(n)&&n>0?[symbol]:[];
  });
  if(active.length)result["companion:"+p.id]=active;
 }
 return result;
}

export function paintKqBedCompanionUptake(c:CanvasRenderingContext2D,paths:readonly Point[][],active:readonly KqDialMineral["symbol"][],seconds:number,ollaX?:number){
 if(!paths.length||!active.length)return;
 const scale=c.getTransform().a*(c.canvas.clientWidth||c.canvas.width)/c.canvas.width;
 const px=1/Math.max(.25,scale);
 c.save();
 if(ollaX!==undefined){
  c.beginPath();c.rect(0,-400,1000,920);c.rect(ollaX-48,82,96,176);c.clip("evenodd");
 }
 for(let i=0;i<active.length;i++){
  const path=paths[i%paths.length];
  const phase=seconds/3+i*.27;
  const t=phase-Math.floor(phase),u=t*(path.length-1);
  const a=path[Math.floor(u)],b=path[Math.floor(u)+1]??a,f=u-Math.floor(u);
  const x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f,col=colors[active[i]];
  c.globalAlpha=.27*Math.sin(Math.PI*t);c.fillStyle=col;
  c.beginPath();c.arc(x,y,3.8*px,0,Math.PI*2);c.fill();
  c.globalAlpha=.96*Math.sin(Math.PI*t);
  c.beginPath();c.arc(x,y,1.8*px,0,Math.PI*2);c.fill();
 }
 c.restore();
}

// The pivot and first-order laterals share their junction by reference.
// Trace a short path back from each side, once per cached root drawing.
export function kqBedUptakePaths(axes:readonly {pts:Point[];order:number}[],ollaX?:number){
 const pivot=axes.at(-1)?.pts;
 if(!pivot||pivot.length<2)return [];
 const collar=pivot[0];
 return [-1,1,-1,1].map((side,i)=>{
  const depth=i<2?45:100;
  const distance=ollaX===undefined?Infinity:(ollaX-collar.x)*side;
  const room=distance>=85?Math.min(120,distance-64):120;
  const reach=Math.max(0,Math.min(42,room-15));
  let best=Infinity,branch:Point[]=pivot,tip=1;
  for(const {pts,order} of axes){
   if(order>1)continue;
   for(let j=1;j<pts.length;j++){
    const dx=(pts[j].x-collar.x)*side,dy=pts[j].y-collar.y;
    if(dx>room||dy<3||dy>137)continue;
    const cost=Math.abs(dx-reach)+Math.abs(dy-depth)*.8+(order===0?18:0);
    if(cost<best){best=cost;branch=pts;tip=j;}
   }
  }
  const route=branch.slice(0,tip+1).reverse();
  if(branch!==pivot)route.push(...pivot.slice(0,pivot.indexOf(branch[0])).reverse());
  const entry=route[0];
  const origin={x:collar.x+side*(distance>=0&&distance<85?distance+78:Math.min(room,Math.max(64,side*(entry.x-collar.x)+54))),
   y:Math.min(292,entry.y+(i<2?32:49))};
  return {route,origin};
 });
}

type Paths=ReturnType<typeof kqBedUptakePaths>;
// The letter contracts at the root. The same coloured pulse follows the
// existing vertices to the collar, then fades inside the base of the stem.
export function kqBedUptakePoint({route,origin}:Paths[number],t:number,height:number){
 const a=route[0],base=route[route.length-1];
 if(t<.46){
  const u=t/.46;
  return {x:origin.x+(a.x-origin.x)*u,y:origin.y+(a.y-origin.y)*u+Math.sin(Math.PI*u)*7};
 }
 if(t<.86){
  const u=(t-.46)/.4*(route.length-1),i=Math.min(route.length-2,Math.floor(u));
  const from=route[i],to=route[i+1];
  return {x:from.x+(to.x-from.x)*(u-i),y:from.y+(to.y-from.y)*(u-i)};
 }
 return {x:base.x,y:base.y-(t-.86)/.14*Math.min(32,height*.28)};
}

export function paintKqBedUptake(c:CanvasRenderingContext2D,paths:Paths,active:readonly Mineral[],height:number,seconds:number,ollaX?:number){
 const targets:Array<Point&{radius:number}>=[];
 if(!paths.length||!active.length||height<=0)return targets;
 // Keep the symbols legible in the overview without magnifying them with
 // every zoom step. The canvas backing store can have a fractional DPR.
 const matrix=c.getTransform();
 const scale=matrix.a*(c.canvas.clientWidth||c.canvas.width)/c.canvas.width;
 const compact=c.canvas.width>c.canvas.height&&c.canvas.clientHeight<500;
 const px=1/Math.max(.25,scale);
 const clock=seconds/1.25;
 c.save();
 // Respect the actual clay and its level gauge, even for an olla placed
 // directly over a root. Only the translucent wet soil sits behind the pulses.
 if(ollaX!==undefined){
  c.beginPath();c.rect(0,-400,1000,920);c.rect(ollaX-48,82,96,176);c.clip("evenodd");
 }
 c.textAlign="center";c.textBaseline="middle";
 for(let j=3;j>=0;j--){
  const slot=Math.floor(clock)-j;
  const t=(clock-slot)/(active.length===1?2.8:4);
  if(t>=1)continue;
  // On a short landscape screen the lower third is occupied by the controls.
  const routes=compact?2:paths.length;
  const path=paths[(slot%routes+routes)%routes];
  const {symbol,taken,demand}=active[(slot%active.length+active.length)%active.length];
  const col=colors[symbol],level=taken/demand;
  const head=kqBedUptakePoint(path,t,height);
  if(matrix.a*head.x+matrix.e < -48||matrix.a*head.x+matrix.e > c.canvas.width+48||
     matrix.d*head.y+matrix.f < -48||matrix.d*head.y+matrix.f > c.canvas.height+48)continue;
  const alpha=unit(t*17)*unit((1-t)*9);
  const size=unit((.49-t)/.10);
  const radius=(2.5+level+size*(symbol==="Mg"?8.5:6.5))*px;
  // A brief ring marks entry into the root, followed by a travelling highlight.
  if(t>.43&&t<.56){
   const u=(t-.43)/.13,entry=path.route[0];
   c.globalAlpha=(1-u)*.9;c.lineWidth=1.6*px;c.strokeStyle=col;
   c.beginPath();c.arc(entry.x,entry.y,(4+10*u)*px,0,Math.PI*2);c.stroke();
  }
  const halo=c.createRadialGradient(head.x,head.y,0,head.x,head.y,radius*(size>0?2.45:3.6));
  halo.addColorStop(0,col+"c4");halo.addColorStop(1,col+"00");
  c.globalAlpha=alpha;c.fillStyle=halo;
  c.fillRect(head.x-radius*4,head.y-radius*4,radius*8,radius*8);
  for(let k=11;k>0;k--){
   const p=kqBedUptakePoint(path,Math.max(0,t-k*.016),height);
   c.globalAlpha=alpha*(1-k/12)*(.52+.48*level);
   c.beginPath();c.arc(p.x,p.y,(3.4-k*.24)*px,0,Math.PI*2);c.fillStyle=col;c.fill();
  }
  c.globalAlpha=alpha;
  c.beginPath();c.arc(head.x,head.y,radius,0,Math.PI*2);
  c.fillStyle=col;c.fill();c.strokeStyle="#10271e";c.lineWidth=(.65+size)*px;c.stroke();
  if(size>.65){
   if(alpha>.30&&(ollaX===undefined||Math.abs(head.x-ollaX)>=54||head.y<80||head.y>=275))
    targets.push({...head,radius:Math.max(radius+3*px,17*px)});
   c.fillStyle="#10271e";c.font="900 "+(12*px)+"px system-ui";
   c.fillText(symbol,head.x,head.y+.45*px,radius*1.72);
  }else{
   c.fillStyle="#fffbe0";c.beginPath();c.arc(head.x,head.y,1.5*px,0,Math.PI*2);c.fill();
  }
 }
 c.restore();
 return targets;
}
