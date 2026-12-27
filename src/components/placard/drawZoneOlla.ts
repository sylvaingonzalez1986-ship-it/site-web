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
 ctx.beginPath();ctx.moveTo(-150,17);ctx.quadraticCurveTo(-75,5,0,12);ctx.quadraticCurveTo(75,21,150,13);ctx.lineTo(150,190);ctx.lineTo(-150,190);ctx.closePath();ctx.clip();
 const wet=ctx.createRadialGradient(0,66,34,0,66,132);
 wet.addColorStop(0,"#0c1f25ae");wet.addColorStop(.4,"#11232677");
 wet.addColorStop(.73,"#0d313638");wet.addColorStop(1,"#12262900");
 ctx.fillStyle=wet;ctx.fillRect(-134,0,268,200);
 // An uneven wet edge under and around the pot. Only during confirmed diffusion.
 for(let j=0;j<26;j++){
  const a=-.2+j*3.59/25,spread=1+.07*Math.sin(7*a+.9*time);
  const x=68*Math.cos(a)*spread,y=55+60*Math.sin(a)*spread;
  const r=24+9*Math.sin(4*a+time*.4);
  const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,"#0a1a1d66");g.addColorStop(1,"#12262a00");
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
 }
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
  const r=3.45-1.42*t,cx=px(t),cy=py(t),a=Math.atan2(py(t+.01)-cy,px(t+.01)-cx);
  ctx.save();ctx.translate(cx,cy);ctx.rotate(a);
  ctx.beginPath();ctx.moveTo(-1.81*r,0);ctx.bezierCurveTo(-.56*r,-.75*r,-.32*r,-r,.13*r,-r);
  ctx.bezierCurveTo(1.37*r,-r,1.37*r,r,.13*r,r);
  ctx.bezierCurveTo(-.37*r,r,-.46*r,.67*r,-1.81*r,0);
  ctx.closePath();ctx.rotate(-a);
  const lens=ctx.createRadialGradient(-.36*r,-.36*r,.12*r,0,0,1.31*r);
  lens.addColorStop(0,'#acf1ff');lens.addColorStop(.52,'#318fc0');lens.addColorStop(.8,'#7ad8ed');lens.addColorStop(1,'#275e85');
  ctx.fillStyle=lens;ctx.fill();ctx.strokeStyle='#c2fbffc9';ctx.lineWidth=.21;ctx.stroke();
  ctx.fillStyle='#f0ffff';ctx.beginPath();ctx.ellipse(-r*.34,-r*.45,r*.34,r*.16,-.58,0,Math.PI*2);ctx.fill();
  ctx.restore();
 });
 ctx.restore();
}

export function drawZoneOlla(ctx:CanvasRenderingContext2D,jar:KqZoneOlla,clay:HTMLImageElement|null,diffusing:boolean,time:number,artHour?:number){
 const level=jar.remainingMl/(jar.litres*jar.units*1000);
 ctx.save();
 ctx.translate(jar.x,120);
 const soil=ctx.createRadialGradient(0,59,32,0,59,77);
 soil.addColorStop(0,"#180e06de");
 soil.addColorStop(1,"#120e0800");
 ctx.fillStyle=soil;
 ctx.fillRect(-105,8,210,157);
 if(diffusing&&level>0&&clay)seep(ctx,time);
 if(clay){
  ctx.save();
  ctx.shadowColor="#140a04d9";
  ctx.shadowBlur=6;ctx.shadowOffsetX=2.2;
  ctx.shadowOffsetY=3;
  ctx.imageSmoothingQuality="high";
  ctx.drawImage(clay,-47,-38,94,146);
  if(level>0&&diffusing){
   ctx.shadowBlur=0;ctx.shadowColor="transparent";
   ctx.beginPath();ctx.moveTo(-35,36);
   ctx.bezierCurveTo(-43,62,-41,79,-22,96);ctx.quadraticCurveTo(0,113,22,96);
   ctx.bezierCurveTo(41,79,43,62,35,36);ctx.closePath();ctx.clip();
   const patina=ctx.createLinearGradient(0,37,0,103);
   patina.addColorStop(0,"#4f2c1800");patina.addColorStop(1,"#2719149c");ctx.fillStyle=patina;ctx.fillRect(-45,34,90,74);
   for(let j=0;j<55;j++){
    const x=Math.sin(785.95*j)*37,y=46+(j*17.53)%60;
    const r=.21+Math.abs(Math.cos(j*8))*.5;
    ctx.fillStyle=j%3?"#45241272":"#ffdabc77";ctx.beginPath();ctx.ellipse(x,y,r*1.1,r,.42,0,Math.PI*2);ctx.fill()
   }
  }
  ctx.restore();
  if(artHour!==undefined&&Number.isFinite(artHour)){
   const shade=Math.max(0,Math.min(1,(.47-Math.sin((artHour-6)*Math.PI/12))*1.36));
   ctx.save();ctx.globalAlpha=.55*shade;ctx.fillStyle="#101e39";ctx.beginPath();
   ctx.moveTo(-20,-28);ctx.quadraticCurveTo(-15,-35,-6,-35);ctx.quadraticCurveTo(0,-43,6,-35);
   ctx.quadraticCurveTo(20,-34,20,-28);ctx.lineTo(16,-23);
   ctx.bezierCurveTo(15,9,47,19,45,56);ctx.bezierCurveTo(44,118,-44,118,-45,56);
   ctx.bezierCurveTo(-47,19,-15,9,-16,-23);ctx.closePath();ctx.fill();ctx.restore()
  }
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
