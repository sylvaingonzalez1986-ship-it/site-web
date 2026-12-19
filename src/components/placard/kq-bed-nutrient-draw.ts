import type {KqBedNutrientPhase,KqBedNutrientRoute} from "@/lib/kq-bed-nutrient-route";

type Point={x:number;y:number};
type Carrier=Point&{id:string;mouth?:Point};
const colors={n:"#b5ee85",p:"#ffce77",k:"#dcb8ff"};
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const ease=(t:number)=>t*t*(3-2*t);
const tau=2*Math.PI;
function halo(c:CanvasRenderingContext2D,x:number,y:number,r:number,color:string){
 const fog=c.createRadialGradient(x,y,0,x,y,r);
 fog.addColorStop(0,color+"93");fog.addColorStop(.4,color+"44");fog.addColorStop(1,color+"00");
 c.fillStyle=fog;c.fillRect(x-r,y-r,2*r,2*r);
}
function crumb(c:CanvasRenderingContext2D,x:number,y:number,r:number,a:number){
 c.save();c.translate(x,y);c.rotate(a);c.scale(r,r);
 c.beginPath();c.moveTo(-.95,0);c.lineTo(-.62,-.52);c.lineTo(.1,-.72);c.lineTo(.32,-.4);
 c.lineTo(.82,-.37);c.lineTo(1,.15);c.lineTo(.35,.68);c.lineTo(-.47,.38);c.closePath();
 c.fillStyle="#efb254";c.fill();c.strokeStyle="#4a260c";c.lineWidth=.09;c.stroke();
 c.beginPath();c.moveTo(-.45,0);c.lineTo(-.15,-.52);c.moveTo(0,.04);c.lineTo(.41,-.27);
 c.strokeStyle="#946029";c.lineWidth=.055;c.stroke();
 c.beginPath();c.moveTo(-.9,0);c.lineTo(.8,.08);c.lineTo(.17,.57);c.fillStyle="#ae5721";c.fill();
 c.restore();
}

// One cache per canvas. A dropped fragment stays where its carrier left it.
export function createNutrientPainter(){
 let lastRoute:KqBedNutrientRoute|undefined,lastProgress=-1;
 const drops=new Map<string,Point>();
 return function draw(ctx:CanvasRenderingContext2D,{route,phase,progress,targets,actors,soilTop}:{
  route:KqBedNutrientRoute;phase:KqBedNutrientPhase;progress:number;targets:readonly Point[];actors:readonly Carrier[];soilTop:number
 }){
  if(route!==lastRoute||phase!=="matter"||progress<lastProgress)drops.clear();
  lastRoute=route;lastProgress=progress;
  ctx.save();
  if(phase==="matter"){
   for(const [i,actor] of (route.matter??[]).entries()){
    const p=actors.find(a=>a.id===actor.id)?.mouth;
    if(!p)continue;
    const u=clamp((progress-.38-.035*(i%3))/.51);
    if(u>0&&!drops.has(actor.id))drops.set(actor.id,p);
    const origin=drops.get(actor.id)??p;
    const side=i%2?-1:1;
    halo(ctx,origin.x,origin.y+14*u,22,"#ffb04a");
    crumb(ctx,origin.x,origin.y+u*5,5.5-3*u,side*(.42+.18*Math.sin(progress*22)));
    if(u>0)for(let j=0;j<5;j++){
     const v=clamp(u*1.35-j*.087);
     crumb(ctx,origin.x+side*(j-1.6)*8*v,origin.y+(16+j*6)*v*v,3.15-.32*j,j+v*3);
    }
   }
   ctx.restore();return;
  }
  const release=route.release;
  const tokens=phase==="release"&&release
   ?(["n","p","k"] as const).flatMap(k=>Array.from({length:Math.min(3,release[k])},()=>k))
   :phase==="absorb"&&targets.length?Array.from({length:Math.min(7,route.absorbed)},()=>"n" as const):[];
  ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="bold 13px system-ui";
  const roots=phase==="absorb"?[...targets].sort((a,b)=>Math.abs(a.x-500)-Math.abs(b.x-500)):[];
  const labels:{key:keyof typeof colors;head:Point}[]=[];
  tokens.forEach((key,i)=>{
   const col=colors[key],sign=i%2?-1:1;
   const exit=phase==="release";
   const spread=(i-(tokens.length-1)/2)*Math.min(60,300/Math.max(1,tokens.length-1));
   const end=exit?{x:500+spread,y:soilTop+68+(i%3)*24}:roots[i%roots.length];
   const start=exit?{x:500+spread*.65,y:soilTop-5}:{x:end.x+sign*(48+5*i),y:end.y+35+(i%2)*18};
   const u=clamp((progress-.045*(i%4))/.85);
   const at=(t:number)=>{
    const v=ease(t),wave=Math.sin(Math.PI*v);
    return {x:start.x+(end.x-start.x)*v+sign*wave*(13+5*Math.sin(7*v+i)),
     y:start.y+(end.y-start.y)*v+wave*6*Math.sin(i+v*6)};
   };
   const head=at(u);
   halo(ctx,head.x,head.y,exit?29+u*17:32,col);
   for(let j=1;j<=16;j++){
    const t=clamp(u-j*.024),p=at(t),r=exit?j*.96:j*.64;
    ctx.globalAlpha=(1-j/18)*.94;
    ctx.fillStyle=col;ctx.beginPath();
    ctx.arc(p.x+r*Math.cos(i+j*2.39),p.y+r*Math.sin(i+j*2.39),2.9-j*.12,0,tau);ctx.fill();
   }
   ctx.globalAlpha=1;
   if(!exit&&u>.78){
    const glow=(u-.78)/.22;
    ctx.strokeStyle=col;ctx.lineWidth=1.5;ctx.globalAlpha=1-glow;
    ctx.beginPath();ctx.arc(end.x,end.y,9+glow*21,0,tau);ctx.stroke();ctx.globalAlpha=1;
   }
   // Only one letter per element. Counts in the caption come from the ledger.
   if(tokens.indexOf(key)===i)labels.push({key,head});
   else{
    ctx.fillStyle=col;ctx.strokeStyle="#0e221c";ctx.lineWidth=1.3;
    ctx.beginPath();ctx.arc(head.x,head.y,4.2,0,tau);ctx.fill();ctx.stroke();
   }
  });
  for(const {head,key} of labels){
   ctx.fillStyle=colors[key];ctx.strokeStyle="#0e221c";ctx.lineWidth=1.3;
   ctx.beginPath();ctx.arc(head.x,head.y,10.5,0,tau);ctx.fill();ctx.stroke();
   ctx.fillStyle="#10271e";ctx.fillText(key.toUpperCase(),head.x,head.y+.5);
  }
  ctx.restore();
 };
}
