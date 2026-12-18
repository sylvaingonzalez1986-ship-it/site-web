import type {KqBedNutrientPhase,KqBedNutrientRoute} from "@/lib/kq-bed-nutrient-route";

type Point={x:number;y:number};

const colors={n:"#b5ee85",p:"#ffce77",k:"#dcb8ff"};
const limits=(i:number,max:number)=>Math.max(0,Math.min(max,i));

/** Draw on the same transform as the soil; symbols are not concentrations or particle tracking. */
export function drawKqBedNutrientRoute(
 ctx:CanvasRenderingContext2D,
 {route,phase,progress,targets,actors,soilTop}:{route:KqBedNutrientRoute;phase:KqBedNutrientPhase;progress:number;targets:readonly Point[];actors:readonly (Point&{id:string})[];soilTop:number}
){
 if(phase==="matter"){
  ctx.save();
  for(const [i,actor] of (route.matter??[]).entries()){
   const body=actors.find(a=>a.id===actor.id);
   if(!body)continue;
   // These unlettered specks illustrate moved litter, not individual N/P/K points.
   const fade=limits((progress-.44)*2,1);
   const side=i%2?-1:1,trail=actor.kind==="worms"?19:13;
   const x=body.x+side*(trail+fade*13),y=body.y+10+fade*25;
   for(let j=0;j<3;j++){
    ctx.beginPath();ctx.ellipse(x+j*5,y+j*4,5.5-j,3.8-j*.65,.6+j,0,Math.PI*2);
    ctx.fillStyle="#efb254";ctx.strokeStyle="#402c18";ctx.lineWidth=1.5;ctx.fill();ctx.stroke();
   }
   ctx.beginPath();ctx.arc(body.x,body.y,actor.kind==="worms"?17:15,0,Math.PI*2);
   ctx.strokeStyle="#261c11dc";ctx.lineWidth=5;ctx.stroke();
   ctx.strokeStyle="#efb254e0";ctx.lineWidth=2.4;ctx.stroke();
   ctx.beginPath();ctx.moveTo(body.x+side*7,body.y+10);ctx.lineTo(x,y);
   ctx.strokeStyle="#efb254a0";ctx.lineWidth=2;ctx.stroke();
  }
  ctx.restore();return;
 }
 const release=route.release;
 const tokens=phase==="release"&&release
  ? (["n","p","k"] as const).flatMap(k=>Array.from({length:Math.min(3,release[k])},()=>k))
  : phase==="absorb"&&targets.length ? Array.from({length:Math.min(7,route.absorbed)},()=>"n" as const):[];
 if(!tokens.length)return;
 ctx.save();
 ctx.font="bold 13px system-ui";
 ctx.textAlign="center";ctx.textBaseline="middle";
 for(let i=0;i<tokens.length;i++){
  const k=tokens[i],dir=i%2===0?-1:1;
  const u=limits((progress-.06*(i%3))/.88,1),t=u*u*(3-2*u);
  const target=targets[i%targets.length];
  const end=phase==="release"?{x:500+dir*(30+21*i),y:soilTop+49+(i%3)*18}:target;
  const start=phase==="release"?{x:end.x-dir*24,y:soilTop+10}:{x:end.x+dir*(45+5*i),y:end.y+18+(i%2)*18};
  const x=start.x+(end.x-start.x)*t,y=start.y+(end.y-start.y)*t;
  ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(x,y);
  ctx.strokeStyle=colors[k]+"89";ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fillStyle=colors[k];ctx.fill();
  ctx.lineWidth=1.5;ctx.strokeStyle="#10271e";ctx.stroke();
  ctx.fillStyle="#10271e";ctx.fillText(k.toUpperCase(),x,y+.5);
 }
 ctx.restore();
}
