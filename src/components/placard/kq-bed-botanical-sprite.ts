import type {KqFoliageTone} from "@/lib/kq-bed-foliage";
import {KQ_BED_SEAM,type KqBedCanopy,type KqCanopyLayout} from "./kq-bed-canopy";
import spriteSpec from "./kq-bed-botanical-stages.json";

type Pen=CanvasRenderingContext2D;
type SpriteKey=keyof typeof spriteSpec;
type Perch={left:number;y:number;right:number};
export type KqBotanicalSprite={img:HTMLImageElement;perches:Perch[];key:SpriteKey};
export type KqBotanicalPlacement={x:number;y:number;width:number;height:number};

export function kqBotanicalStage(plant:KqBedCanopy|undefined,shoot:number|undefined):SpriteKey|null{
 if(plant?.phase===0||!(plant?.shoot??shoot))return null;
 if(!plant)return "vegetation";
 if(plant.phase===1)return "plantule";
 if(plant.phase===2)return "vegetation";
 if(plant.phase<=4)return "premieres-fleurs";
 return "floraison";
}
export function kqBotanicalPlacement(sprite:KqBotanicalSprite,shape:KqCanopyLayout):KqBotanicalPlacement{
 const spec=spriteSpec[sprite.key];
 const height=shape.base.y-shape.tip.y;
 const width=height*spec.width/spec.height;
 return {x:shape.base.x-width*spec.stemX,y:KQ_BED_SEAM-height,width,height};
}
/** Palette + opacity, not the bounding rectangle. Accept only uninterrupted
 * strips inside green tissue so the actor cannot pass across a gap in a fan. */
export function kqBotanicalPerches(pixels:Uint8ClampedArray,width:number,height:number):Perch[]{
 const sample=(x:number,y:number)=>{
  const at=(y*width+x)*4;
  return pixels[at+3]>242&&pixels[at+1]>pixels[at]+4&&pixels[at+1]>pixels[at+2]+13&&pixels[at+1]>53;
 };
 const healthy=(x:number,y:number)=>[y-2,y,y+2].every(j=>[x-1,x,x+1].every(i=>sample(i,j)));
 const candidates:{reach:Perch;score:number}[]=[];
 for(let y=Math.max(2,Math.floor(height*.16));y<height*.79;y+=6){
  let start=-1;
  for(let x=2;x<width-1;x++){
   if(x<width-2&&healthy(x,y)){if(start===-1)start=x;continue;}
   if(start>=0&&x-start>=8){
    const len=Math.min(24,x-start-2);
    const mid=(start+x-1)/2;
    const reach={left:(mid-len/2)/width,y:(y+.5)/height,right:(mid+len/2)/width};
    candidates.push({reach,score:len+Math.abs(mid/width-.5)*8});
   }
   start=-1;
  }
 }
 const chosen:Perch[]=[];
 for(const a of candidates.sort((a,b)=>b.score-a.score)){
  if(chosen.some(b=>Math.abs(a.reach.y-b.y)<.105&&Math.abs((a.reach.left+a.reach.right-b.left-b.right)/2)<.18))continue;
  chosen.push(a.reach);
  if(chosen.length===12)break;
 }
 return chosen;
}
export function createKqBotanicalReader(onReady?:()=>void){
 const bank=new Map<SpriteKey,{img:HTMLImageElement;drawing?:KqBotanicalSprite}>();
 let dead=false;
 return {
  read(key:SpriteKey|null){
   if(!key||dead)return;
   const hit=bank.get(key);
   if(hit)return hit.drawing;
   const img=new Image(),entry:{img:HTMLImageElement;drawing?:KqBotanicalSprite}={img};
   bank.set(key,entry);
   img.onload=()=>{
    if(dead||!img.naturalWidth)return;
    const canvas=document.createElement("canvas"),spec=spriteSpec[key];
    canvas.width=152;canvas.height=Math.round(152*spec.height/spec.width);
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    ctx?.drawImage(img,0,0,canvas.width,canvas.height);
    const pixels=ctx?.getImageData(0,0,canvas.width,canvas.height).data;
    entry.drawing={img,key,perches:pixels?kqBotanicalPerches(pixels,canvas.width,canvas.height):[]};
    canvas.width=canvas.height=0;
    onReady?.();
   };
   img.src=`/placard/sol-vivant/botanique/${key}.webp`;
  },
  dispose(){
   dead=true;
   for(const e of bank.values())e.img.onload=null;
   bank.clear();
  },
 };
}
/** Apply to an isolated plant bitmap, never to the soil or sky. Canvas
 * compositing works without relying on ctx.filter on mobile Safari. */
export function kqTintFoliage(ctx:Pen,x:number,y:number,width:number,height:number,tone:KqFoliageTone){
 if(tone==="neutral")return;
 const [tip,mid,lower]=tone==="deficient"?[0,.23,.64]:tone==="watch"?[0,.08,.28]:[0,.02,.14];
 const paint=ctx.createLinearGradient(x,y,x,y+height);
 paint.addColorStop(0,`rgba(201,176,77,${tip})`);
 paint.addColorStop(.52,`rgba(208,187,86,${mid})`);
 paint.addColorStop(.96,`rgba(217,180,69,${lower})`);
 ctx.save();ctx.globalCompositeOperation="source-atop";ctx.fillStyle=paint;
 ctx.fillRect(x,y,width,height);ctx.restore();
}
export function drawKqBotanicalSprite(ctx:Pen,s:KqBotanicalSprite,p:KqBotanicalPlacement,late:number,image:CanvasImageSource=s.img){
 ctx.save();
 if(late>.03)ctx.filter=`saturate(${1-late*.19}) sepia(${late*.13})`;
 ctx.drawImage(image,p.x,p.y,p.width,p.height);
 ctx.restore();
}
