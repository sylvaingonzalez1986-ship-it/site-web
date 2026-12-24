import {paintKqBedSoilTone} from "./kq-bed-soil-tone";
import {kqGalleryPoint,kqWormGalleryRoute,kqWormGalleryBody,kqWormGalleryGrowth,type KqGalleryGrowth} from "./kq-bed-worm-route";
import {kqBedUptakePaths,paintKqBedUptake,paintKqBedCompanionUptake,type kqBedUptake,type kqBedCompanionUptake} from "./kq-bed-uptake";
import {createMealPainter} from "./kq-bed-meals";
import {drawYoungCutSpecimen,paintPrunedDeparture,type PrunedDeparture} from "./kq-bed-cut-specimen";
import type {PlantCut,PlantCutState} from "./kq-bed-cut-graph";
import {drawKqTrialPlant,trainingArtPath,type LightTrial} from "./kq-bed-light-trial";
import type {KqBedTraining} from "./kq-bed-training";
import {createNutrientPainter} from "./kq-bed-nutrient-draw";
import type {KqBedNutrientPhase,KqBedNutrientRoute} from "@/lib/kq-bed-nutrient-route";
import type {KqFoliageTone} from "@/lib/kq-bed-foliage";
import {isKqPbiPlacement,type KqPbiPlacement} from "@/lib/kq-pbi-placement";
import {createKqBotanicalReader,drawKqBotanicalSprite,kqTintFoliage,kqBotanicalPlacement,kqBotanicalStage,type KqBotanicalPlacement,type KqBotanicalSprite} from "./kq-bed-botanical-sprite";
import {KQ_BED_SKY,KQ_BUD_NAMES,drawKqBedCanopy,kqBedCanopyLayout,kqCanopyLeafPoint,type KqBedCanopy,type KqCanopyLayout} from "./kq-bed-canopy";
/**
 * Macro theatre. 1000 logical units = 1 m across; the surface is at y ~= 125.
 * Local shapes, animals and movement are illustrations, never simulation inputs.
 * No Date, game RNG, storage, network or scheduler here. The owner supplies a
 * pausable clock in seconds and a snapshot. All passes share the same transform.
 */
import {KQ_BED_COMPANION_NAMES,KQ_BED_COMPANION_STAGES,kqBedPlantX,type KqBedCompanion} from "@/lib/kq-bed-companions";
import {createKqCompanionSpriteReader,type KqCompanionSprite} from "./kq-bed-companion-sprites";
import {kqBedReleasePose,type KqBedReleaseOrigin} from "@/lib/kq-bed-fauna-visual";
import {createKqPbiPainter} from "./kq-bed-pbi-macro";
import {KQ_BED_PBI_SPECIES,KQ_BED_PBI_STATUS,type KqBedPbiRelease} from "@/lib/kq-bed-pbi-reading";
import type {KqBedGallerySegment} from "@/lib/kq-medium-recipes";

import {KQ_MULCH_LABELS,type KqMulchCode} from "@/lib/kq-bed-mulch";
type Pen = CanvasRenderingContext2D;
type Cover = KqMulchCode;
type Random = () => number;
type Point = { x:number; y:number };
type Patch = { moisture?:number|null; activity?:number|null; food?:number|null; compact?:number|null;
  gallery?:number|null; mycelium?:number|null };
export type KqEcosystemScene = {
  bacteria?:[number,number,number];
  bacterialRespiration?:[number,number,number];
  feeding?:import("@/lib/kq-bed-food-web").KqBedFoodWeb["feeding"];
  actorLayers?:Record<string,number>; galleryDepths?:readonly [number,number,number]; gallerySegments?:readonly KqBedGallerySegment[];
  actorIds?:Partial<Record<"worms"|"springtails"|"woodlice",readonly string[]>>;
  actorMotion?:Readonly<Record<string,number>>;
  actorRefuge?:Readonly<Record<string,boolean>>;
  actorWater?:Readonly<Record<string,number|undefined>>;
  actorScale?:Readonly<Record<string,number>>;
  actorOrigins?:Readonly<Record<string,KqBedReleaseOrigin>>;
  depositMarkers?:Readonly<Record<string,KqBedReleaseOrigin>>;
  companions?:readonly KqBedCompanion[];
  pbi?:readonly KqBedPbiRelease[];
  rootAssociation?:number;
  rootPulse?:number;
  plant?:KqBedCanopy;
  // Derived live drawing only, never persisted in observation history.
  uptake?:ReturnType<typeof kqBedUptake>;
  companionUptake?:ReturnType<typeof kqBedCompanionUptake>;
  ollaX?:number;
  suppressPlantFallback?:boolean;
  trained?:{image:HTMLCanvasElement;perches:KqBotanicalSprite["perches"];revision:number;tick:number};
  visualTraining?:KqBedTraining;
  visualFreeCut?:{state:PlantCutState;preview:PlantCut|null;loss:readonly string[];gains:readonly string[];retained:readonly string[];strip?:{line:number;after:PlantCutState};guides?:{selected:string|null;before:PlantCutState}};
  visualLightTrial?:{state:LightTrial;pick:string|null;show:boolean};
  foliageTone?:KqFoliageTone;
  seed:number; waterProfile?:readonly number[]; wetPulse?:number; wetBands?:readonly number[]; moisture?:number|null; roots?:number; branches?:number; shoot?:number;
  mulch?:Cover|null; decay?:number|null; topdress?:{code:Cover;decay:number}; fungi?:number; worms:number; springtails:number; woodlice:number;
  activity?:number; mix?:{verm?:number; structure?:number; compost?:number; biochar?:number};
  zones?:ReadonlyArray<Patch>;
};
export type KqEcosystemHit = Point & { id:string; kind:'worms'|'springtails'|'woodlice'|'fungi'|'bacteria'|'roots'|'mulch'|'gallery'|'companion'|'pbi';
  label:string; action:string; detail:string; meal?:string; deposit?:Point&{progress:number}; foodPaths?:Point[][]; mineralPaths?:Point[][]; body?:Point[]; sample?:Point[]; mouth?:Point };
const {cos, sin, PI, floor, max, min, atan2, abs} = Math;
const distance2=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const tau=2*PI;
const unit=(x:number)=>max(0,min(1,x));
const smooth=(x:number)=>unit(x)**2*(3-2*unit(x));
function rng(seed:number):Random {
  let s=seed>>>0;
  return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
}
const surface=(x:number)=>124+4.4*sin(.024*x)+3.6*sin(.059*x)+1.4*sin(.241*x);
// Drawing, inspection and touch all use the same thirds of the cutaway.
const layerHeight=(520-125)/3;
export const kqBedLayerAt=(y:number)=>min(2,max(0,floor((y-125)/layerHeight)));
function inLayer(layer:number,offset:number){
  return 125+layer*layerHeight+min(layerHeight-5,max(2,offset));
}
function zone(s:KqEcosystemScene,x:number,y:number){
  const u=min(7,max(0,floor(x/125))), v=kqBedLayerAt(y);
  return s.zones?.[8*v+u];
}
function activity(s:KqEcosystemScene,x:number,y:number){
  return unit(zone(s,x,y)?.activity??s.activity??.7);
}
function oval(c:Pen,x:number,y:number,a:number,b:number,color:string,angle=0) {
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,angle,0,tau);c.fill();
}
function line(c:Pen,x:number,y:number,u:number,v:number,tint:string,w:number) {
  c.strokeStyle=tint;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function wash(c:Pen,x:number,y:number,r:number,from:string,to:string){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,from);g.addColorStop(1,to);
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function path(c:Pen,v:Point[]){
  c.beginPath();c.moveTo(v[0].x,v[0].y);
  for(let i=1;i<v.length;i++)c.lineTo(v[i].x,v[i].y);
}
const SKY_TEXTURE_TOP=-1120;
function horizon(c:Pen,r:Random){
  const g=c.createLinearGradient(0,SKY_TEXTURE_TOP,0,165);
  g.addColorStop(0,'#1a3935');g.addColorStop(.50,'#254a44');g.addColorStop(.73,'#345751');g.addColorStop(.85,'#557961');g.addColorStop(1,'#213d29');
  c.fillStyle=g;c.fillRect(0,SKY_TEXTURE_TOP,1000,177-SKY_TEXTURE_TOP);
  wash(c,363,-265,429,'#fff4c2b5','#fff1ac00');
  for(let i=0;i<118;i++){
    const x=r()*1060-30,y=KQ_BED_SKY+r()*535,k=4+r()*32;
    wash(c,x,y,k,i%3?'#ffffb82a':'#133d3342','#babe8700');
  }
  for(let i=0;i<100;i++){
    const x=r()*1000;
    oval(c,x,128-r()*12,12+r()*33,4+r()*10,i%3?'#1f32258e':'#8e8f5365',r()-.5);
  }
  wash(c,65,-127,315,'#082826ad','#112d2500');wash(c,940,-99,325,'#0b292cb0','#102e2000');
}
// Heightfield under raking light. Colour is interpolated between adjacent
// cells, rather than drawing a coloured grid. This expensive pass is cached.
function humus(c:Pen,s:KqEcosystemScene,r:Random,scale:number) {
  const w=c.canvas.width,h=c.canvas.height-floor(scale*110);
  const a=c.createImageData(w,h), out=a.data;
  const heights=new Float32Array(w*h);
  for(const [pitch,power] of [[74,11],[32,9],[15,7],[7,6],[3.6,4],[1.6,2.4]]){
    const step=pitch*scale,n=2+Math.ceil(w/step),ny=2+Math.ceil(h/step);
    const f=Float32Array.from({length:n*ny},()=>r()-.5);
    for(let y=0,d=0;y<h;y++){
      const v=y/step,j=floor(v),b=smooth(v-j);
      for(let x=0;x<w;x++,d++){
        const u=x/step,i=floor(u),t=smooth(u-i),k=j*n+i;
        const upper=f[k]+(f[k+1]-f[k])*t,lower=f[k+n]+(f[k+n+1]-f[k+n])*t;
        heights[d]+=power*(upper+(lower-upper)*b);
      }
    }
  }
  const wet=s.zones?.map(p=>p.moisture??s.moisture??.5)??[];
  const moist=(i:number,j:number)=>wet[max(0,min(7,i))+8*max(0,min(j,2))]??s.moisture??.5;
  for(let x=0;x<w;x++){
    const xx=x/scale,sf=surface(xx)+r()*3-1.5;
    const u=xx/125-.5,i=floor(u),fx=smooth(u-i);
    const bands=Array.from({length:3},(_,j)=>moist(i,j)*(1-fx)+moist(i+1,j)*fx);
    for(let y=0;y<h;y++){
      const yy=y/scale+110,q=y*w+x,m=q*4,H=heights[q];
      const dep=yy-sf+.35*H;
      if(dep<0)continue;
      const v=(yy-125+H*1.35)/132-.5,j=floor(v),fy=smooth(v-j);
      const water=bands[max(j,0)]*(1-fy)+bands[min(j+1,2)]*fy;
      const slope=H-(heights[q-1]??H)+.75*(H-(heights[q-w]??H));
      const occlusion=unit(.76+.052*H),falloff=1-.43*unit(dep/390);
      const light=(1.34-.72*water)*(.34+.82*occlusion)*falloff;
      const grain=(r()-.5)*27+16*slope+H*1.45;
      const highlight=dep<4?32:0;
      out[m]=(94+grain+highlight)*light+6;out[m+1]=(57+.79*grain+highlight)*light+5;
      out[m+2]=(36+.54*grain+highlight*.8)*light+6;out[m+3]=255;
    }
  }
  // Draw only the opaque soil, leaving the garden above the lip intact.
  const tile=document.createElement('canvas');tile.width=w;tile.height=h;
  tile.getContext('2d')?.putImageData(a,0,0);c.drawImage(tile,0,110,1000,h/scale);
  tile.width=tile.height=0;
}
function clod(c:Pen,r:Random,x:number,y:number,rx:number,ry:number,shade:number){
  const g=c.createLinearGradient(x-rx*.2,y-ry,x+rx*.25,y+ry);
  g.addColorStop(0,shade===0?'#ab805b':shade===1?'#795033':'#48382e');
  g.addColorStop(.45,shade===0?'#795035':shade===1?'#4c311f':'#34271d');
  g.addColorStop(1,'#1b120f');
  oval(c,x+1,y+ry*.55,rx*1.12,ry*.82,'#160d0999');
  c.beginPath();
  for(let i=0;i<16;i++){
    const a=i/16*tau,l=.79+r()*.37;
    c.lineTo(x+rx*cos(a)*l,y+ry*sin(a)*l);
  }
  c.closePath();c.fillStyle=g;c.fill();c.save();c.clip();
  const dots=5+floor(rx*ry*.68);
  for(let i=0;i<dots;i++) {
    const dx=x+(r()*2-1)*rx,dy=y+(r()*2-1)*ry;
    oval(c,dx,dy,.2+r()*min(2,rx*.26),.23+r()*min(1.5,ry*.27),i%4?'#1c120f57':'#ffc98d50',r()*PI);
  }
  c.restore();
}
function minerals(c:Pen,s:KqEcosystemScene,r:Random) {
  for(let i=0;i<1000;i++){
    const x=r()*1000,y=surface(x)+r()*391;
    if(i<220)clod(c,r,x,y,2+r()**3*16,2+r()**2*8,y>345?2:floor(3*r()));
    else if(i<600){
      const size=.6+r()**3*4;
      oval(c,x,y,size*1.25,size*.77,'#d7ad702f');oval(c,x,y-.56,size*1.23,size*.73,'#130d0bb0');
    }else{
      const k=r()*6.28,dx=cos(k)*(4+r()*18),dy=sin(k)*(4+r()*11);
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.7-3,y+dy*.6+3,x+dx,y+dy);
      c.strokeStyle=i%4?'#c7935d62':'#26170d88';c.lineWidth=.25+r()*.8;c.stroke();
    }
  }
  const pigments={verm:'#d6a75e',structure:'#eee1bf',compost:'#8d5736',biochar:'#111518'};
  for(const kind of Object.keys(pigments) as (keyof typeof pigments)[]){
    const amount=s.mix?.[kind]??0,fn=rng(s.seed+kind.charCodeAt(0));
    const n=min(225,Math.ceil(amount*(kind==='biochar'?.048:2.1)));
    for(let i=0;i<n;i++){
      const x=fn()*1000,y=surface(x)+5+fn()*388,z=.5+fn()**2*3.2;
      oval(c,x+.5,y+.8,z*1.1,z*.88,'#160d0ab3');c.fillStyle=pigments[kind];
      c.beginPath();for(let j=0;j<7;j++){
        const q=tau*j/7;c.lineTo(x+z*cos(q)*(.6+fn()*.67),y+z*sin(q)*(.45+fn()*.47));
      }
      c.closePath();c.fill();oval(c,x+.3*z,y+.2*z,z*.46,z*.41,'#20171363');
    }
  }
}
// Fixed geometry for a seed-grown plant. Extension and branching follow the
// existing visual clock. Neither weather nor a redraw can move an old junction.
type RootAxis={pts:Point[];width:number;order:number};
export function kqBedRootGeometry(s:Pick<KqEcosystemScene,"roots"|"branches"|"seed">){
  const root=unit(s.roots??0),spread=unit(s.branches??root);
  const collar={x:500,y:123},paths:RootAxis[]=[];
  // Drawing units, not measured diameters. Keep the radicle thinner than
  // the seedling stem (2.45) and thicken older tissue as the crown develops.
  const maxLength=376,diameter=1.18+3.46*smooth(root)*(.55+.45*spread);
  const lateralGrowth=unit(.36*Math.sqrt(spread)+1.3*spread);
  function grow(start:Point,direction:number,length:number,width:number,seed:number,order:number){
    const pts=[start],r=rng(seed);
    const step=order===1?6:4;
    let a=direction,side=r()<.5?-1:1;
    let fork=order===0?3:3+floor(2*r());
    for(let j=1;(j-1)*step<length;j++){
      const len=min(step,length-(j-1)*step);
      a+=.21*(direction-a)+(r()-.5)*(.47+order*.075);
      if(order===1)a+=.034*(PI/2-a);
      const prev=pts[j-1];
      const p={x:prev.x+len*cos(a),y:prev.y+len*sin(a)};
      if(p.y>515||p.y<123||p.x<0||p.x>1000)break;
      pts.push(p);
      if(order>=3||j!==fork)continue;
      // Only a completed segment can sprout. The youngest part stays bare.
      const behind=length-j*step-(order===0?8:5);
      const angle=order===0?PI/2-side*(.83+.58*r()):a+side*(.49+.78*r());
      const limit=order===0?(108+175*r())*(1-.64*j*step/maxLength)*lateralGrowth
        :order===1?25+42*r():6+15*r();
      const child=min(limit,behind*(order===0?.85:.45));
      if(child>.4){
        const thickness=order===0?.59+1.16*smooth(child/120):order===1?.44+.32*smooth(child/46):.32;
        // The shared point is also the route back to the stem for uptake.
        grow(p,angle,child,thickness,seed*29+j,order+1);
      }
      side=-side;
      fork+=order===0?(j<10?3+floor(2*r()):5+floor(3*r())):3+floor(3*r());
    }
    if(pts.length>1)paths.push({pts,width,order});
  }
  grow(collar,PI/2,maxLength*root,diameter,s.seed*89+137,0);
  return {collar,paths};
}

function rootNetwork(c:Pen,s:KqEcosystemScene,hits:KqEcosystemHit[]){
  const {collar,paths}=kqBedRootGeometry(s);
  const pivot=paths.at(-1);
  if(!pivot)return {threads:[],nutrientTargets:[],uptakePaths:[]};
  const focus=pivot.pts[min(24,Math.ceil((pivot.pts.length-1)*.68))];
  const action="Leur extension illustre le stade de la plante.";
  hits.push({...focus,id:"roots-0",kind:"roots",label:"Racines",action,detail:action,
    sample:paths.flatMap(axis=>axis.order<=1?axis.pts:[])});
  // Young roots are pale cylinders with a short tapered tip. A broad shadow
  // or a continuous gold highlight would make a new root look like a tuber.
  for(const {pts,width,order} of paths){
    const taper=order===0?.16+.54*smooth((width-1.18)/3.46):.48;
    for(let i=1;i<pts.length;i++){
      const p=pts[i-1],q=pts[i],t=(i-.5)/(pts.length-1);
      const w=width*(1-taper*t)*(1-.42*smooth((t-.8)/.2));
      // Fine hairs just behind the growing tip, independent of fungal threads.
      if(order===0&&i>1&&i<pts.length-1&&i>=pts.length-4){
        const dx=(q.x-p.x)/4,dy=(q.y-p.y)/4;
        for(let j=0;j<4;j++){
          const x=p.x+(j+.5)*dx,y=p.y+(j+.5)*dy;
          const side=(j%2?1:-1)*(1.2+.65*sin(17*i+5*j));
          line(c,x,y,x+side*dy-.38*dx,y-side*dx-.38*dy,'#fff0cda0',.26);
        }
      }
      if(w>1.5)line(c,p.x+.32,p.y+.56,q.x+.32,q.y+.56,'#1c100953',w+1);
      const color=w>2.2?'#ceb48a':order>=2?'#f0e2bcb3':order===1?'#f7e8c7e6':'#fff1d2';
      line(c,p.x,p.y,q.x,q.y,color,w);
      if(w>2.2)line(c,p.x-.22*w,p.y,q.x-.22*w,q.y,'#fff6d48f',.19*w);
    }
  }
  // An illustration of the confirmed root association, not a second fungus
  // simulation. A fixed seed keeps each strand in place as the network grows.
  const colonized=unit(s.rootAssociation??0);
  const rootThreads:Array<{from:Point;to:Point}>=[];
  if(colonized>0){
    c.save();
    for(const {pts,width} of paths){
      for(let i=1;i<pts.length;i++){
        const p=pts[i-1],q=pts[i];
        const r=rng(s.seed+113*Math.round(p.x)+29*Math.round(p.y));
        if(r()>=colonized*.81)continue;
        const a=atan2(q.y-p.y,q.x-p.x)+(r()>.5?1:-1)*PI*.47;
        const x=(p.x+q.x)/2,y=(p.y+q.y)/2,L=3+width*.52+r()*11;
        const endX=x+L*cos(a),endY=y+L*sin(a);
        if(endY<=130||endY>=514)continue;
        const midX=x+(endX-x)*.66,midY=y+(endY-y)*.66;
        if(rootThreads.length<14)rootThreads.push({from:{x:endX,y:endY},to:{x,y}});
        line(c,x,y,midX,midY,'#8dcdb78e',1.25);
        line(c,midX,midY,endX,endY,'#bee9d0b8',.8);
        line(c,midX,midY,midX+L*.49*cos(a+.83),midY+L*.49*sin(a+.83),'#b2d8be90',.72);
      }
    }
    c.restore();
  }
  const candidates=paths.filter(path=>path.pts[0]!==collar).flatMap(path=>{
    const point=path.pts[Math.floor(path.pts.length*.69)];
    return point.y>150&&point.y<310?[point]:[];
  });
  const nutrientTargets:Point[]=[];
  for(const point of candidates){
    if(nutrientTargets.length>=7)break;
    if(nutrientTargets.every(p=>Math.hypot(p.x-point.x,p.y-point.y)>26))nutrientTargets.push(point);
  }
  if(!nutrientTargets.length&&paths.length)nutrientTargets.push(paths.at(-1)!.pts.at(-1)!);
  return {threads:rootThreads,nutrientTargets,uptakePaths:kqBedUptakePaths(paths,s.ollaX)};
}
const leafX=315;
function leaf(c:Pen,x:number,y:number,angle:number,size:number,r:Random,decay:number,green=false){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  const gold=r()>.37,base=green?'#63703a':gold?'#b8571d':'#874726';
  const p=new Path2D(),shape=(t:number)=>6*sin(4*t)-5*t;
  p.moveTo(-54,0);
  for(const d of [1,-1]){
    for(let i=0;i<=60;i++){
      const t=d===1?i/60:1-i/60;
      const edge=sin(PI*t)**.73*(17+4*sin(29*t)+r()*3.3);
      const gaps=r();const nicks=1-smooth((decay-.1-gaps*.62)*2.1)*(.18+r()*.35);
      p.lineTo(-54+t*108,shape(t)+d*edge*nicks);
    }
  }
  p.closePath();
  const grad=c.createLinearGradient(-6,-18,4,20);
  grad.addColorStop(0,green?'#a6ab45':gold?'#ffc664':'#efa244');grad.addColorStop(.6,base);grad.addColorStop(1,'#482614');
  c.save();c.translate(2,5);c.fillStyle='#160b07b0';c.fill(p);c.restore();
  c.fillStyle=grad;c.fill(p);c.strokeStyle='#4b2618';c.lineWidth=.85;c.stroke(p);
  c.save();c.clip(p);
  for(let i=0;i<116;i++){
    const u=r(),size=.26+r()**3*3.4;
    oval(c,108*u-54,shape(u)+r()*40-20,size,size*.74,i%4?'#5e2e1738':'#efc37955',r()*PI);
  }
  for(let j=1;j<=9;j++){
    const t=j/11;
    for(const d of [-1,1]){
      const x=-54+108*t,y=shape(t),dy=23*d*sin(t*PI);
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+11,y+dy*.53,x+15,y+dy);
      c.strokeStyle='#ffcc6dbd';c.lineWidth=.65;c.stroke();
      for(let k=1;k<=3;k++)line(c,x+k*4,y+k*dy/5,x+k*4+7,y+(k+1)*dy/5,'#ffdea37a',.26);
    }
  }
  c.restore();
  c.beginPath();c.moveTo(-69,-9);c.bezierCurveTo(-35,14,0,4,54,shape(1));c.strokeStyle='#6b341c';c.lineWidth=2;c.stroke();
  c.strokeStyle='#efd187';c.lineWidth=1;c.stroke();c.restore();
}
function coverLayer(c:Pen,s:KqEcosystemScene,r:Random,lightDeposit=false){
  const cover=s.mulch,d=unit(s.decay??0);
  if(!cover)return;
  if(cover==='jute'){
    for(let j=0;j<7;j++){
      c.beginPath();
      for(let i=0;i<=250;i++)c.lineTo(i*4,surface(i*4)-17+j*3+.73*sin(i*1.5+j*3.14));
      c.strokeStyle=j%2?'#9a6435':'#d6a467';c.lineWidth=3.1;c.stroke();
    }
    for(let i=0;i<250;i++){
      const x=4*i,y=surface(x);
      for(let j=0;j<6;j++)line(c,x,y-17+j*3,x+.7,y-14+j*3,(i+j)%2?'#684023':'#edc688',1.85);
      if(r()<.1+d*.33)line(c,x,y,x+r()*14-7,y+r()*8+2,'#dab16e',.5);
    }
    return;
  }
  if(lightDeposit&&d>=1)return;
  for(let i=0;i<(lightDeposit?43:156);i++){
    const x=r()*1000,y=surface(x)-r()*15+6-(lightDeposit?8:0),t=r(),sz=.24+r()*.38,a=(r()-.5)*.8;
    const disappearing=t<d;
    const sub=rng(i*193+s.seed);
    if(disappearing){
      if(t<d-.3)continue;
      for(let j=0;j<4;j++)oval(c,x+sub()*17,y+sub()*9,1+sub()*3,1.3,'#9b5b2b',sub()*3);
    }else if(cover==='kitchen-compost'||cover==='coffee-compost'||cover==='terralba-alfalfa'||cover==='terralba-comfrey'){
      // Dark material in irregular crumbs rather than straw-shaped strokes.
      const coffee=cover==='coffee-compost';
      const colors=coffee?['#301e16','#5b3827','#8d5b3b']:cover==='terralba-alfalfa'?['#29351e','#556131','#849051']:cover==='terralba-comfrey'?['#2b2417','#55492c','#817548']:['#432c1d','#79532e','#b18458'];
      for(let j=0;j<(coffee?5:3);j++){
        const dx=(sub()-.5)*18,dy=(sub()-.5)*9,rx=(coffee?2.5:5)*(.5+sub())*(1-d*.4);
        oval(c,x+dx,y+dy+.8,rx*1.1,rx*.48,colors[0],a);
        oval(c,x+dx,y+dy,rx,rx*.45,colors[j%2+1],a);
      }
    }else if(cover==='garden-greens'||cover==='terralba-nettle'){
      const len=(8+sub()*15)*(1-d*.55);
      c.save(); c.translate(x,y); c.rotate(a);
      c.beginPath(); c.moveTo(-len,1); c.quadraticCurveTo(-3,-8,len,-3);
      c.quadraticCurveTo(2,7,-len,1); c.fillStyle=i%2?'#799444':'#4e652d'; c.fill();
      line(c,-len,1,len,-3,'#afba61',.85); c.restore();
    }else if(cover==='leaves'||(cover==='residues'&&i%3===0)){
      leaf(c,x,y,a,sz*(1-d*.4),sub,d,cover==='residues');
    }else{
      c.save();c.translate(x,y);c.rotate(a);
      const len=(cover==='chips'?31:72)*sz*(1-d*.45),h=cover==='chips'?5:cover==='straw'?2.15:2.9;
      const tone=cover==='chips'?'#ad6535':cover==='straw'?'#dca746':cover==='terralba-horsetail'?'#9daa68':'#837337';
      line(c,-len,2,len,2,'#281308b8',h+1.6);line(c,-len,0,len,0,tone,h);
      line(c,-len,-h*.35,len*.96,-h*.35,'#ffd688cc',h*.26);
      if(cover==='chips')line(c,-len*.8,h*.1,len*.9,h*.2,'#633919ab',.68);
      else oval(c,len,0,h*.4,h*.58,'#67381a');
      c.restore();
    }
  }
}
// Only the confirmed bands get filaments and a matching observation target.
// Legacy snapshots without layer data keep the old surface-only illustration.
// Replay the last group meal, not a new debit per frame. Blue illustrates
// water availability at companion roots, never an individual mineral dose.
function drawFeeding(c:Pen,scene:KqEcosystemScene,hits:KqEcosystemHit[],time:number){
  const meal=scene.feeding;
  function particle(path:Point[],phase:number){
    const t=phase%1,pos=t*(path.length-1),i=floor(pos),f=pos-i;
    const a=path[i],b=path[i+1],x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
    const radius=sin(PI*t);
    c.globalAlpha=.16*radius;
    oval(c,x,y,6,6,"#51caff");
    c.globalAlpha=.95*radius;
    oval(c,x,y,2,2,"#5fcfff");
    oval(c,x-.35,y-.4,.95,.95,"#e1fcff");
  }
  c.save();
  for(const h of hits){
    if(h.foodPaths){
      const water=h.kind==="companion";
      if(!water&&!(Number(meal?.fungi?.[Number(h.id.slice(6))])>0))continue;
      h.foodPaths.forEach((path,i)=>{
        if(water){particle(path,time/3.2+i*.37);return;}
        // Show uptake along the hypha itself instead of free floating tokens.
        c.lineCap="round";
        for(let j=1;j<path.length;j++){
          c.globalAlpha=.16+.72*(.5+.5*cos(time*2.1-j*.88+i*1.3));
          line(c,path[j-1].x,path[j-1].y,path[j].x,path[j].y,"#fff2ce",1.24);
        }
      });
    }
  }
  c.restore();
}
// A magnified colony around a piece of organic matter. Density denotes
// carbon biomass, not a head count. The current flux drives activity.
function bacterialColonies(c:Pen,s:KqEcosystemScene,hits:KqEcosystemHit[],time:number,zoom:number,selected?:string){
 if(!s.bacteria)return;
 for(let row=0;row<3;row++){
  const mass=s.bacteria[row];if(!mass)continue;
  const flux=s.bacterialRespiration?.[row]??0;
  const id="bacteria-"+row,focus=id===selected;
  const rand=rng(s.seed+7251+row*23);
  const x=385+row*83+rand()*55,y=inLayer(row,45+rand()*38);
  const action=flux?"La colonie décompose la matière organique.":"Activité au repos.";
  hits.push({x,y,id,kind:"bacteria",label:"Bactéries",action,detail:action});
  c.save();c.translate(x,y);
  c.globalAlpha=focus?1:.86;
  clod(c,rng(s.seed+row),0,0,9,5,2);
  if(focus||zoom>=1.6){
   for(let j=0;j<4+mass*2;j++){
    const a=rand()*tau,d=5+rand()*11,angle=a+rand()*2;
    const pulse=.5+.5*cos(time*flux*.95+j*3);
    const r=d+(flux ? .65*pulse : 0),px=cos(a)*r,py=sin(a)*r*.71;
    c.save();c.translate(px,py);c.rotate(angle);
    const division=flux&&j%4===0?pulse:0;
    const length=1.55+rand()*.78;
    for(const sign of [-1,1]){
     const center=sign*length*(.45+.56*division);
     oval(c,center,0,length*.68,1.05,"#092b27");
     oval(c,center,-.08,length*.61,.84,flux?"#53bc9d":"#7c958b");
     oval(c,center,-.36,length*.46,.34,flux?"#baffd0":"#b3c4b8");
     oval(c,center+.25,.13,.32,.26,"#1b6359");
    }
    c.restore();
   }
  }else{
   for(let j=0;j<3;j++)oval(c,j*4-4,j%2?-4:2,2.4,1.2,flux?"#8adec0":"#778d80",j);
  }
  c.restore();
 }
}
function mycelium(c:Pen,s:KqEcosystemScene,r:Random,targets:KqEcosystemHit[]){
  const fungi=s.fungi??0;if(!fungi)return;
  for(let row=0;row<3;row++){
   let found=false;
   const paths:Point[][]=[];
   for(const group of row?[4,6,2,0,3,1,5,7]:[2,3,1,6,0,4,5,7]){
    const x=group===2?leafX:50+125*group+r()*44;
    const y=inLayer(row,row?(found?40+r()*51:37+r()*13):15+r()*18);
    const density=unit(zone(s,x,y)?.mycelium??(row===0?fungi:0));
    if(!density)continue;
    const count=paths.length;
    if(!found){
      const action=["Filaments près de la surface.","Filaments dans la couche intermédiaire.","Filaments dans la couche profonde."][row];
      targets.push({id:"fungi-"+row,kind:"fungi",foodPaths:paths,x,y,label:"Mycélium",action,detail:action});
      found=true;
    }
    const sub=rng(s.seed+group*83+row*941);
    function branch(x:number,y:number,a:number,length:number,depth:number){
      const trace=paths.length===count&&depth===(row?2:3)?[{x,y}]:null;
      const segs=5;
      for(let i=0;i<segs;i++){
        const nx=x+cos(a)*length/segs,ny=y+sin(a)*length/segs;
        // Fine ivory strands organised by the existing density, not a new colony.
        line(c,x,y,nx,ny,depth>0?'#fff0cec7':'#f9e6bd9c',.48+depth*.24);
        if(i%2&&depth>0)branch(nx,ny,a+(sub()>.5?1:-1)*(.5+sub()*.62),length*.45,depth-1);
        trace?.push({x:nx,y:ny});
        x=nx;y=ny;a+=(sub()-.5)*.62;
      }
      if(trace)paths.push(trace.reverse());
    }
    c.save();c.globalAlpha=.35+.65*density;
    for(let i=0;i<1+floor(7*density);i++)branch(x,y,i*2.39,7+density*(12+sub()*32),row?2:3);
    c.restore();
   }
  }
}
function lane(s:KqEcosystemScene,i:number,t:number,layer?:number):Point{
  const side=i%2?-1:1,base=[322,704,879,144,602,432][i%6];
  const phase=(s.seed%37)*.126+i*.94;
  const drift=side*(36*sin(t*(7+(i%11)*.41)+phase)+19*sin(t*14.6+phase*2)-18*sin(phase));
  const meander=7*sin(t*27+phase)+2.5*sin(t*51+phase*3)+1.2*sin(t*82);
  return {x:base+(drift+meander)*min(1,t*4.5),
    y:layer===undefined?surface(base)+10+t*(337-29*(i%3))+9*sin(17*t+phase)*t
      :inLayer(layer,10+t*(layerHeight-22)+8*sin(17*t+phase)*t)};
}
function burrow(c:Pen,s:KqEcosystemScene,i:number){
  const depth=s.galleryDepths?.[i];
  if(!depth)return;
  const points=Array.from({length:92},(_,j)=>lane(s,i,j/91*min(1,depth/24),i));
  const r=rng(s.seed+3923*i);
  for(let j=1;j<points.length;j++){
    const p=points[j],q=points[j-1],g=zone(s,p.x,p.y)?.gallery??.2;
    const w=4.8+1.9*r()+3.6*g+1.6*sin(j*.26);
    line(c,p.x,p.y,q.x,q.y,'#24130f56',w+3.1);
    line(c,p.x,p.y,q.x,q.y,'#170e0bbc',w);
    if(j%2===0)oval(c,p.x+r()*8-4,p.y+r()*4,1+r()*2,1+r()*3,'#20141197',r()*PI);
    if(j%6===0){
      const offset=(r()-.5)*17;
      for(let k=0;k<6;k++)oval(c,p.x+offset+r()*4,p.y+r()*4,1+r()*.9,.4+r(),k%2?'#845a38':'#4a2d18',r()*PI);
    }
  }
}
// A stable actor key chooses the drawing lane and phase, never the order of
// the sampled animals or the order in which the observer selected them.
export function kqBedActorDrawingIndex(id:string|undefined,fallback:number){
  if(!id)return fallback;
  let hash=2166136261;
  for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619);
  return (hash>>>0)%89;
}
const companionTints={basil:["#49794b","#7caa63","#e8e3cb"],alyssum:["#456b45","#77995c","#ffead0"],thyme:["#547361","#819269","#d4a3b6"],marigold:["#4c7644","#719156","#f3ab41"],"white-clover":["#365536","#729950","#f1ead7"]};
const companionSize={basil:81,alyssum:38,thyme:51,marigold:87,"white-clover":24} as const;
function drawCompanion(c:Pen,p:KqBedCompanion,sprite?:KqCompanionSprite):KqEcosystemHit{
  const x=kqBedPlantX(p);
  const soil=surface(x),inPot=p.container==="pot",y=soil-(inPot?13:0),mass=unit(p.biomass/100);
  const height=Math.min(y-9,(p.stage==="seedling"?13:22)+mass*companionSize[p.species]);
  const [ink,leafTint,flower]=companionTints[p.species];
  if(inPot){
    oval(c,x,soil+18,24,7,"#100c0966");
    const pot=c.createLinearGradient(x-22,y,x+22,y+11);
    pot.addColorStop(0,"#684534");pot.addColorStop(.33,"#9f6b49");pot.addColorStop(.61,"#79513c");pot.addColorStop(1,"#412d24");
    path(c,[{x:x-22,y},{x:x+22,y},{x:x+16,y:y+39},{x:x-16,y:y+39},{x:x-22,y}]);
    c.fillStyle=pot;c.fill();
    c.strokeStyle="#402b24";c.lineWidth=1.5;c.stroke();
    oval(c,x,y,23,5.9,"#a16c4e");oval(c,x,y,20,4.2,"#362419");
  }
  const foodPaths:Point[][]=[],mineralPaths:Point[][]=[];
  const fullness=unit(p.roots/100);
  const length=p.roots>0&&!inPot&&p.rootLayer!==undefined
    ? Math.max(12,(395/3)*(p.rootLayer+.24+.36*fullness)+125-y)
    : fullness*(inPot?0:100);
  if(length>0){
    const R=rng(kqBedActorDrawingIndex(p.id,0)+620);
    const n=3+Math.round(fullness*5);
    for(let i=0;i<n;i++){
      const drift=(R()-.5)*(23+64*fullness),bend=(R()-.5)*12;
      const tail=length*(i===0?1:.27+R()*.7), tone=i%2?"#c3a47794":"#e0c591b3";
      const strand=(t:number)=>({x:x+drift*t+(sin(t*8+i)-sin(i))*bend*t,y:y+tail*t});
      if(i<3&&!inPot&&p.stage!=="senescent"){
        const route=Array.from({length:8},(_,j)=>strand(1-j/7));
        const tip=route[0];
        mineralPaths.push([{x:tip.x+(i%2?-8:8),y:tip.y+8},...route,{x,y:y-5}]);
        if(p.rootLayer!==undefined&&(p.water??0)>0)
          foodPaths.push([{x:tip.x+(i%2?14:-14),y:tip.y+5},...route]);
      }
      c.beginPath();c.moveTo(x,y);
      for(let j=1;j<=7;j++){const pos=strand(j/7);c.lineTo(pos.x,pos.y);}
      c.lineWidth=i===0?1.55:.78;c.strokeStyle=tone;c.stroke();
      for(const t of [.29,.51,.73]){
        const v=strand(t),d=R()>.5?1:-1;
        c.beginPath();c.moveTo(v.x,v.y);c.quadraticCurveTo(v.x+d*(4+R()*14),v.y+tail*.08,v.x+d*(7+R()*23),v.y+tail*.13);
        c.strokeStyle="#d6b77c70";c.lineWidth=.55;c.stroke();
      }
    }
  }
  oval(c,x,y+.5,inPot?14:9,inPot?2.8:2.1,"#130e0a7d");
  if(p.species==="white-clover"){
    const pale=p.stage==="senescent";
    const stems=Math.max(2,Math.ceil(12*mass));
    for(let i=0;i<stems;i++){
      const u=stems===1?0:i/(stems-1)*2-1;
      const dx=u*(9+p.cover*.51),dy=(5+height*.56)*(1-.32*Math.abs(u));
      const xx=x+dx,yy=y-dy+sin(i*4.8)*3;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.7,y-1,xx,yy);
      c.strokeStyle=pale?"#8b724e":ink;c.lineWidth=1.15;c.stroke();
      for(const a of [-2.64,-.51,1.56]){
        const rad=2.1+mass*2.7;
        oval(c,xx+cos(a)*rad,yy+sin(a)*rad,rad,rad*.66,pale?"#ad915e":i%2?leafTint:"#548343",a);
        if(!pale)oval(c,xx+cos(a)*rad*.79,yy+sin(a)*rad*.79,rad*.4,.65,"#bad394ae",a+1.57);
      }
      if(p.flowers>0&&i%3===1){
        const top=yy-height*.48;
        line(c,xx,yy,xx+1,top,ink,.9);
        for(let j=0;j<7;j++){
          const a=j*2.399;
          oval(c,xx+1+cos(a)*3.2,top+sin(a)*2.8,1.95,1.65,j%2?flower:"#d9cfb8",a);
        }
      }
    }
  }else if(sprite){
    const aspect=sprite.image.naturalWidth/sprite.image.naturalHeight;
    const width=height*aspect*.94;
    c.drawImage(sprite.image,x-width*sprite.anchorX,y+1-height*sprite.anchorY,width,height);
  }else{
    const stand=p.stage==="senescent"?"#92734d":ink;
    const foliage=p.stage==="senescent"?"#af915b":leafTint;
    line(c,x,y,x,y-height,stand,2.4);
    for(let i=1;i<=Math.ceil(1+mass*6);i++){
      const d=i%2?1:-1,t=(i+1)/(3+Math.ceil(1+mass*6)), yy=y-height*t;
      const spread=(5+unit(p.cover/100)*21)*(p.species==="alyssum"?1.25:1);
      line(c,x,yy,x+d*spread,yy-3,stand,1.3);
      oval(c,x+d*spread,yy-4,5+3*mass,2+1.6*mass,foliage,d*-.3);
    }
    if(p.flowers>0)for(let i=-1;i<=1;i++)oval(c,x+i*4.4,y-height+Math.abs(i)*2,3.8,3.5,flower);
  }
  const action=KQ_BED_COMPANION_STAGES[p.stage]+(inPot?" · Pot séparé.":" · Racines dans le bac.");
  return {x,y:y-height*.67,foodPaths,mineralPaths,id:"companion:"+p.id,kind:"companion",label:KQ_BED_COMPANION_NAMES[p.species],action,detail:action};
}
function drawGallery(c:Pen,g:KqBedGallerySegment):KqEcosystemHit{
  const a=kqGalleryPoint(g,0),b=kqGalleryPoint(g,g.progress),o=kqGalleryPoint(g,g.open);
  line(c,a.x,a.y,b.x,b.y,"#392821bb",8);
  // A real historical trace stays visible even when the passage closes.
  // The particulate seam is limited to the exact closed portion.
  if(g.open<g.progress){
    line(c,o.x,o.y,b.x,b.y,"#956f4e9f",4.4);
    c.save();c.lineCap="butt";c.setLineDash([2.4,3.8]);
    line(c,o.x,o.y,b.x,b.y,"#d1a3788a",1.2);
    c.restore();
  }
  if(g.open>0){
    line(c,a.x,a.y,o.x,o.y,"#a77b5055",8.6);
    line(c,a.x,a.y,o.x,o.y,"#21100de8",6.5);
    line(c,a.x,a.y,o.x,o.y,"#140c09eb",3.9);
  }
  const action=g.open<g.progress?"Une partie du passage s’est comblée.":g.inherited?"Ce passage existait déjà.":"Passage ouvert dans ce relevé.";
  return {...kqGalleryPoint(g,g.progress*.58),id:"gallery:"+g.id,kind:"gallery",label:g.inherited?"Galerie héritée":"Galerie du bac",action,detail:action};
}
function movement(s:KqEcosystemScene,species:"worms"|"springtails"|"woodlice",i:number){
  const key=s.actorIds?.[species]?.[i];
  return key ? s.actorMotion?.[key]??1 : 1;
}
// Keep each guild legible at different ages. Naturalistic tints
// echo the population bars; they encode role, not health or activity.
const wormTints={
  epigeic:['#853427','#ab5436','#963d2f','#eca277','#c95f4c','#ffe5ae','#ffb398'],
  endogeic:['#485143','#7d845e','#606a50','#d1c791','#a4a675','#fff1c4','#d8d1a1'],
  anecic:['#533545','#926171','#704c63','#d29e9a','#aa778e','#ffdbb7','#dfb4ba'],
} as const;
type WormRoutes=ReadonlyMap<string,NonNullable<ReturnType<typeof kqWormGalleryRoute>>>;
type WormGrowth=ReadonlyMap<string,{head:number;active:boolean}>;

function worm(c:Pen,s:KqEcosystemScene,i:number,time:number,zoom:number,routes:WormRoutes,growth:WormGrowth){
  const id=s.actorIds?.worms?.[i],layer=id?s.actorLayers?.[id]:undefined;
  const laneId=kqBedActorDrawingIndex(id,i);
  const palette=id?.startsWith('endogeic:')?wormTints.endogeic:id?.startsWith('anecic:')?wormTints.anecic:wormTints.epigeic;
  const travel=id?routes.get(id):undefined;
  const advancing=id?growth.get(id):undefined;
  const release=id?s.actorOrigins?.[id]:undefined;
  const size=id?s.actorScale?.[id]??1:1;
  const anchor=travel?travel.edges[0].from:release?{x:release.x,y:release.layer===layer?release.y:inLayer(layer??release.layer,55)}:lane(s,laneId,.35,layer);
  const water=id?s.actorWater?.[id]:undefined;
  const resting=water!==undefined&&(water<42||water>88);
  const speed=resting?0:activity(s,anchor.x,anchor.y)*movement(s,"worms",i),z=resting?0:time;
  const phase=z*(.128+(laneId%11)*.008)+laneId*2.8+.16*sin(.36*z+laneId*3.7);
  const t=.5-.39*(.20+.80*speed)*cos(phase);
  const motion=abs(sin(phase));
  const samples=zoom>1.8?80:48;
  const length=(46+3*sin(z*2.6+laneId))*size;
  let points:Point[];
  if(travel){
    const cycle=.5-.5*cos(phase*2.4);
    const start=min(length*.7,travel.length*.65);
    const head=advancing?.head??(resting?max(start,travel.length*.8):start+(travel.length-start)*(.12+(.28+.60*speed)*cycle));
    points=kqWormGalleryBody(travel,head,length,samples);
  }else{
    points=[];
    for(let j=0;j<=samples;j++){
      const u=j/samples;
      const f=t+(.5-u)*(.19+.018*sin(z*2.66-u*6))+.004*sin(z*3-u*7);
      if(release){
        const shape=lane(s,laneId,unit(f),layer),mid=lane(s,laneId,t,layer),walk=mid.x-lane(s,laneId,.5,layer).x;
        points.push({x:max(18,min(982,anchor.x+(shape.x-mid.x)*.72+walk*.3)),
          y:inLayer(layer??release.layer,anchor.y-125-(layer??release.layer)*layerHeight+(shape.y-mid.y)*.46)});
      }else points.push(lane(s,laneId,unit(f),layer));
    }
    const center={...points[samples/2]},pose=kqBedReleasePose(release,center,time,9);
    for(const p of points){p.x=pose.x+(p.x-center.x)*size;p.y=pose.y+(p.y-center.y)*size;}
    const dx=points[0].x-points[samples].x,dy=points[0].y-points[samples].y;
    const span=Math.hypot(dx,dy);
    if(span<length){
      const tangent=span>.01?atan2(dy,dx):.24*sin(laneId);
      const clearance=max(0,min(pose.y-131,514-pose.y));
      const tilt=Math.asin(min(abs(sin(tangent)),2*clearance/length))*Math.sign(sin(tangent));
      const angle=cos(tangent)<0?PI-tilt:tilt;
      const blend=smooth((length-span)/(length*.42));
      for(let j=0;j<=samples;j++){
        const u=.5-j/samples;
        const bend=4.2*size*sin(u*4.8)*cos(z*1.7+u*4+laneId);
        const x=pose.x+u*length*cos(angle)-bend*sin(angle);
        const y=pose.y+u*length*sin(angle)+bend*cos(angle);
        points[j].x+=(x-points[j].x)*blend;
        points[j].y+=(y-points[j].y)*blend;
      }
    }
  }
  const n=points.length-1;
  path(c,points);c.strokeStyle='#170805';c.lineWidth=6.9*size;c.stroke();
  c.strokeStyle=palette[0];c.lineWidth=4.9*size;c.stroke();
  for(let j=0;j<=n;j++){
    const p=points[j],q=points[j<n?j+1:max(0,j-1)],v=n?j/n:0;
    const k=sin(v*PI)**.4,r=(1.34+1.68*k)*(.96+.12*sin(v*12-z*2.6))*size;
    const a=atan2(q.y-p.y,q.x-p.x),band=v>.21&&v<.35;
    oval(c,p.x,p.y,r*.93,r+(.24*(+band))*size,band?palette[1]:palette[2],a);
    oval(c,p.x-.33*size,p.y-.5*size,r*.84,r*.79,band?palette[3]:palette[4],a);
    oval(c,p.x-.7*size,p.y-1.11*size,r*.59,r*.28,band?palette[5]:palette[6],a);
    if(j%2===0&&zoom>1.8)line(c,p.x+cos(a+PI/2)*r,p.y+sin(a+PI/2)*r,p.x-cos(a+PI/2)*r,p.y-sin(a+PI/2)*r,'#6933256a',.26);
  }
  // The head stays at the same end even when the worm backs up.
  return {...points[floor(n/2)],body:points,mouth:points[0],moving:!resting&&(advancing?.active||motion>.16&&speed>.18),inGallery:!!travel,resting,advancing:!!advancing?.active};
}
function woodlouse(c:Pen,x:number,y:number,angle:number,step:number,size:number){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  oval(c,0,1.55,8.5,3.8,'#0c0908b9');
  for(const side of [-1,1]){
    for(let i=0;i<7;i++){
      const f=sin(step+i*1.7+side*1.5),x=-5+i*1.6;
      line(c,x,side*1.7,x+f*.75,side*3.86,'#e1ba86',.45);
      line(c,x+f*.75,side*3.86,x+1.15*f-.68,side*(4.15+.72*cos(step+i*1.7)), '#e3b57c',.32);
    }
    line(c,6,side,9,side*1.7,'#c4986a',.37);line(c,9,side*1.7,11,side*(3.25+sin(step*.12)*.5),'#d0b38b',.26);
  }
  oval(c,0,0,7.8,3.88,'#1c2021');
  for(let i=0;i<=8;i++){
    const x=i*1.54-6.3,h=1.93+1.77*sin((i+.35)*PI/9);
    const g=c.createLinearGradient(0,-h,0,h);
    g.addColorStop(0,'#2d3636');g.addColorStop(.25,'#a4a294');g.addColorStop(.46,'#746e65');g.addColorStop(1,'#313038');
    c.fillStyle=g;c.beginPath();c.moveTo(x-1,-h);c.quadraticCurveTo(x+.34,0,x-1,h);c.lineTo(x+.5,h*.94);
    c.quadraticCurveTo(x+2,0,x+.5,-h*.94);c.fill();c.strokeStyle='#1f1b18';c.lineWidth=.17;c.stroke();
    for(const d of [-1,1])oval(c,x+.32,d*h*.67,.21,.31,'#dfc99e');
  }
  oval(c,6.8,-1.23,.42,.46,'#100d0b');oval(c,6.7,-1.3,.16,.13,'#fff6bc');c.restore();
}
function collembole(c:Pen,x:number,y:number,angle:number,step:number,size:number){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  oval(c,0,.37,1.6,.59,'#140c09b8');
  for(const d of [-1,1]){
    for(let j=0;j<3;j++)line(c,.37-.35*j,0,.37-.35*j+sin(step+j*2.2)*.24,.75*d,'#eee0bc',.09);
    line(c,1,d*.2,1.9,d*(.7+sin(step/7)*.23),'#f1debe',.1);
  }
  for(let j=0;j<6;j++)oval(c,j*.27-1.05,0,.34,.45-j*.026,j%2?'#f5e1bb':'#dac8a3');
  oval(c,.83,0,.51,.47,'#ffe9c3');oval(c,.98,-.19,.13,.13,'#201c1a');c.restore();
}
function foreground(c:Pen,s:KqEcosystemScene,r:Random){
  // Sparse occluders: fauna can emerge again without fading or changing scale.
  for(let w=0;w<min(6,s.worms);w++){
    const local=rng(s.seed+534*w);
    for(let i=0;i<15;i++){
      const pt=lane(s,w,local());
      clod(c,local,pt.x+(local()-.5)*14,pt.y,2+local()*6,1+local()*4,1+floor(2*local()));
    }
  }
  for(let i=0;i<80;i++){
    const x=r()*1000,y=surface(x)+r()*369;
    clod(c,r,x,y,2+r()*8,1+r()*5,floor(r()*3));
  }
  clod(c,r,366,125,23,17,1);
  clod(c,r,287,145,9,7,0);
  paintKqBedSoilTone(c,s.waterProfile);
  if(s.mulch==='leaves'){
    const d=unit(s.decay??0);
    if(d>.14&&d<1){
      for(let j=0;j<12;j++){
        const f=rng(s.seed+117*j+10);
        if(d>f()*.72+.28||d<f()*.45)continue;
        const u=f()*min(.11,d*.21);
        const point=lane(s,0,u);
        const dragged=s.worms&&activity(s,322,135)>.2&&j%3===0;
        leaf(c,dragged?point.x:305+f()*42,dragged?point.y:132+f()*9,f()-.5,.048+f()*.07,f,.78);
      }
    }
  }
  const shade=c.createLinearGradient(0,0,0,520);
  shade.addColorStop(0,'#00000000');shade.addColorStop(.58,'#06050400');shade.addColorStop(1,'#0e0b0aaa');
  c.fillStyle=shade;c.fillRect(0,0,1000,520);
}
function wetFront(c:Pen,t:number,bands:readonly number[]|undefined){
  if(!(t>0&&t<1))return;
  c.save();
  // No invented path or velocity. An observed rise illuminates that layer
  // as a whole; without a preceding profile only mark the confirmed input.
  if(bands?.some(delta=>delta>0)){
    for(let i=0;i<3;i++){
      const delta=bands[i];
      if(!(delta>0))continue;
      c.globalAlpha=sin(PI*t)*Math.min(.33,.08+delta/80);
      c.fillStyle="#8ac4c3";
      c.fillRect(0,125+i*layerHeight,1000,layerHeight);
    }
  }else{
    c.globalAlpha=sin(PI*t)*.38;
    for(const x of [180,375,448,694,758])oval(c,x,surface(x)+3,24+20*t,3,"#a4dbd4");
  }
  c.restore();
}

// Six rendered worms, not six inhabitants. Keep a representative of every
// present guild before a second one. A requested animal displaces only a peer.
export function kqBedWormSample(ids:readonly string[],requested?:string){
  const groups=new Map<string,string[]>();
  const guild=(id:string)=>id.split(":")[0];
  for(const id of ids){
    const key=guild(id);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(id);
  }
  const sample:string[]=[];
  for(let round=0;sample.length<min(6,ids.length);round++){
    for(const group of groups.values()){
      if(group[round]!==undefined&&sample.length<6)sample.push(group[round]);
    }
  }
  if(requested&&ids.includes(requested)&&!sample.includes(requested)){
    for(let i=sample.length-1;i>=0;i--){
      if(guild(sample[i])===guild(requested)){sample[i]=requested;break;}
    }
  }
  return sample;
}
function populate(c:Pen,s:KqEcosystemScene,time:number,zoom:number,fungi:KqEcosystemHit[],routes:WormRoutes,growth:WormGrowth){
  const hits:KqEcosystemHit[]=[];
  function hit(kind:KqEcosystemHit['kind'],i:number,x:number,y:number,label:string,action:string,mouth?:Point,body?:Point[]){
    const id=(kind==="worms"||kind==="springtails"||kind==="woodlice"?s.actorIds?.[kind]?.[i]:null)??kind+'-'+i;
    hits.push({kind,id,x,y,label,action,detail:action,mouth,body});
  }
  if(s.mulch)hit('mulch',0,leafX,117,KQ_MULCH_LABELS[s.mulch],s.mulch==='jute'?'La toile protège sans nourrir le sol.':
    s.decay==null?'Couverture en surface.':s.decay>.9?'La couverture arrive en fin de cycle.':s.decay>.14?'Des fragments se détachent de la couverture.':'La matière recouvre le sol.');
  hits.push(...fungi);
  for(let i=0;i<min(6,s.worms);i++){
    const p=worm(c,s,i,time,zoom,routes,growth);
    hit('worms',i,p.x,p.y,'Ver de compost',p.resting?'À l’arrêt dans cette couche.':p.advancing?'Il avance dans le nouveau passage relevé.':p.inGallery?'Il suit un passage ouvert.':p.moving?'Il se contracte pour avancer.':'Il ralentit.',p.mouth,p.body);
  }
  for(let i=0;i<min(10,s.woodlice);i++){
    const id=s.actorIds?.woodlice?.[i],layer=id?s.actorLayers?.[id]??0:0;
    const release=id?s.actorOrigins?.[id]:undefined;
    const n=kqBedActorDrawingIndex(id,i),home=release?release.x:n===0?leafX:72+((n*347+s.seed%117)%859);
    const resting=id&&s.actorRefuge?.[id];
    const rate=activity(s,home,inLayer(layer,50))*movement(s,"woodlice",i),t=time*(resting ? .018 : .133+.013*(n%9))+n*2.7;
    const a=t+.28*sin(t*1.72+n)+.055*sin(4*t),x=home+cos(a)*(resting?3:(n?45:75)*(.20+.80*rate));
    const offset=surface(x)-122+2*sin(.09*x+n*2.1)-5*Math.exp(-((x-366)**2)/159);
    // Give foragers crossing on the same piece of litter room to pass.
    const spacing=hits.reduce((gap,h)=>h.kind==="woodlice"&&abs(h.y-125)<30
      ?max(gap,14*smooth(1-abs(x-h.x)/32)):gap,0);
    const actualY=inLayer(layer,offset+(layer||resting?36+(n*29)%50:1+spacing));
    const pose=kqBedReleasePose(release,{x,y:actualY},time,8);
    const theta=atan2((surface(x+6)-surface(x-6))*.68,12)+(sin(a)>0?PI:0);
    const walking=!resting&&rate>0&&abs(sin(a))>.075;
    const scale=id?s.actorScale?.[id]??1:1;
    woodlouse(c,pose.x,pose.y,theta,walking?t*87:0,scale);
    const mouth={x:pose.x+cos(theta)*10*scale,y:pose.y+sin(theta)*10*scale};
    hit('woodlice',i,pose.x,pose.y,'Cloporte',resting?"À l’abri dans le sol.":layer?"Il explore un interstice.":!walking?'Il s’immobilise.':s.mulch==='leaves'&&abs(x-leafX)<42?'Il passe sous le bord de la feuille.':'Il progresse entre les débris de surface.',mouth);
  }
  for(let i=0;i<min(24,s.springtails);i++){
    const id=s.actorIds?.springtails?.[i],layer=id?s.actorLayers?.[id]??0:0;
    const release=id?s.actorOrigins?.[id]:undefined;
    const n=kqBedActorDrawingIndex(id,i),home=release?release.x:n<4?264+n*15:90+(n*211+s.seed%47)%813;
    const resting=id&&s.actorRefuge?.[id];
    const rate=activity(s,home,inLayer(layer,50))*movement(s,"springtails",i),t=time*(resting ? .09 : 1.12+.09*(n%12))+n*2.97;
    const k=floor(t),u=t-k,l=smooth(u*2.5);
    const tx=(j:number)=>21*sin(j*.95+n)+9*sin(j*2.97);
    const x=home+(tx(k)*(1-l)+tx(k+1)*l)*(resting ? .08 : .2+.8*rate);
    const jump=!resting&&(k+3*n)%9===3&&u<.4&&rate>0;
    const offset=layer||resting?26+(n*23)%74:surface(x)-125+7+n%4*3;
    const actualY=inLayer(layer,offset+(resting?1:5)*sin(k*.61+l*.61+n)-(jump?sin(l*PI)*18:0));
    const pose=kqBedReleasePose(release,{x,y:actualY},time,8);
    const facing=tx(k+1)>tx(k)?1:-1,scale=id?s.actorScale?.[id]??1:1;
    collembole(c,pose.x,pose.y,facing>0?0:PI,u<.4?t*32:0,scale);
    hit('springtails',i,pose.x,pose.y,'Collembole',resting?"À l’abri dans le sol.":jump?'Il bondit.':rate>0&&u<.4?'Il se faufile entre les grains.':'Il marque une pause.',jump||u<.4?undefined:{x:pose.x+1.25*facing*scale,y:pose.y});
  }
  return hits;
}

type BotanyFrame={sprite:Pick<KqBotanicalSprite,"perches">;layout:KqBotanicalPlacement};
function nearestPbiLane(p:Point,frame:BotanyFrame){
 const {layout,sprite}=frame;
 return sprite.perches.map(lane=>{
  const x=max(layout.x+lane.left*layout.width,min(p.x,layout.x+lane.right*layout.width));
  const y=layout.y+lane.y*layout.height;
  return {x,y,lane,d:Math.hypot(p.x-x,p.y-y)};
 }).sort((a,b)=>a.d-b.d)[0];
}
function drawPbi(c:Pen,painter:ReturnType<typeof createKqPbiPainter>,p:KqBedPbiRelease,time:number,scene:KqEcosystemScene,canopy:KqCanopyLayout|null,botany?:BotanyFrame):KqEcosystemHit{
  const {label,layer}=KQ_BED_PBI_SPECIES[p.code];
  const r=rng(kqBedActorDrawingIndex(p.id,0)+862);
  const young=p.life?.stage==="descendants"||p.life?.stage==="growing";
  const still=young&&p.code==="CARE-APHIDIUS";
  const a=r()*tau, phase=(still?0:time)*(p.effect==="pending"?.8:.42)+a;
  let x:number,y:number,heading:number;
  const onBloom=p.site==="flower"&&!!scene.plant&&scene.plant.phase>=3;
  if(layer==="canopy"&&botany?.sprite.perches.length){
    const {layout,sprite}=botany;
    // A flowering Orius example stays on actual painted tissue near the apex.
    const lane=onBloom?nearestPbiLane({x:layout.x+.5*layout.width,y:layout.y+.12*layout.height},botany)!.lane:
      p.origin?nearestPbiLane(p.origin,botany)!.lane:sprite.perches[Math.floor(r()*sprite.perches.length)];
    const left=layout.x+layout.width*lane.left,right=layout.x+layout.width*lane.right;
    x=left+(right-left)*(.5+sin(phase)*.31);
    y=layout.y+layout.height*lane.y;
    heading=(cos(phase)>=0?0:PI)+sin(phase*1.14)*.23;
  }else if(onBloom&&canopy?.buds.length){
    const bud=canopy.buds[canopy.buds.length-1];
    x=bud.point.x+sin(phase)*5;y=bud.point.y-4;
    heading=cos(phase)>=0?0:PI;
  }else if(layer==="canopy"&&!botany&&canopy?.leaves.length){
    // Position and direction are sampled directly on the painted leaflet.
    const leaf=canopy.leaves[Math.floor(r()*canopy.leaves.length)];
    const t=.32+r()*.37+sin(phase)*.078,offset=(r()-.5)*leaf.width*leaf.length*.63;
    const from=kqCanopyLeafPoint(leaf,t,offset),to=kqCanopyLeafPoint(leaf,t+.023,offset);
    x=from.x;y=from.y;
    heading=atan2(to.y-y,to.x-x)+cos(phase)*.22;
  }else{
    const center=p.origin?.medium==="soil"?p.origin.x:layer==="soil"?210+r()*590:425+r()*150;
    x=center+sin(phase)*(layer==="soil"?25:19);
    y=(p.origin?.medium==="soil"?p.origin.y:surface(x)+(layer==="soil"?27+r()*19:-6))+sin(phase*1.6)*3;
    heading=cos(phase)*.58+(cos(phase)<0?PI:0);
  }
  if(p.origin){
    const age=(Date.now()-Date.parse(p.origin.at))/1000;
    const t=unit((age-1.6)/5);
    x=p.origin.x+(x-p.origin.x)*t;
    y=p.origin.y+(y-p.origin.y)*t;
    if(age>=0&&age<9){c.beginPath();c.arc(p.origin.x,p.origin.y,7+2*t,0,2*PI);c.strokeStyle="#f0d788";c.lineWidth=.9;c.stroke();}
  }
  c.save();
  if(p.life?.vitality!==undefined)c.globalAlpha*=.38+.62*unit(p.life.vitality/100);
  if(!p.population&&p.life?.parentPresent){
    // A second representative shows the overlapping stages, not an individual count.
    // Keep the offsets inside the same rendered leaf or soil pocket.
    painter.paint(c,p.code,time,a+.72,x+(heading<PI/2?-8:8),y,heading,1,"standard");
  }
  painter.paint(c,p.code,time,a,x,y,heading,p.life?.scale,
    young?"young":p.code==="CARE-CHRYSOPERLA"&&p.life?.stage==="adult"?"mature":"standard");
  c.restore();
  return {x,y,id:p.id,kind:"pbi",label,action:KQ_BED_PBI_STATUS[p.effect],detail:"Représentant illustré du lâcher."};
}


// Display a bounded sample. A hit on any member opens the same release and
// never creates another receipt, food event or withdrawal target.
function drawPbiSample(c:Pen,painter:ReturnType<typeof createKqPbiPainter>,p:KqBedPbiRelease,hit:KqEcosystemHit,time:number,canopy:KqCanopyLayout|null,botany?:BotanyFrame){
 const count=p.population;
 if(!count||count.total<2)return;
 const leadYoung=p.life?.stage==="growing"||p.life?.stage==="descendants";
 const extra=min(count.total-1,3,floor(Math.log2(count.total)/2)+1);
 // Include both life stages whenever the population is mixed.
 const minYoung=count.young&&!leadYoung?1:0;
 const maxYoung=count.adults&&leadYoung?extra-1:extra;
 const young=max(minYoung,min(maxYoung,Math.round((extra+1)*count.young/count.total)-Number(leadYoung)));
 const layer=KQ_BED_PBI_SPECIES[p.code].layer;
 const seed=kqBedActorDrawingIndex(p.id,0);
 const r=rng(seed*3169+231);
 hit.sample=[{x:hit.x,y:hit.y}];
 c.save();
 if(p.life?.vitality!==undefined)c.globalAlpha*=.38+.62*unit(p.life.vitality/100);
 for(let i=0;i<extra;i++){
  const juvenile=i<young;
  const phase=r()*tau,still=juvenile&&p.code==="CARE-APHIDIUS";
  const t=phase+(still?0:time*(.34+.1*i));
  let x:number,y:number,angle:number;
  if(layer==="canopy"&&botany?.sprite.perches.length){
   const {layout,sprite}=botany;
   const lane=sprite.perches[(seed+i*3)%sprite.perches.length];
   x=layout.x+layout.width*(lane.left+(lane.right-lane.left)*(.5+.32*sin(t)));
   y=layout.y+layout.height*lane.y;
   angle=cos(t)>0?0:PI;
  }else if(layer==="canopy"&&!botany&&canopy?.leaves.length){
   const leaf=canopy.leaves[(seed+i*3)%canopy.leaves.length];
   const u=.47+.2*sin(t);
   const from=kqCanopyLeafPoint(leaf,u,0),to=kqCanopyLeafPoint(leaf,u+.03,0);
   x=from.x;y=from.y;angle=atan2(to.y-y,to.x-x)+(cos(t)>0?0:PI);
  }else{
   const center=p.origin?.x??(still?500:hit.x);
   const base=p.origin?.y??(still?surface(center)-6:hit.y);
   x=max(12,min(988,center+(i%2===0?1:-1)*(20+i*14)+sin(t)*9));
   y=layer==="soil"?min(510,max(surface(x)+5,base+7*cos(t))):surface(x)-6;
   angle=cos(t)>0?0:PI;
  }
  if(p.origin){
   const amount=unit(((Date.now()-Date.parse(p.origin.at))/1000-1.6)/5);
   x=p.origin.x+(x-p.origin.x)*amount;y=p.origin.y+(y-p.origin.y)*amount;
  }
  if(hit.sample.some(a=>Math.hypot(a.x-x,a.y-y)<9))continue;
  hit.sample.push({x,y});
  painter.paint(c,p.code,time,phase,x,y,angle,juvenile?p.life?.scale??.6:1,juvenile?"young":p.code==="CARE-CHRYSOPERLA"?"mature":"standard");
 }
 c.restore();
}

export function createKqEcosystemRenderer(onSpriteReady?:()=>void){
  const sprites=createKqCompanionSpriteReader(onSpriteReady);
  const pbiPainter=createKqPbiPainter();
  const botany=createKqBotanicalReader(onSpriteReady);
  let trialArt:HTMLImageElement|undefined;
  let spriteRevision=-1;
  let background:HTMLCanvasElement|undefined,front:HTMLCanvasElement|undefined,key='';
  let last:KqEcosystemScene|undefined;
  let sky:HTMLCanvasElement|undefined,skySeed:number|undefined,canopyPaint:HTMLCanvasElement|undefined,canopy:KqCanopyLayout|null=null;
  let currentBotany:BotanyFrame|undefined;
  let foliagePaint:HTMLCanvasElement|undefined;
  let paintedFoliage:KqFoliageTone|undefined, paintedPlant:KqBotanicalSprite|undefined, lastTone:KqFoliageTone|undefined;
  let lastSuppressFallback:boolean|undefined;
  let lastTraining:KqBedTraining|undefined;
  let canopyKey='',atlasRevision=0,paintedAtlas=-1,disposed=false;
  let lastPlant:KqBedCanopy|undefined,lastShoot:number|undefined;
  const buds=new Map<number,HTMLImageElement>();
  function readBud(i:number) {
    const stored=buds.get(i);
    if(stored)return stored.complete&&stored.naturalWidth?stored:undefined;
    const img=new Image();
    img.onload=()=>{if(!disposed){atlasRevision++;onSpriteReady?.();}};
    buds.set(i,img);
    img.src=`/placard/sol-vivant/floraison-${KQ_BUD_NAMES[i]}.webp`;
    return undefined;
  }
  const paintNutrients=createNutrientPainter();
  const paintMeals=createMealPainter();
  let roots:ReturnType<typeof rootNetwork>={threads:[],nutrientTargets:[],uptakePaths:[]};
  const stationaryHits:KqEcosystemHit[]=[];
  let wormIds:readonly string[]|undefined,sample:readonly string[]=[],choice:string|undefined;
  let cachedGrowing="";
  let routeSegments:KqEcosystemScene["gallerySegments"],routeIds:KqEcosystemScene["actorIds"],routeLayers:KqEcosystemScene["actorLayers"];
  let routes=new Map<string,NonNullable<ReturnType<typeof kqWormGalleryRoute>>>();
  let growth=new Map<string,KqGalleryGrowth>(),previousLive:KqEcosystemScene["gallerySegments"];
  function dispose(){
    if(background)background.width=background.height=0;
    if(front)front.width=front.height=0;
    if(sky)sky.width=sky.height=0;
    if(canopyPaint)canopyPaint.width=canopyPaint.height=0;
    if(foliagePaint)foliagePaint.width=foliagePaint.height=0;
    for(const img of buds.values())img.onload=null;
    buds.clear();disposed=true;
    if(trialArt)trialArt.onload=null;trialArt=undefined;
    sky=canopyPaint=foliagePaint=background=front=undefined;last=undefined;key='';sprites.dispose();pbiPainter.dispose();botany.dispose();
  }
  function drawPruned(ctx:Pen,event:PrunedDeparture,t:number,reduced:boolean){
    return trialArt?paintPrunedDeparture(ctx,trialArt,event,t,reduced):false;
  }
  function draw(ctx:Pen,scene:KqEcosystemScene,seconds:number,zoom=1,selected?:string,nutrients?:{route:KqBedNutrientRoute;phase:KqBedNutrientPhase;progress:number},galleryLive=false):KqEcosystemHit[]{
    if(scene.gallerySegments!==routeSegments||scene.actorIds!==routeIds||scene.actorLayers!==routeLayers){
      routeSegments=scene.gallerySegments;routeIds=scene.actorIds;routeLayers=scene.actorLayers;
      routes=new Map((routeIds?.worms??[]).flatMap(id=>{
        const route=kqWormGalleryRoute(routeSegments??[],id,routeLayers?.[id]);
        return route?[[id,route] as const]:[];
      }));
    }
    if(!galleryLive){growth.clear();previousLive=undefined;}
    else if(previousLive!==scene.gallerySegments){
      const before=previousLive;
      growth=new Map(before?Array.from(routes).flatMap(([id,route])=>{
        const water=scene.actorWater?.[id];
        if(water!==undefined&&(water<42||water>88))return [];
        const delta=kqWormGalleryGrowth(before,route,seconds);
        if(delta)return [[id,delta] as const];
        // An identical reread while the animation is playing is not a new
        // excavation or a reason to interrupt the one already presented.
        const running=growth.get(id),tip=route.edges[route.edges.length-1].segment;
        const old=running?.segment;
        return running&&old&&tip.id===old.id&&tip.open===old.open&&tip.progress===old.progress&&
          tip.x1===old.x1&&tip.x2===old.x2&&tip.y1===old.y1&&tip.y2===old.y2?[[id,running] as const]:[];
      }):[]);
      previousLive=scene.gallerySegments;
    }
    // A confirmed extension is shown once. The entire historic path is
    // left static. This shares the pausable canvas clock, never a game timer.
    const tips=new Map<string,KqBedGallerySegment>(),advancing=new Map<string,{head:number;active:boolean}>();
    for(const [id,g] of growth){
      const t=unit((seconds-g.start)/2.3);
      if(t>=1){growth.delete(id);continue;}
      const route=routes.get(id);
      if(!route)continue;
      const open=g.before+(g.opening-g.before)*smooth(t);
      const advance=distance2(kqGalleryPoint(g.segment,g.opening),kqGalleryPoint(g.segment,open));
      tips.set(g.segment.id,{...g.segment,open,progress:max(g.beforeProgress,open)});
      advancing.set(id,{head:route.length-advance,active:true});
    }
    const growingKey=Array.from(tips.keys()).join("/");
    // Pulse is transient; do not invalidate two large rasters on each frame.
    const next=scene===last?key:JSON.stringify({...scene, uptake:undefined, feeding:undefined, trained:undefined,foliageTone:undefined,suppressPlantFallback:undefined,rootPulse:undefined,wetPulse:undefined,wetBands:undefined,actorMotion:undefined,actorWater:undefined,actorScale:undefined,actorOrigins:undefined,depositMarkers:undefined,plant:undefined,visualTraining:undefined,visualLightTrial:undefined,visualFreeCut:undefined,
      shoot:Math.round((scene.shoot??0)*500),roots:Math.round((scene.roots??0)*500),
      branches:Math.round((scene.branches??0)*500)});
    last=scene;
    if(!background||!front||key!==next||cachedGrowing!==growingKey||spriteRevision!==sprites.revision()){
      cachedGrowing=growingKey;
      spriteRevision=sprites.revision();
      const size=1.25;
      background??=document.createElement('canvas');front??=document.createElement('canvas');
      for(const canvas of [background,front]){canvas.width=1000*size;canvas.height=520*size;}
      const c=background.getContext('2d'),f=front.getContext('2d');
      if(!c||!f){dispose();return [];}
      for(const con of [c,f]){con.scale(size,size);con.lineCap='round';con.lineJoin='round';}
      const seed=scene.seed;
      humus(c,scene,rng(seed+187),size);minerals(c,scene,rng(seed+235));
      paintKqBedSoilTone(c,scene.waterProfile);
      stationaryHits.length=0;
      if(scene.gallerySegments){
        for(const g of scene.gallerySegments)if(!tips.has(g.id))stationaryHits.push(drawGallery(c,g));
      }else for(let i=0;i<3;i++)burrow(c,scene,i);
      coverLayer(c,scene,rng(seed+52));
      if(scene.topdress)coverLayer(c,{...scene,mulch:scene.topdress.code,decay:scene.topdress.decay},rng(seed+431),true);
      // Keep the collar connected to the stem through the cut face of the mulch.
      roots=rootNetwork(c,scene,stationaryHits);
      mycelium(c,scene,rng(seed+41),stationaryHits);
      for(const p of scene.companions?.slice(0,4)??[])stationaryHits.push(drawCompanion(c,p,sprites.read(p)));
      foreground(f,scene,rng(seed+11));key=next;
    }
    if(!sky||skySeed!==scene.seed){
      sky??=document.createElement('canvas');sky.width=750;sky.height=Math.ceil(.75*(177-SKY_TEXTURE_TOP));skySeed=scene.seed;
      const paint=sky.getContext('2d');
      if(paint){paint.scale(.75,.75);paint.translate(0,-SKY_TEXTURE_TOP);horizon(paint,rng(scene.seed+301));}
    }
    if((scene.visualLightTrial||scene.visualFreeCut)&&!trialArt){
      trialArt=new Image();
      trialArt.onload=()=>{if(!disposed)onSpriteReady?.();};
      trialArt.src=trainingArtPath;
    }
    const useTrialArt=Boolean(scene.visualLightTrial&&scene.visualTraining&&trialArt?.naturalWidth);
    const botanical=scene.visualTraining||scene.suppressPlantFallback?undefined:botany.read(kqBotanicalStage(scene.plant,scene.shoot));
    const tone=scene.foliageTone??"neutral";
    const nextCanopy=scene.plant===lastPlant&&scene.shoot===lastShoot&&tone===lastTone&&scene.visualTraining===lastTraining&&scene.suppressPlantFallback===lastSuppressFallback?canopyKey:JSON.stringify([scene.plant??scene.shoot??0,tone,scene.visualTraining,scene.suppressPlantFallback]);
    lastPlant=scene.plant;lastShoot=scene.shoot;lastTone=tone;lastTraining=scene.visualTraining;lastSuppressFallback=scene.suppressPlantFallback;
    if(canopyKey!==nextCanopy||paintedAtlas!==atlasRevision){
      canopyKey=nextCanopy;paintedAtlas=atlasRevision;
      canopy=kqBedCanopyLayout(scene.plant,scene.shoot,scene.visualTraining);
      if(canopy&&!botanical&&!scene.suppressPlantFallback){
       canopyPaint??=document.createElement('canvas');
       const ratio=2;
       canopyPaint.width=590*ratio;canopyPaint.height=(141-KQ_BED_SKY)*ratio;
       const paint=canopyPaint.getContext('2d');
       if(paint){paint.scale(ratio,ratio);paint.translate(-205,-KQ_BED_SKY);paint.lineCap='round';paint.lineJoin='round';drawKqBedCanopy(paint,canopy,readBud);kqTintFoliage(paint,205,canopy.tip.y,590,canopy.base.y-canopy.tip.y,tone);}
      }else if(canopyPaint)canopyPaint.width=canopyPaint.height=0;
    }
    ctx.save();ctx.beginPath();ctx.rect(0,-1600,1000,2120);ctx.clip();
    ctx.lineJoin='round';ctx.lineCap='round';
    ctx.fillStyle="#1a3935";ctx.fillRect(0,-1600,1000,1600+SKY_TEXTURE_TOP);
    ctx.drawImage(sky,0,SKY_TEXTURE_TOP,1000,177-SKY_TEXTURE_TOP);
    ctx.drawImage(background,0,0,1000,520);
    const dynamicGalleries=Array.from(tips.values()).filter(g=>g.open>0).map(g=>drawGallery(ctx,g));
    const frame=canopy&&botanical?{sprite:botanical,layout:kqBotanicalPlacement(botanical,canopy)}:undefined;
    const trained=scene.trained;
    const height=canopy?canopy.base.y-canopy.tip.y:0;
    const drawing=trained&&height?{sprite:trained,layout:{x:500-height*.75,y:126-height,width:height*1.5,height}}:undefined;
    currentBotany=drawing??frame;
    if(trialArt?.naturalWidth&&scene.visualFreeCut){
      const trial=scene.visualFreeCut;drawYoungCutSpecimen(ctx,trialArt,trial.state,trial.preview,trial.loss,trial.gains,trial.retained,trial.strip,trial.guides);
    }else if(useTrialArt&&trialArt&&scene.visualTraining&&scene.visualLightTrial){
      drawKqTrialPlant(ctx,trialArt,scene.visualTraining,scene.visualLightTrial.state,scene.visualLightTrial.pick,scene.visualLightTrial.show);
    }else if(drawing&&trained){
      const {x,y,width,height}=drawing.layout;
      ctx.drawImage(trained.image,x,y,width,height);
    }else if(frame){
      if(tone!=="neutral"&&(paintedPlant!==frame.sprite||paintedFoliage!==tone)){
        foliagePaint??=document.createElement("canvas");
        const img=frame.sprite.img;
        const ratio=Math.min(1,768/Math.max(img.naturalWidth,img.naturalHeight));
        foliagePaint.width=Math.max(1,Math.round(img.naturalWidth*ratio));
        foliagePaint.height=Math.max(1,Math.round(img.naturalHeight*ratio));
        const brush=foliagePaint.getContext("2d");
        if(brush){
          brush.drawImage(img,0,0,foliagePaint.width,foliagePaint.height);
          kqTintFoliage(brush,0,0,foliagePaint.width,foliagePaint.height,tone);
          paintedPlant=frame.sprite;paintedFoliage=tone;
        }
      }
      drawKqBotanicalSprite(ctx,frame.sprite,frame.layout,canopy?.late??0,
        tone!=="neutral"&&paintedPlant===frame.sprite&&paintedFoliage===tone?foliagePaint:undefined);
    }
    else if(!scene.suppressPlantFallback&&canopy&&canopyPaint?.width)ctx.drawImage(canopyPaint,205,KQ_BED_SKY,590,141-KQ_BED_SKY);
    wetFront(ctx,scene.wetPulse??0,scene.wetBands);
    if(scene.rootPulse!==undefined&&roots.threads.length){
      for(const [i,{from,to}] of roots.threads.entries()){
        const t=unit((scene.rootPulse-i*.017)*1.23);
        if(t===0||t===1)continue;
        const x=from.x+(to.x-from.x)*t,y=from.y+(to.y-from.y)*t;
        ctx.save();ctx.globalAlpha=.88*sin(PI*t);
        oval(ctx,x,y,2.1,2.1,'#e1fff1');
        ctx.restore();
      }
    }
    if(wormIds!==scene.actorIds?.worms||selected!==choice){
      wormIds=scene.actorIds?.worms;choice=selected;
      sample=wormIds?kqBedWormSample(wormIds,choice):[];
    }
    const matterWorm=nutrients?.phase==="matter"?nutrients.route.matter?.find(a=>a.kind==="worms")?.id:undefined;
    const visibleSample=matterWorm&&wormIds?.includes(matterWorm)&&!sample.includes(matterWorm)
      ? [matterWorm,...sample].slice(0,6):sample;
    const visible=wormIds?{...scene,actorIds:{...scene.actorIds,worms:visibleSample},worms:visibleSample.length}:scene;
    const points=populate(ctx,visible,seconds,zoom,stationaryHits,routes,advancing);
    points.push(...dynamicGalleries);
    if(scene.mulch==='leaves'){
      const d=unit(scene.decay??0);
      if(d<.97)leaf(ctx,leafX,116,-.14,1.04-.5*d,rng(scene.seed+42),d);
    }
    ctx.drawImage(front,0,0,1000,520);
    const releases=scene.pbi?.filter(p=>p.visible&&p.population?.total!==0)??[];
    const focusedRelease=releases.find(p=>p.id===selected);
    // At macro scale the selected group must remain identifiable, even
    // where several releases share exactly the same leaflet.
    const visibleReleases=focusedRelease?.population&&zoom>=8?[focusedRelease]:releases.slice(0,5);
    if(focusedRelease&&!visibleReleases.includes(focusedRelease))visibleReleases[4]=focusedRelease;
    for(const release of visibleReleases){
      const hit=drawPbi(ctx,pbiPainter,release,seconds,scene,canopy,currentBotany);
      drawPbiSample(ctx,pbiPainter,release,hit,seconds,canopy,currentBotany);
      points.push(hit);
    }
    bacterialColonies(ctx,scene,points,seconds,zoom,selected);
    if(!nutrients){drawFeeding(ctx,scene,points,seconds);paintMeals(ctx,scene,points,seconds,selected);}
    if(nutrients)paintNutrients(ctx,{...nutrients,targets:roots.nutrientTargets,actors:points,soilTop:125});
    ctx.restore();
    return points;
  }
  function pickPbiOrigin(x:number,y:number,medium:KqPbiPlacement["medium"],wide=false){
   const lane=medium==="canopy"&&currentBotany?nearestPbiLane({x,y},currentBotany):null;
   if(medium==="canopy"&&(!lane||(!wide&&lane.d>27)))return null;
   const origin={medium,x:Math.round(lane?.x??x),y:Math.round(lane?.y??y)};
   return isKqPbiPlacement(origin)?origin:null;
  }
  // Draw above the wet soil so the water halo cannot darken the mineral symbols.
  function drawUptake(ctx:Pen,scene:KqEcosystemScene,seconds:number){
    if(!canopy||!scene.uptake?.length||scene.visualTraining)return [];
    return paintKqBedUptake(ctx,roots.uptakePaths,scene.uptake,canopy.base.y-canopy.tip.y,seconds,scene.ollaX);
  }
  function drawCompanionUptake(ctx:Pen,scene:KqEcosystemScene,seconds:number,selected?:string){
    if(!scene.companionUptake||scene.visualTraining)return;
    for(const hit of stationaryHits){
      if(hit.kind!=="companion"||!hit.mineralPaths||selected&&hit.id!==selected)continue;
      const active=scene.companionUptake[hit.id];
      if(active?.length)paintKqBedCompanionUptake(ctx,hit.mineralPaths,active,seconds,scene.ollaX);
    }
  }
  return {drawPruned,draw,drawUptake,drawCompanionUptake,dispose,pickPbiOrigin};
}
