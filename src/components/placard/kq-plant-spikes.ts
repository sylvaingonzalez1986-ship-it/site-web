import type {KqLeafPattern} from "@/lib/kq-bed-leaf-pattern";

type Pen=CanvasRenderingContext2D;
type Sprites=readonly (HTMLImageElement|undefined)[];
export const flowerPaths=["debut","formation","pleine","fin"].map(k=>"/placard/sol-vivant/floraison-"+k+".webp");
// Flowers are optional textures. A stalled decode must never hold the whole
// saved canopy hostage; paintSpike already has a procedural flower fallback.
export async function loadFlowerArt():Promise<Sprites>{
 return Promise.all(flowerPaths.map(src=>new Promise<HTMLImageElement|undefined>(resolve=>{
  const img=new Image();
  const finish=(value:HTMLImageElement|undefined)=>{
   clearTimeout(timer);img.onload=null;img.onerror=null;resolve(value);
  };
  const timer=setTimeout(()=>finish(undefined),3500);
  img.onload=()=>finish(img.naturalWidth&&img.naturalHeight?img:undefined);
  img.onerror=()=>finish(undefined);
  img.src=src;
 })));
}
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
function ease(x:number){const t=clamp(x);return t*t*(3-2*t);}
export const kqFlowerVisualPhases=["Préfloraison","Premiers stigmates","Bouquets","Densification","Gonflement","Maturation"] as const;
export function kqFlowerVisualPhase(amount:number,induction:number,late:boolean) {
 return amount>=.72&&late?5:amount>=.66?4:amount>=.42?3:amount>=.17?2:induction>0||amount>0?1:0;
}
export function paintFlowerStigmas(ctx:Pen,induction:number,variant:number){
 const length=3+4*clamp(induction);
 ctx.strokeStyle="#fff0bd";ctx.lineWidth=1.35;ctx.lineCap="round";
 for(let i=0;i<Math.ceil(3*induction);i++){
  const side=(i+variant)%2?1:-1,x=side*(1+i),y=-i*2.7;
  ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-side*3,y-length*.6,x-side*4,y-length);
  ctx.moveTo(x,y);ctx.quadraticCurveTo(x+side*2,y-length*.6,x+side*2.7,y-length);ctx.stroke();
 }
}
// A small attached bract with two fine pale lines; the green shoot remains
// in the silhouette. Used only in the natural illustration.
export function paintNodalStigmas(ctx:Pen,induction:number,variant:number){
 if(!(induction>0))return;
 const a=clamp(induction);
 ctx.save();
 ctx.scale(.68+.32*a,.68+.32*a);
 ctx.rotate(variant%2?.13:-.13);
 ctx.beginPath();ctx.moveTo(0,1);
 ctx.bezierCurveTo(-5,0,-4,-5,0,-10);
 ctx.bezierCurveTo(4,-5,5,0,0,1);
 ctx.fillStyle="#a9bc65";ctx.strokeStyle="#425c29";ctx.lineWidth=1.1;
 ctx.fill();ctx.stroke();
 ctx.translate(0,-8);
 paintFlowerStigmas(ctx,a,variant);
 ctx.restore();
}
// Keep the atlas axis and its node. Short axillary groups gather towards
// the apex. A gap at the base persists longer than the gaps at the tip.
export function paintSpike(ctx:Pen,images:Sprites,amount:number,variant:number,look?:KqLeafPattern){
 if(!(amount>0)||!images.length)return false;
 const a=clamp(amount),bulk=ease((a-.08)/.77);
 const ripeness=look?.late===false?0:ease((a-.71)/.29);
 const stages=[1,ease((a-.23)/.25),ease((a-.45)/.28),ripeness];
 const weights=stages.map((v,i)=>v-(stages[i+1]??0));
 if(images.length<4||weights.some((w,i)=>w>0&&!images[i]?.naturalWidth))return false;
 const h=17+44*ease(a/.98);
 // The simulated amount already accounts for growth; do not shrink it again for a nutrient loss.
 function tuft(x:number,y:number,tilt:number,size:number){
  ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
  const alpha=ctx.globalAlpha;
  for(let i=0;i<4;i++){
   const img=images[i];if(!img||!weights[i])continue;
   const width=size*img.naturalWidth/img.naturalHeight*(1+.11*bulk);
   ctx.globalAlpha=alpha*weights[i];
   ctx.drawImage(img,-width*.5,-size+1,width,size);
  }
  ctx.restore();
 }
 ctx.save();
 const sign=variant%2?1:-1;
 const lean=sign*(.01+.028*(variant%4));
 ctx.rotate(lean);
 ctx.strokeStyle="#6a843b";ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(0,3);ctx.lineTo(0,-h*.64);ctx.stroke();
 const side=ease((a-.19)/.59);
 if(side>0)for(let j=0;j<5;j++){
  const d=(j%2?1:-1)*sign;
  const fraction=[.02,.16,.32,.41,.58][j];
  const size=(j<2?32:34)*side*(1+.14*Math.sin(variant+j));
  tuft(d*3*side,6-h*fraction,d*(.96-.96*fraction-.13*bulk),size);
 }
 tuft(0,2-h*.19,lean*.41,h*.83+3);
 if(side>0)tuft(0,9,-lean,.63*h*side+4);
 ctx.restore();return true;
}
