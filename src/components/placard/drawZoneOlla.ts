import type {KqZoneOlla} from "@/lib/kq-medium-recipes";

// Pores start just inside the buried clay. Each trace follows its own
// winding path into the soil, fading as the water disperses.
const pores=[
 [-32,20,-54,5], [34,25,61,-4], [-43,41,-70,19], [44,46,74,14],
 [-44,62,-60,42], [43,67,65,41], [-36,83,-40,59], [34,85,38,61],
 [-18,96,-16,75], [15,97,9,65]
] as const;
function seep(ctx:CanvasRenderingContext2D,time:number){
 ctx.save();
 ctx.beginPath();ctx.rect(-150,0,300,190);ctx.clip();
 const wet=ctx.createRadialGradient(0,66,34,0,66,132);
 wet.addColorStop(0,"#031a21ee");wet.addColorStop(.4,"#06232dbe");
 wet.addColorStop(.73,"#07344069");wet.addColorStop(1,"#12262900");
 ctx.fillStyle=wet;ctx.fillRect(-134,0,268,200);
 ctx.lineCap="round";
 pores.forEach(([x,y,dx,dy],i)=>{
  const t=(time/(2.4+i%4*.37)+i*.382)%1;
  const px=(u:number)=>x+dx*u+3*Math.sin(8*u+i)*u;
  const py=(u:number)=>y+dy*u+5*Math.sin(6*u+i)*u;
  const fade=Math.min(1,t*7)*(1-t*t);
  for(let n=6;n>=0;n--){
   const u=Math.max(0,t-n*.035);
   ctx.globalAlpha=fade*(1-n/7)*.56;
   ctx.strokeStyle="#65c8ed";ctx.lineWidth=3.6-n*.45;
   ctx.beginPath();ctx.moveTo(px(u),py(u));ctx.lineTo(px(u+.038),py(u+.038));ctx.stroke();
  }
  ctx.globalAlpha=fade;
  ctx.fillStyle="#77d5fa";ctx.beginPath();ctx.arc(px(t),py(t),3.7-t,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#efffff";ctx.beginPath();ctx.arc(px(t)-1,py(t)-1,1.3,0,Math.PI*2);ctx.fill();
 });
 ctx.restore();
}

export function drawZoneOlla(ctx:CanvasRenderingContext2D,jar:KqZoneOlla,clay:HTMLImageElement|null,diffusing:boolean,time:number){
 const level=jar.remainingMl/(jar.litres*jar.units*1000);
 ctx.save();
 ctx.translate(jar.x,120);
 const soil=ctx.createRadialGradient(0,59,32,0,59,77);
 soil.addColorStop(0,"#180e06de");
 soil.addColorStop(1,"#120e0800");
 ctx.fillStyle=soil;
 ctx.fillRect(-105,0,210,165);
 if(diffusing&&level>0&&clay)seep(ctx,time);
 if(clay){
  ctx.save();
  ctx.shadowColor="#140a04d9";
  ctx.shadowBlur=6;
  ctx.shadowOffsetY=3;
  ctx.imageSmoothingQuality="high";
  ctx.drawImage(clay,-47,-38,94,146);
  ctx.restore();
 }
 // Keep the water readout off the clay, even at full zoom.
 ctx.fillStyle="#101c19e6";
 ctx.beginPath();ctx.roundRect(-48,107,96,31,15);ctx.fill();
 ctx.font="bold 20px system-ui";ctx.textAlign="center";
 ctx.fillStyle="#fff4d8";ctx.fillText("×"+jar.units,-23,130,42);
 ctx.lineWidth=7;ctx.lineCap="round";
 ctx.strokeStyle="#506461";ctx.beginPath();ctx.moveTo(6,123);ctx.lineTo(36,123);ctx.stroke();
 if(level>0){
  ctx.strokeStyle="#8cdcf4";ctx.beginPath();ctx.moveTo(6,123);ctx.lineTo(6+30*level,123);ctx.stroke();
 }
 ctx.restore();
}
