import type {KqZoneOlla} from "@/lib/kq-medium-recipes";
export function drawZoneOlla(ctx:CanvasRenderingContext2D,jar:KqZoneOlla){
 const level=jar.remainingMl/(jar.litres*jar.units*1000);
 ctx.save();
 ctx.translate(jar.x,120);
 if(level>0){
  const wet=ctx.createRadialGradient(0,62,20,0,62,145);
  wet.addColorStop(0,"#10272be0");wet.addColorStop(1,"#11242700");
  ctx.fillStyle=wet;ctx.fillRect(-145,0,290,210);
 }
 const clay=ctx.createLinearGradient(-48,0,48,0);
 ["#813a24","#d97b48","#ffb976","#c96b3d","#6b311f"].forEach((c,i)=>clay.addColorStop(i/4,c));
 ctx.fillStyle=clay;ctx.lineWidth=3;ctx.strokeStyle="#522a17";
 const body=new Path2D("M-18 -14 L-18 10 C-19 30 -53 23 -45 72 Q-38 126 0 124 Q38 126 45 72 C53 23 19 30 18 10 L18 -14Z");
 ctx.fill(body);ctx.stroke(body);
 ctx.beginPath();ctx.roundRect(-26,-22,52,12,5);ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.roundRect(-6,25,12,82,6);ctx.fillStyle="#482922";ctx.fill();
 ctx.fillStyle="#8dd8ea";ctx.fillRect(-4,105-level*78,8,level*78);
 ctx.font="bold 24px sans-serif";ctx.textAlign="center";ctx.lineWidth=6;
 ctx.strokeStyle="#17281d";ctx.fillStyle="#fff4d8";ctx.strokeText("×"+jar.units,0,152);ctx.fillText("×"+jar.units,0,152);
 ctx.restore();
}
