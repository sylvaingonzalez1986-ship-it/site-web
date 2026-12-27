import {kqBedSky,kqBedShade,kqBedInfiltration,kqBedSeed} from "./kq-v3-lumiere";
import {v3Terre} from "./kq-v3-terre";
import {paintKqBedSoilTone} from "./kq-bed-soil-tone";
import {kqGalleryPoint,kqWormGalleryRoute,kqWormGalleryBody,kqWormGalleryGrowth,type KqGalleryGrowth} from "./kq-bed-worm-route";
import {kqBedUptakePaths,paintKqBedUptake,paintKqBedCompanionUptake,type kqBedUptake,type kqBedCompanionUptake} from "./kq-bed-uptake";
import {createMealPainter,mealStage} from "./kq-bed-meals";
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
  artHour?:number; seed:number; waterProfile?:readonly number[]; wetPulse?:number; wetBands?:readonly number[]; moisture?:number|null; roots?:number; branches?:number; shoot?:number;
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
  wash(c,65,-127,315,'#082826ad','#112d2500');wash(c,940,-99,325,'#0b292cb0','#102e2000');atelierHorizon(c);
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
  reliefEnGrappes(heights,w,h,s.seed,false);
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
      const grain=(r()-.5)*19+4*slope+H*.38;
      litField(heights,w,q,H,dep,water,grain,out,m);
    }
  }
  // Draw only the opaque soil, leaving the garden above the lip intact.
  const tile=document.createElement('canvas');tile.width=w;tile.height=h;
  tile.getContext('2d')?.putImageData(a,0,0);c.drawImage(tile,0,110,1000,h/scale);
  tile.width=tile.height=0;
}
function clod(c:Pen,r:Random,x:number,y:number,rx:number,ry:number,shade:number){
  // Keep the original PRNG stream for the placement of everything that follows.
  const key=floor(r()*2147483647);
  for(let i=1,n=16+5*(5+floor(rx*ry*.68));i<n;i++)r();
  const t=c.getTransform?.();
  if(t?.a>0&&!t.b&&!t.c){
    const u=x*t.a+t.e,v=y*t.d+t.f;
    if(u<-(rx*1.5+3)*t.a||u>c.canvas.width+(rx*1.5+3)*t.a||v<-(ry*1.7+3)*t.d||v>c.canvas.height+(ry*1.7+3)*t.d)return;
  }
  irregularCrumb(c,x,y,rx,ry,shade,key);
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
  rootLight(c,paths);
  for(const {pts,width,order} of paths){
    const taper=order===0?.16+.54*smooth((width-1.18)/3.46):.48;
    for(let i=1;i<pts.length;i++){
      const p=pts[i-1],q=pts[i];
      // Fine hairs just behind the growing tip, independent of fungal threads.
      if(order===0&&i>1&&i<pts.length-1&&i>=pts.length-4){
        const dx=(q.x-p.x)/4,dy=(q.y-p.y)/4;
        for(let j=0;j<4;j++){
          const x=p.x+(j+.5)*dx,y=p.y+(j+.5)*dy;
          const side=(j%2?1:-1)*(1.2+.65*sin(17*i+5*j));
          line(c,x,y,x+side*dy-.38*dx,y-side*dx-.38*dy,'#fff0cda0',.26);
        }
      }
    }
    rootStroke(c,pts,width,order,taper);
    finDuvet(c,pts,width,order,taper);
    v3RootCap(c,pts,width,order,taper);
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
        const threshold=r();
        if(threshold>=colonized*.81)continue;
        const a=atan2(q.y-p.y,q.x-p.x)+(r()>.5?1:-1)*PI*.47;
        const x=(p.x+q.x)/2,y=(p.y+q.y)/2,L=3+width*.52+r()*11;
        const endX=x+L*cos(a),endY=y+L*sin(a);
        if(endY<=130||endY>=514)continue;
        const midX=x+(endX-x)*.66,midY=y+(endY-y)*.66;
        if(rootThreads.length<14)rootThreads.push({from:{x:endX,y:endY},to:{x,y}});
        // Preserve the actual endpoints used by the phosphorus animation.
        // New attachments first form a fine strand, then side forks. Draw the
        // main filament up to the exact P route even at first appearance.
        const maturity=smooth((colonized*.81-threshold)/.16);
        const phase=sin(p.x*.39+q.y*2.7);
        c.globalAlpha=(.36+.64*maturity)*(.82+.18*phase);
        rootFilament(c,x,y,midX,midY,endX,endY,a,L,phase,maturity);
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
  if(typeof Path2D==="undefined")return;
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  const gold=r()>.37,base=green?'#63703a':gold?'#bc6323':'#9f4f25';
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
  const grad=c.createLinearGradient(-10,-16,6,16);
  grad.addColorStop(0,green?'#c3c95e':gold?'#ffe188':'#ffbd55');grad.addColorStop(.47,base);grad.addColorStop(1,'#3f1c12');
  c.save();c.translate(2,5);c.fillStyle='#160b07b0';c.fill(p);c.restore();
  c.fillStyle=grad;c.fill(p);c.strokeStyle='#4b2618';c.lineWidth=.85;c.stroke(p);
  c.save();c.clip(p);
  if(!green){
    c.fillStyle='rgba(62,34,21,'+(.73*smooth((decay-.06)/.86))+')';c.fillRect(-56,-34,113,70);
    const scar=rng(4951+floor(x*91));
    for(let i=0;i<22;i++){
      const u=scar(),r=(1+6*scar())*smooth((decay-.58*scar())/.43);
      if(r>.1)oval(c,u*108-54,shape(u)+scar()*30-15,r,r*.75,'#40291658',-.44);
    }
  }
  c.save();c.translate(.3,1.42);c.strokeStyle='#ffe795ba';c.lineWidth=2.2;c.stroke(p);c.restore();
  for(let i=0;i<116;i++){
    const u=r(),size=.26+r()**3*3.4;
    oval(c,108*u-54,shape(u)+r()*40-20,size,size*.74,i%4?'#5e2e1738':'#efc37955',r()*PI);
  }
  if(size>.67){
    const f=rng(21991+floor(x));
    for(let i=0;i<34;i++){
      const tx=(i+.5)/34,xx=tx*108-54,s=shape(tx),d=i%2?-1:1;
      const far=s+d*(10+f()*12);
      c.beginPath();c.moveTo(xx,s);
      c.bezierCurveTo(xx+6,s+d*4,xx+9+f()*5,far-d*3,xx+11+f()*6,far);
      c.strokeStyle=i%4?'#f8cb774d':'#5f240d55';c.lineWidth=.31+f()*.46;c.stroke();
    }
    for(let i=0;i<220;i++){
      const tx=f(),xx=tx*108-54,yy=shape(tx)+(f()-.5)*37;
      oval(c,xx,yy,.13+.84*f(),.16+.42*f(),i%3?'#5e271645':'#ffd7975f',f()*PI)
    }
  }
  for(let j=1;j<=9;j++){
    const t=j/11;
    for(const d of [-1,1]){
      const x=-54+108*t,y=shape(t),dy=23*d*sin(t*PI);
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+11,y+dy*.53,x+15,y+dy);
      c.strokeStyle='#79341287';c.lineWidth=1.38;c.stroke();c.strokeStyle='#ffd485d6';c.lineWidth=.62;c.stroke();
      for(let k=1;k<=3;k++)line(c,x+k*4,y+k*dy/5,x+k*4+7,y+(k+1)*dy/5,'#ffdea37a',.26);
    }
  }
  c.restore();
  c.beginPath();c.moveTo(-69,-9);c.quadraticCurveTo(-60,0,-54,0);for(let n=1;n<=40;n++)c.lineTo(-54+108*n/40,shape(n/40));c.strokeStyle='#6b341c';c.lineWidth=2;c.stroke();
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
  const rawFlux=s.bacterialRespiration?.[row]??0;
  const flux=Number.isFinite(rawFlux)&&rawFlux>0?min(2,rawFlux):0;
  const id="bacteria-"+row,focus=id===selected;
  const rand=rng(s.seed+7251+row*23);
  const x=385+row*83+rand()*55,y=inLayer(row,45+rand()*38);
  const action=flux?"La colonie décompose la matière organique.":"Activité au repos.";
  hits.push({x,y,id,kind:"bacteria",label:"Bactéries",action,detail:action});
  // Cull only artwork. The hit list is also used to locate offscreen actors.
  const transform=c.getTransform?.();
  if(transform&&transform.a>0&&!transform.b&&!transform.c){
   const margin=23*transform.a,cx=x*transform.a+transform.e,cy=y*transform.d+transform.f;
   if(cx < -margin || cy < -margin || cx>c.canvas.width+margin || cy>c.canvas.height+margin)continue;
  }
  c.save();c.translate(x,y);
  c.globalAlpha=focus?1:.95;
  clod(c,rng(s.seed+row),0,0,9,5,2);
  if(focus||zoom>=1.6){
   const detail=zoom>=6||focus;
   if(detail)microAggregate(c,s.seed+row);
   // Same population sample, positions, timing and split cue as before.
   for(let j=0;j<4+mass*2;j++){
    const a=rand()*tau,d=5+rand()*11,angle=a+rand()*2;
    const phase=time*flux*(.83+.18*cos(j*2.41))+j*2.399;
    const pulse=.5+.5*cos(phase);
    const r=d+(flux ? .65*pulse : 0),px=cos(a)*r,py=sin(a)*r*.71;
    const turn=flux>0?.116*sin(phase)+.053*sin(phase*1.83):0;
    c.save();c.translate(px,py);c.rotate(angle+turn);
    const division=flux&&j%4===0?pulse:0;
    const length=1.55+rand()*.78;
    if(detail&&flux>0&&j%3===1)v3BacterialFringe(c,length,phase);
    drawBacillus(c,length,angle+turn,division,flux>0,detail,j,pulse);
    c.restore();
    // Respiration is only a cue tied to measured layer flux. A single faint
    // glint per active subgroup drifts away, without suggesting a gas count.
    if(detail&&flux>0&&j%4===2){
      const f=phase/tau-floor(phase/tau),r=.085+.25*sin(PI*f);
      const tx=px-1.6+sin(phase)*.68,ty=py-1.4-5.7*f;
      c.save();c.globalAlpha=.78*sin(PI*f);
      oval(c,tx,ty,r,r,'#194640a8');c.strokeStyle='#c8eed9c0';c.lineWidth=.058;c.stroke();
      oval(c,tx-r*.31,ty-r*.48,r*.28,r*.18,'#eaffe5e0',-.59);c.restore();
    }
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
        // A separate visual seed keeps the recorded nutrient path unchanged.
        if(trace)ivoryHypha(c,x,y,nx,ny,depth,i,sin(.71*group+1.44*i+row));
        if(i%2&&depth>0)branch(nx,ny,a+(sub()>.5?1:-1)*(.5+sub()*.62),length*.45,depth-1);
        trace?.push({x:nx,y:ny});
        x=nx;y=ny;a+=(sub()-.5)*.62;
      }
      if(trace)paths.push(trace.reverse());
    }
    c.save();c.globalAlpha=.35+.65*density;
    branch(x,y,0,7+density*(12+sub()*32),row?2:3);
    v3FungalFan(c,s,x,y,row,group,density);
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
function drawGallery(c:Pen,g:KqBedGallerySegment,paint=true,network?:readonly KqBedGallerySegment[]):KqEcosystemHit{
  if(paint)galleryPaint(c,[g],network);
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

  annelidInk(c,points,size,palette,z,laneId,speed,zoom,length,!!travel);
  // The head stays at the same end even when the worm backs up.
  return {...points[floor(n/2)],body:points,mouth:points[0],moving:!resting&&(advancing?.active||motion>.16&&speed>.18),inGallery:!!travel,resting,advancing:!!advancing?.active};
}
// Paint-only detail. Contacts, path joints and probe positions remain those
// of the renderer. The same material rings travel through a contraction.
function faunaScale(c:Pen,x:number,y:number,reach:number){
  const m=c.getTransform?.();
  if(!m||!c.canvas||m.b||m.c)return 2;
  const k=abs(m.a),r=reach*k,px=m.a*x+m.e,py=m.d*y+m.f;
  return px < -r || py < -r || px>c.canvas.width+r || py>c.canvas.height+r ? 0:k;
}
function annelidInk(c:Pen,pts:Point[],size:number,pal:readonly string[],z:number,index:number,speed:number,zoom:number,bodyLength:number,inPassage:boolean){
  if(!pts.length||size<=0)return;
  const head=pts[0],px=faunaScale(c,head.x,head.y,110*size+25);
  if(!px)return;
  const d=[0];
  for(let i=1;i<pts.length;i++)d.push(d[i-1]+distance2(pts[i-1],pts[i]));
  const len=d[d.length-1];
  if(len<.15){oval(c,head.x,head.y,1.5*size,1.24*size,pal[4]);return;}
  const material=inPassage?max(bodyLength,len):len, portion=len/material;
  const detail=zoom>1.5&&px*size>1.45;
  let cursor=1;
  function sample(at:number){
    const t=max(0,min(len,at));
    while(cursor>1&&d[cursor-1]>t)cursor--;
    while(cursor<d.length-1&&d[cursor]<t)cursor++;
    const p=pts[cursor-1],q=pts[cursor],u=(t-d[cursor-1])/max(.000001,d[cursor]-d[cursor-1]);
    return {x:p.x+(q.x-p.x)*u,y:p.y+(q.y-p.y)*u};
  }
  const rings=detail?38:18,full=size>.91;
  const strength=unit(speed),clock=z*2.6+index;
  function node(t:number){
    const wave=13*t-clock;
    const at=min(len,material*(t-.014*strength*sin(PI*t)*sin(wave)));
    const p=sample(at),a=sample(at-2.85*size),b=sample(at+2.85*size);
    const angle=atan2(b.y-a.y,b.x-a.x),tx=cos(angle),ty=sin(angle);
    const band=full?smooth((t-.186)/.034)*smooth((.356-t)/.043):0;
    const base=1.65+.74*smooth(t/.156)+.29*sin(PI*t)-1.44*smooth((t-.785)/.215);
    const r=(base*(1+.096*strength*cos(wave))+.48*band)*size;
    return {x:p.x,y:p.y,nx:-ty,ny:tx,tx,ty,angle,r,band,lit:.52*ty-.85*tx};
  }
  const nodes=Array.from({length:Math.ceil(rings*portion)+1},(_,i)=>node(min(portion,i/rings)));
  const stop=nodes.length-1,tail=nodes[stop];
  type Node=typeof tail;
  c.save();c.lineJoin='round';c.lineCap='round';
  // The stroke tapers toward the tail. A ramp within the silhouette keeps
  // the upper-left key consistent when the worm backs around a corner.
  function ribbon(color:string,spread:number,shift:number,expand:number,begin=0,end=stop){
    if(end<=begin)return;
    c.beginPath();
    for(const side of [1,-1]){
      const first=side>0?begin:end,last=side>0?end:begin;
      for(let j=first;;j+=side){
        const p=nodes[j],offset=p.r*(side*spread+p.lit*shift)+side*expand*size;
        c.lineTo(p.x+p.nx*offset,p.y+p.ny*offset);
        if(j===last)break;
      }
    }
    c.closePath();c.fillStyle=color;c.fill();
  }
  c.save();c.translate(.64*size,1.06*size);ribbon('#11090acd',1,0,.98);c.restore();
  ribbon('#241315',1,0,.4);
  ribbon(pal[0],1,0,0);
  ribbon(pal[2],.87,.11,0);
  ribbon(pal[4],.63,.32,0);
  ribbon(pal[6]+'87',.31,.45,0);
  if(full){
    const b=floor(rings*.21),e=min(stop,Math.round(rings*.341));
    ribbon(pal[1],1,0,0,b,e);ribbon(pal[3],.71,.26,0,b,e);ribbon(pal[5]+'90',.29,.43,0,b,e);
  }
  function cap(p:Node,front:boolean){
    const rx=p.r*(front?.96:.71),ry=p.r;
    oval(c,p.x,p.y,rx+.34*size,ry+.34*size,'#271313',p.angle);
    oval(c,p.x,p.y,rx,ry,pal[2],p.angle);
    oval(c,p.x-.12*size,p.y-.27*size,rx*.83,ry*.76,pal[4],p.angle);
    if(front){
      oval(c,p.x-.31*p.tx*rx-.21*size,p.y-.31*p.ty*rx-.57*size,.52*rx,.21*ry,pal[6],p.angle);
      oval(c,p.x-.54*p.tx*rx-.23*size,p.y-.54*p.ty*rx-.55*size,.28*size,.15*size,'#fffae4df',p.angle);
    }
  }
  if(portion>.93)cap(tail,false);
  cap(nodes[0],true);
  if(detail){
    const p=nodes[0];
    c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.scale(size,size);
    const lip=.36+.14*strength*sin(clock*1.7);
    oval(c,-1.19,.08,.19,lip,'#55231d',.15);
    oval(c,-1.04,-.05,.08,.54,'#ec995c9c',.09);
    c.restore();
    // Fine bristles along the shaded edge flatten as a ring draws in.
    for(let i=3;i<stop-2;i++){
      const n=nodes[i];
      if(n.band>.18||i%3===0)continue;
      const sign=n.lit>0?-1:1,fall=sign*n.r*.89;
      const x=n.x+n.nx*fall,y=n.y+n.ny*fall;
      const rise=(.46+.10*strength*sin(13*i/rings-clock))*sign*size;
      line(c,x,y,x+n.nx*rise+n.tx*.38*size,y+n.ny*rise+n.ty*.38*size,'#f3c29887',.086*size);
    }
  }
  function seam(p:Node,delta:number,color:string,w:number){
    const x=p.x+p.tx*delta*size,y=p.y+p.ty*delta*size,r=p.r;
    c.beginPath();c.moveTo(x-p.nx*r*.98,y-p.ny*r*.98);
    c.quadraticCurveTo(x+p.tx*r*.45,y+p.ty*r*.45,x+p.nx*r*.98,y+p.ny*r*.98);
    c.strokeStyle=color;c.lineWidth=w*size;c.stroke();
  }
  for(let j=1;j<stop;j++){
    const p=nodes[j],border=full&&(j===floor(rings*.21)||j===Math.round(rings*.341));
    if(p.band>.63&&!border)continue;
    seam(p,.07,border?'#41201ecf':'#33101b8a',border?.32:.175);
    if(detail){
      seam(p,-.13,'#fff2c667',.127);
      const f=p.lit*.49*p.r;
      const glint=.5+.46*sin(j*.47+.61*cos(13*j/rings-clock));
      if(glint>.27){
        c.globalAlpha=.72*glint;
        oval(c,p.x+p.nx*f-.25*p.tx*size,p.y+p.ny*f-.25*p.ty*size,.32*size,.126*size,pal[5],p.angle);
        c.globalAlpha=1;
      }
    }
  }
  if(full&&detail){
    for(let j=8;j<min(stop,13);j++){
      const p=nodes[j];
      oval(c,p.x+p.nx*p.lit*p.r*.57,p.y+p.ny*p.lit*p.r*.57,.47*size,.119*size,'#ffefcc99',p.angle);
    }
  }
  c.restore();
}

function woodlouse(c:Pen,x:number,y:number,angle:number,step:number,size:number,sense:number){
  const px=faunaScale(c,x,y,14*size);
  if(!px||size<=0)return;
  const detail=px*size>2.6;
  c.save();c.translate(x,y);
  c.save();c.translate(.36*size,1.12*size);c.rotate(angle);
  oval(c,0,0,8.48*size,4.14*size,'#130d0bb5');c.restore();
  c.rotate(angle);c.scale(size,size);
  const light=cos(angle)-.55*sin(angle)>=0?1:-1;
  c.scale(1,light);
  c.lineCap='round';c.lineJoin='round';
  for(const d of [-1,1]){
    for(let i=0;i<7;i++){
      const a=step+i*1.63+d*1.53,base=-3.68+i*1.36;
      const reach=2.21+1.48*sin((i+1.4)*PI/9.3),knee=base+.58*sin(a);
      const toe=base+1.13*sin(a)-.56,tread=reach+1.17+.29*cos(a);
      c.beginPath();c.moveTo(base,d*1.9);c.lineTo(knee,d*(reach+.45));c.lineTo(toe,d*tread);c.lineTo(toe-.43,d*(tread+.2));
      c.strokeStyle='#291e1a';c.lineWidth=.65;c.stroke();
      c.strokeStyle='#d5a674';c.lineWidth=.32;c.stroke();
      if(detail)oval(c,knee,d*(reach+.45),.23,.19,'#ffdc9b');
    }
    // Sweep the litter in short arcs with a slower, independent recovery.
    const seek=.5+.5*cos(sense*2.7+d*.88),sweep=sin(sense*3.4+d*1.2+.67*sin(sense*1.5));
    const ax=9.22+.42*sweep,ay=d*(1.51+.65*seek+.37*sweep);
    const ex=ax+2.01+.41*cos(sense*1.73+d),ey=ay+d*(.86+.84*seek+.54*cos(sense*4.2+d));
    if(detail){
      const vx=ex+.28+.66*seek,vy=ey+d*(.38+.53*sweep);
      line(c,ex,ey,vx,vy,'#2d2119',.43);
      line(c,ex,ey,vx,vy,'#ffe7b0',.18);
      oval(c,vx,vy,.17,.19,'#fff2c4');
      oval(c,ex,ey,.27,.25,'#4e3426');
      oval(c,ex,ey-.045,.16,.12,'#e1ba7d');
    }
    c.beginPath();c.moveTo(6.7,d*.88);c.lineTo(ax,ay);c.quadraticCurveTo(ax+.53,(ay+ey)/2,ex,ey);
    c.strokeStyle='#2d2119';c.lineWidth=.64;c.stroke();c.strokeStyle='#e6bd88';c.lineWidth=.31;c.stroke();
    if(detail)oval(c,ax,ay,.28,.25,'#fee2a8');
    line(c,-6.5,d*.7,-8.22,d*1.21,'#aa8e6e',.31);
  }
  oval(c,0,0,7.88,3.98,'#191a20');
  const g=c.createLinearGradient(-.64,-3.96,.52,3.99);
  g.addColorStop(0,'#2d3740');g.addColorStop(.14,'#858d84');g.addColorStop(.29,'#c7c4a8');
  g.addColorStop(.47,'#898a7f');g.addColorStop(.73,'#4e5455');g.addColorStop(1,'#23232a');
  function plate(x:number,r:number,w:number,pleon:boolean){
    c.beginPath();c.moveTo(x-w,-r);c.bezierCurveTo(x+.35,-r*.63,x+.35,r*.63,x-w,r);
    c.quadraticCurveTo(x-w*.3,r+.22,x+w*.17,r*.91);
    c.bezierCurveTo(x+w*1.21,r*.56,x+w*1.21,-r*.56,x+w*.17,-r*.91);
    c.quadraticCurveTo(x-w*.3,-r-.22,x-w,-r);
    c.fillStyle=g;c.fill();c.strokeStyle='#1a2024';c.lineWidth=.22;c.stroke();
    c.beginPath();c.moveTo(x-w*.84,-r*.92);c.quadraticCurveTo(x+.15,-r*.63,x-.08,-r*.12);
    c.strokeStyle='#ffefc898';c.lineWidth=.125;c.stroke();
    if(!pleon&&detail){
      oval(c,x+.56,-r*.44,.2,.39,'#ffffe4aa',-.2);
      for(const d of [-1,1]){
        oval(c,x+.33,d*r*.68,.28,.31,'#454341');
        oval(c,x+.29,d*r*.68-.055,.17,.19,'#e1c892');
      }
    }
  }
  for(let j=0;j<4;j++)plate(-7.12+.7*j,1.17+j*.57,.84,true);
  for(let i=0;i<7;i++)plate(-4.37+i*1.48,2.77+1.12*sin(.22+i*PI/6.81),1.48,false);
  c.beginPath();c.ellipse(6.35,0,1.65,2.44,0,0,tau);c.fillStyle=g;c.fill();
  c.strokeStyle='#1e2224';c.lineWidth=.27;c.stroke();
  for(const d of [-1,1]){
    oval(c,7.1,d*1.32,.42,.49,'#130f12');
    oval(c,6.99,d*1.32-.16,.16,.13,'#fff7d4');
    if(detail){
      const bend=.26+.10*sin(4*sense+d);
      line(c,7.44,d*.85,8.35,d*bend,'#30211b',.51);
      line(c,7.44,d*.85,8.22,d*bend,'#d7b879',.22);
      line(c,8.22,d*bend,8.54,d*.07,'#8e613b',.21);
    }
  }
  line(c,7.16,-.45,7.54,.02,'#3f352b',.15);line(c,7.16,.45,7.54,.02,'#3f352b',.15);
  c.restore();
}
function collembole(c:Pen,x:number,y:number,angle:number,step:number,size:number,sense:number){
  const px=faunaScale(c,x,y,3.2*size);
  if(!px||size<=0)return;
  const detail=px*size>4;
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,cos(angle)<0?-size:size);
  oval(c,0,.35,1.53,.57,'#170e0ac2');
  if(!detail){
    oval(c,-.31,0,1.04,.47,'#dec096');
    oval(c,-.31,-.1,.94,.33,'#fff0c8');
    oval(c,.84,0,.48,.42,'#fff0c8');
    line(c,.95,-.22,1.83,-.65,'#efddb0',.14);
    c.restore();return;
  }
  c.lineCap='round';c.lineJoin='round';
  for(const d of [-1,1]){
    for(let j=0;j<3;j++){
      const a=step+j*2.15+1.3*d,u=.45-.36*j,knee=u+.16*sin(a);
      line(c,u,0,knee,d*.57,'#bc955f',.15);
      line(c,knee,d*.57,u-.16+.32*sin(a),d*(.81+.08*cos(a)),'#ffe9bd',.101);
    }
    const ay=d*(.38+.15*cos(sense*5.2+d));
    const ey=d*(.70+.29*sin(sense*7.4+d+.35*sin(sense*4.53)));
    line(c,1.97,ey,2.14+.09*cos(sense*3.3),ey+d*.12,'#fff9d6',.074);
    oval(c,1.97,ey,.063,.071,'#d6a86a');
    line(c,1,d*.2,1.55,ay,'#fff3c9',.128);
    line(c,1.55,ay,1.97,ey,'#ffebc1',.09);
  }
  for(let j=0;j<6;j++){
    const u=j*.282-1.05,h=.34+.14*sin(.42+j*.59),v=.023*sin(step*.6+j*.4);
    oval(c,u,v,.356,h+.04,'#8e674b');oval(c,u,v-.028,.31,h,'#e2bb8a');
    oval(c,u,v-.09,.29,h*.73,'#fff1c8');
    line(c,u-.04,v-h*.72,u-.14,v-h-.16,'#fff4d4aa',.047);
  }
  oval(c,.855,0,.52,.485,'#83634a');
  oval(c,.84,-.04,.46,.42,'#ffe3af');oval(c,.73,-.215,.26,.15,'#fffce2');
  for(const d of [-1,1])oval(c,1.024,d*.209,.102,.107,'#2b1d18');
  c.restore();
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
  shade.addColorStop(0,'#00000000');shade.addColorStop(.58,'#06050400');shade.addColorStop(1,'#1610174d');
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
      // Only a positive layer delta triggers this brief sheen.
      const yy=125+i*layerHeight;
      c.save();c.beginPath();c.rect(0,yy,1000,layerHeight);c.clip();
      const f=rng(4137+i*891),pulse=sin(PI*t)*min(1,.26+delta/22);
      const veil=c.createLinearGradient(0,yy,0,yy+layerHeight);
      veil.addColorStop(0,'#acf0fa00');veil.addColorStop(.28,'#96daeb33');
      veil.addColorStop(.70,'#96daeb33');veil.addColorStop(1,'#acf0fa00');
      c.globalAlpha=pulse*.52;c.fillStyle=veil;c.fillRect(0,yy,1000,layerHeight);
      for(let j=0;j<320;j++){
        const x=f()*1000,y=yy+4+f()*(layerHeight-8),sz=.3+f()**2*1.5;
        c.globalAlpha=pulse*(.35+.60*f())*sin((y-yy)/layerHeight*PI);
        oval(c,x,y,sz,sz*.54,'#beecf2',f()-.72);
      }
      c.restore();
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
    woodlouse(c,pose.x,pose.y,theta,walking?t*87:0,scale,resting||rate<=0?0:time+.9*n);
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
    collembole(c,pose.x,pose.y,facing>0?0:PI,!resting&&rate>0&&u<.4?t*32:0,scale,resting||rate<=0?0:time+n*1.62);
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
  let detailTile:HTMLCanvasElement|undefined,detailKey:number|undefined;
  let soil:HTMLCanvasElement|undefined,soilKey="";
  let rect={x:0,y:0,w:1000,h:520,k:1.25};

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
    if(detailTile)detailTile.width=detailTile.height=0;detailTile=undefined;detailKey=undefined;
    if(soil)soil.width=soil.height=0;soil=undefined;soilKey='';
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
  function draw(ctx:Pen,scene:KqEcosystemScene,seconds:number,zoom=1,selected?:string,nutrients?:{route:KqBedNutrientRoute;phase:KqBedNutrientPhase;progress:number},galleryLive=false,coarse=false):KqEcosystemHit[]{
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
    const next=scene===last?key:JSON.stringify({...scene, artHour:undefined,uptake:undefined, feeding:undefined, trained:undefined,foliageTone:undefined,suppressPlantFallback:undefined,rootPulse:undefined,wetPulse:undefined,wetBands:undefined,actorMotion:undefined,actorWater:undefined,actorScale:undefined,actorOrigins:undefined,depositMarkers:undefined,plant:undefined,visualTraining:undefined,visualLightTrial:undefined,visualFreeCut:undefined,
      shoot:Math.round((scene.shoot??0)*500),roots:Math.round((scene.roots??0)*500),
      branches:Math.round((scene.branches??0)*500)});
    last=scene;
    // The full view always uses the same base. Under magnification, only
    // the visible rectangle plus a gutter is rasterised at higher resolution.
    const m=ctx.getTransform?.()??{a:1,e:0,f:0},z=m.a;
    const left=max(0,-m.e/z),right=min(1000,(ctx.canvas.width-m.e)/z);
    const top=max(0,-m.f/z),bottom=min(520,(ctx.canvas.height-m.f)/z);
    const w=max(1,right-left),h=max(1,bottom-top);
    const factor=!coarse&&zoom>=1.55 && bottom>top && right>left? min(16,Math.ceil(z),1660/(w+34),1160/(h+32)):1.25;
    const cropped=factor>1.65;
    const changeRect=cropped?(rect.k===1.25||factor>rect.k*1.35||factor<rect.k*.72||left<rect.x-.1||top<rect.y-.1||right>rect.x+rect.w+.1||bottom>rect.y+rect.h+.1):rect.k!==1.25;
    if(changeRect){
      const x=max(0,floor(left)-16),y=max(0,floor(top)-15);
      rect=cropped?{x,y,w:min(1000-x,Math.ceil(right)-x+16),h:min(520-y,Math.ceil(bottom)-y+15),k:factor}:{x:0,y:0,w:1000,h:520,k:1.25};
    }
    if(changeRect||!background||!front||key!==next||cachedGrowing!==growingKey||spriteRevision!==sprites.revision()){
      cachedGrowing=growingKey;
      spriteRevision=sprites.revision();
      const size=rect.k;
      background??=document.createElement('canvas');front??=document.createElement('canvas');
      for(const canvas of [background,front]){canvas.width=Math.ceil(rect.w*size);canvas.height=Math.ceil(rect.h*size);}
      const c=background.getContext('2d'),f=front.getContext('2d');
      if(!c||!f){dispose();return [];}
      for(const con of [c,f]){con.scale(size,size);con.translate(-rect.x,-rect.y);con.lineCap='round';con.lineJoin='round';}
      const seed=scene.seed;
      const measured=scene.waterProfile?.length===3&&scene.waterProfile.every(x=>Number.isFinite(x)&&x>=0&&x<=100);
      const substrate=measured?"relief-"+seed:JSON.stringify([seed,scene.moisture,scene.zones?.map(p=>p.moisture)]);
      if(!soil||substrate!==soilKey){
        soil??=document.createElement('canvas');soil.width=1250;soil.height=650;
        const earth=soil.getContext('2d');if(!earth)return [];
        earth.scale(1.25,1.25);humus(earth,measured?{...scene,zones:undefined,moisture:.54}:scene,rng(seed+187),1.25);
        soilKey=substrate;
      }
      c.drawImage(soil,0,0,1000,520);if(typeof Path2D!=="undefined")aggregate(c,scene,rect);
      minerals(c,scene,rng(seed+235));
      fragmentsVegetaux(c,scene,rect);
      if(rect.k>1.65&&rect.y+rect.h>108){
        if(!detailTile||detailKey!==seed){detailTile=bakeSoilDetail(seed);detailKey=seed;}
        renderSoilDetail(c,detailTile,rect);
      }
      shadowAtSurface(c,scene);
      paintKqBedSoilTone(c,scene.waterProfile);
      if(typeof Path2D!=="undefined")v3Terre(c,scene,rect);
      stationaryHits.length=0;
      if(scene.gallerySegments){
        const closedFrame=scene.gallerySegments.filter(g=>!tips.has(g.id));
        galleryPaint(c,closedFrame);
        for(const g of closedFrame)stationaryHits.push(drawGallery(c,g,false));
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
    if(top<144)kqBedSky(ctx,scene.artHour,seconds,scene.seed);
    ctx.drawImage(background,rect.x,rect.y,background.width/rect.k,background.height/rect.k);
    const dynamicGalleries=Array.from(tips.values()).filter(g=>g.open>0).map(g=>drawGallery(ctx,g,true,scene.gallerySegments));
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
    if(scene.plant?.phase===0&&scene.roots&&!scene.suppressPlantFallback)kqBedSeed(ctx,scene.roots);
    wetFront(ctx,scene.wetPulse??0,scene.wetBands);
    kqBedInfiltration(ctx,scene.wetPulse??0,scene.wetBands,scene.seed);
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
    if(tips.size)galleryFronts(ctx,visible,tips,growth,seconds);
    const points=populate(ctx,visible,seconds,zoom,stationaryHits,routes,advancing);
    points.push(...dynamicGalleries);
    if(scene.mulch==='leaves'){
      const d=unit(scene.decay??0);
      if(d<.995){
        ctx.save();ctx.globalAlpha*=1-smooth((d-.85)/.145);
        leaf(ctx,leafX,116+4*d,-.14+.09*d,1.04-.55*d,rng(scene.seed+42),d);
        ctx.restore();
      }
    }
    ctx.drawImage(front,rect.x,rect.y,front.width/rect.k,front.height/rect.k);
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
    kqBedShade(ctx,scene.artHour,scene.shoot,scene.ollaX);
    bacterialColonies(ctx,scene,points,seconds,zoom,selected);
    if(!nutrients){drawFeeding(ctx,scene,points,seconds);paintMeals(ctx,scene,points,seconds,selected);if(scene.feeding)mealAccents(ctx,scene,points,seconds);}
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

// Étude du bac · aucune écriture de jeu. Tout est dessiné dans le repère du bac.
function atelierHorizon(c:Pen) {
  c.save();
  const g=c.createLinearGradient(0,-195,0,133);
  g.addColorStop(0,'#103b36a0');g.addColorStop(.58,'#3145363b');g.addColorStop(1,'#0e291ee6');
  c.fillStyle=g;c.fillRect(0,-550,1000,723);
  wash(c,369,-110,390,'#ffec9994','#ffd17900');
  wash(c,518,-42,213,'#fff2b560','#ffe79200');
  wash(c,958,-115,378,'#02393e8c','#0e354400');
  const r=rng(1416)
  // Large quiet shapes, out of focus behind the specimen.
  for(let i=0;i<42;i++){
    const x=r()*1060-30,y=r()*310-235,z=4+18*r();
    const tone=i%4?'#ffe9a61e':'#c3ecce19';
    wash(c,x,y,z,tone,'#ffed9a00');
  }
  for(const [x,w,k] of [[85,122,.14],[287,90,.16],[501,178,.09],[618,50,.06]]){

    c.save();c.transform(1,0,-.52,1,0,0);
    const stripe=c.createLinearGradient(x,0,x+w,0)
    stripe.addColorStop(0,'#ffecaf00');stripe.addColorStop(.33,'#fff0c7d6');stripe.addColorStop(.73,'#ffe9a8ad');stripe.addColorStop(1,'#ffecab00')
    c.globalAlpha=k*.83;c.fillStyle=stripe;c.fillRect(x,-400,w,499);
    c.restore()
  }
  c.restore();
}
// The heightfield stays on its original 1.25 grid across all views.
// Approximate a warm key and reflected fill with a small horizon test.
function litField(heights:Float32Array,w:number,q:number,H:number,dep:number,water:number,grain:number,out:Uint8ClampedArray,m:number){
  const u=heights[q-w]??H,l=heights[q-1]??H,right=heights[q+1]??H,dn=heights[q+w]??H;
  const dx=(right-l)*.31,dy=(dn-u)*.31;
  const diffuse=unit((.48+.55*dx+.7*dy)/Math.sqrt(1+dx*dx+dy*dy));
  const lip=Math.max((heights[q-3*w-2]??H)-H-2.85, ((heights[q-8*w-5]??H)-H-6)*.68,0);
  const relief=unit(.64+.039*H-.062*lip);
  const shallow=unit(1-dep/402);
  const warmth=1.03-.40*water;
  const bounce=14+12*shallow;
  const gleam=unit((water-.45)*2.1)*unit(8*(diffuse-.847))*unit(.2+H*.09);
  const diffuseTone=(46+45*diffuse+9*smooth((diffuse-.42)*6)+1.4*H)*(.56+.63*relief);
  const body=(diffuseTone*(.69+.38*shallow)+grain*.39)*warmth;
  const ledge=dep<4?14:0;
  out[m]=bounce+body+gleam*50+ledge;
  out[m+1]=8+.52*bounce+.534*body+gleam*49+ledge;
  out[m+2]=13+7*(1-shallow)+.284*body+gleam*38;
  out[m+3]=255;
}
function paintPebble(c:Pen,x:number,y:number,rx:number,ry:number,tilt:number,shade:number,wet:number,seed:number){
  const r=rng(seed);
  const pal=[
    ['#bf8651','#9a5831','#5a2c20','#361e17'],['#9b5b39','#744024','#45261a','#291a17'],
    ['#784932','#4d2d23','#36201b','#211818'],['#8d6850','#684330','#4a3025','#291b18']][shade];
  const n=12+floor(r()*7);const pts:Point[]=[];
  for(let j=0;j<n;j++){
    const theta=(j/n)*tau,sz=.62+r()*.59;
    pts.push({x:rx*sz*cos(theta),y:ry*sz*sin(theta)});
  }
  c.save();c.translate(x,y);c.rotate(tilt);
  const hull=new Path2D()
  for(let i=0;i<n;i++){
    const a=pts[i],b=pts[(i+1)%n];
    if(!i)hull.moveTo(a.x,a.y);
    hull.quadraticCurveTo(a.x*.63+b.x*.47,a.y*.63+b.y*.47,b.x,b.y);
  }
  hull.closePath();
  c.save();c.translate(rx*.1,ry*.24);c.scale(1.09,1.08);c.fillStyle='#160c0a99';c.fill(hull);c.restore();
  const tone=c.createLinearGradient(-rx*.28,-ry,rx*.26,ry);
  tone.addColorStop(0,pal[0]);tone.addColorStop(.35,pal[1]);tone.addColorStop(.74,pal[2]);tone.addColorStop(1,pal[3]);
  c.fillStyle=tone;c.fill(hull);
  c.strokeStyle='#25120e95';c.lineWidth=min(.8,.10*rx);c.stroke(hull);
  c.clip(hull);
  const top=floor(.61*n);
  c.beginPath();c.moveTo(pts[top-1].x,pts[top-1].y);for(let n1=top;n1<n;n1++)c.lineTo(pts[n1].x,pts[n1].y);
  c.lineTo(rx*.34,-.27*ry);c.lineTo(-.08*rx,-.34*ry);c.lineTo(-.35*rx,.07*ry);c.closePath();c.fillStyle='#ffbc710e';c.fill();
  for(let i=0;i<min(100,rx*ry*1.12);i++){
    const u=(r()*2-1)*rx,v=(r()*2-1)*ry,z=.12+r()**3*min(1.8,rx*.19);
    oval(c,u,v,z,z*(.45+r()*.38),i%4?'#260d0a4b':'#ffce853b',r()*PI);
  }
  c.beginPath();c.moveTo(pts[top].x,pts[top].y+.16);
  for(let i=top+1;i<n-1;i++)c.lineTo(pts[i].x,pts[i].y+.2);
  c.strokeStyle='#ffd3854d';c.lineWidth=min(1.1,ry*.23);c.stroke();
  if(wet>.5&&r()<unit((wet-.46)*2.5)){
    c.globalAlpha*=unit((wet-.5)*2.5);
    oval(c,-rx*.32,-ry*.57,rx*.19,min(.59,ry*.10),'#ffdfb6df',-.26)
    oval(c,-rx*.10,-ry*.61,rx*.04,min(.49,ry*.08),'#fff1c8');
  }
  c.restore();
}
function wetAt(s:KqEcosystemScene,y:number){
 const profile=s.waterProfile;
 if(!profile||profile.length!==3||!profile.every(v=>Number.isFinite(v)&&v>=0&&v<=100))return 0;
 const t=min(2,max(0,(y-125)/layerHeight-.5)),i=floor(t),f=smooth(t-i);
 return (profile[i]*(1-f)+profile[min(2,i+1)]*f)/100;
}
function aggregate(c:Pen,s:KqEcosystemScene,rect:{x:number;y:number;w:number;h:number}){
 const r=rng(s.seed+9032)
 c.save()
 for(let n=0;n<570;n++){
   const x=r()*1000,y=surface(x)+6+r()**1.16*392,z=1.55+r()**2.7*12.7;
   if(x<rect.x-46||x>rect.x+rect.w+46||y<rect.y-36||y>rect.y+rect.h+36)continue;
   const f=rng(s.seed+17*n);
   const count=3+floor(3*f()),shade=y>310?2:floor(f()*4),wet=wetAt(s,y);
   for(let j=0;j<count;j++){
    const a=f()*tau,rad=j===0?0:(.74+f()*.46)*z,dx=cos(a)*rad,dy=sin(a)*rad*.69,size=j===0?z:(.08+f()*.36)*z;
    const px=x+dx,py=y+dy,ry=size*(.35+f()*.44),rot=(f()-.5)*1.54;
    if(py-ry<surface(px)+1)continue;
    paintPebble(c,px,py,size,ry,rot,j===0?shade:floor(4*f()),wet,n*437+33*j)
   }
 }
 // Tiny broken flecks at fixed positions, lighter on steep wet edges.
 for(let i=0;i<4800;i++){
   const x=r()*1000,y=surface(x)+r()*398,l=.12+r()**4*1.14,k=r()-.5;
   if(x<rect.x-3||x>rect.x+rect.w+3||y<rect.y-3||y>rect.y+rect.h+3)continue;
   const wet=wetAt(s,y);
   oval(c,x,y,l,l*.59,i%7?(i%2?'#f1ac655a':'#28130b9c'):wet>.62?'#ffe3bd90':'#ecaa6c6d',k)
 }
 c.restore()
}
function shadowAtSurface(c:Pen,s:KqEcosystemScene){
 if(!s.mulch&&!s.topdress)return;
 const depth=s.mulch==='jute'?1:unit(max(s.mulch?1-(s.decay??0):0,s.topdress?1-s.topdress.decay:0))
 if(!depth)return;
 c.save();c.globalCompositeOperation="source-atop";
 c.beginPath();for(let x=0;x<=1000;x+=2)c.lineTo(x,surface(x)+3);
 for(let i=9;i>0;i--){c.strokeStyle='rgba(29,12,10,'+((.018+(9-i)*.012)*depth)+')';c.lineWidth=i*4;c.stroke()}
 c.restore()
}
function rootLight(c:Pen,axes:RootAxis[]){
 c.save();
 for(const a of axes){
  if(a.order>2)continue
  path(c,a.pts)
  for(const x of [1,2]){
   c.save();c.translate(x*.52,x*1.19);c.lineWidth=a.width*(a.order<2?1.18:1)+x*(a.order<2?1.01:.27);
   c.strokeStyle=x===1?'#210e0b88':'#2e130d44';c.stroke();c.restore()
  }
 }
 c.restore()
}
// Stable organic edges around the original segment. Centres, closure and
// selection keep the coordinates supplied by the game. Work in world units:
// uncovering a new part of a passage never changes the old wall texture.
type BankPoint=Point&{nx:number;ny:number;light:number;extra:number;cap:number};
type BurrowEdges={a:Point;o:Point;left:BankPoint[];right:BankPoint[];jointA:boolean;jointB:boolean;seed:number};
function galleryWall(g:KqBedGallerySegment,all:readonly KqBedGallerySegment[]):BurrowEdges|undefined{
  const a=kqGalleryPoint(g,0),o=kqGalleryPoint(g,g.open),d=distance2(a,o);
  if(g.open<=0||d<.001)return;
  const seed=3583+floor(a.x*47+a.y*379),random=rng(seed);
  const phase=random()*tau,dx=(o.x-a.x)/d,dy=(o.y-a.y)/d;
  // A shared lip removes the angular seam at an actual junction. Neither a
  // near crossing nor a previously filled section counts as a junction.
  const neighbour=(p:Point,atStart:boolean)=>{
    for(const other of all){
      if(other.id===g.id||other.open<=0)continue;
      const u=kqGalleryPoint(other,0),v=kqGalleryPoint(other,other.open);
      if(distance2(p,atStart?v:u)>.001)continue;
      const span=distance2(u,v);if(span<.001)continue;
      const mx=dx+(v.x-u.x)/span,my=dy+(v.y-u.y)/span,n=Math.hypot(mx,my);
      if(n>.7)return {x:mx/n,y:my/n};
    }
  };
  const head=neighbour(a,true),tail=neighbour(o,false);
  const left:BankPoint[]=[],right:BankPoint[]=[];
  for(let i=0;i<=Math.ceil(d/1.76);i++){
    const t=min(i*1.76,d),x=a.x+dx*t,y=a.y+dy*t;
    const h=head?1-smooth(t/10):0,j=tail?1-smooth((d-t)/10):0;
    const ax=(1-h-j)*dx+h*(head?.x??0)+j*(tail?.x??0);
    const ay=(1-h-j)*dy+h*(head?.y??0)+j*(tail?.y??0);
    const v=max(.5,Math.hypot(ax,ay));
    const wave=sin(.175*t+phase)*1.14+.42*sin(.343*t-3*phase);
    for(const sign of [-1,1]){
      const nx=-ay/v*sign,ny=ax/v*sign,light=nx*.59+ny*.807;
      const fluct=sin(t*.38+phase*sign)*.78+sin(t*.08+phase)*.72+(random()-.5)*1.48;
      const rim=unit(min(head?5:t,tail?5:d-t)/4.3);
      const cap=Math.sqrt(rim*(2-rim));
      const radius=cap*max(3.55,5.1+(.95-min(.95,h+j))*(fluct+sign*wave));
      (sign<0?left:right).push({x:x+nx*radius,y:y+ny*radius,nx,ny,light,cap,extra:.14+random()**1.4*1.53});
    }
  }
  return {a,o,left,right,jointA:!!head,jointB:!!tail,seed};
}
function galleryRibbon(c:Pen,edge:BurrowEdges,size:number,rough:number,tone:string,shade=0){
  c.beginPath();
  const flank=(pts:BankPoint[],rev:boolean)=>{
    let px=0,py=0;
    for(let i=0;i<pts.length;i++){
      const p=pts[rev?pts.length-1-i:i],r=p.cap*(size+rough*p.extra+shade*p.light);
      const x=p.x+p.nx*r,y=p.y+p.ny*r;
      if(!i){if(!rev)c.moveTo(x,y);else c.lineTo(x,y)}
      else c.quadraticCurveTo(px,py,(px+x)*.5,(py+y)*.5);
      px=x;py=y;
    }
    c.lineTo(px,py);
  };
  flank(edge.left,false);flank(edge.right,true);c.closePath();c.fillStyle=tone;c.fill();
  // Seal only real joints. The open tip cannot protrude past the reading.
  const rad=max(.4,4.94+size);
  if(edge.jointA){const k=min(rad,distance2(edge.a,edge.o));oval(c,edge.a.x,edge.a.y,k,k,tone);}
  if(edge.jointB)oval(c,edge.o.x,edge.o.y,rad,rad,tone);
}
function galleryGrain(c:Pen,x:number,y:number,r:number,k:number,lit:number,rand:Random){
  const u=cos(k)*r,v=sin(k)*r,t=.33+rand()*.45;
  c.beginPath();c.moveTo(x-u,y-v);c.lineTo(x-.23*u+v*t,y-.23*v-u*t);
  c.lineTo(x+.58*u+v*.45*t,y+.58*v-u*.45*t);
  c.quadraticCurveTo(x+1.4*u,y+1.4*v,x+.51*u-v*t,y+.51*v+u*t);
  c.lineTo(x-.52*u-v*.53*t,y-.52*v+u*.53*t);c.closePath();
  c.fillStyle=lit>.72?'#a7643b':lit>.29?'#774026':lit>.05?'#522b1d':'#341c16';c.fill();
  if(lit>.12&&r>.74){
    c.beginPath();c.moveTo(x-.64*u+v*t*.55,y-.64*v-u*t*.55);
    c.lineTo(x-.23*u+v*t,y-.23*v-u*t);c.lineTo(x+.37*u+v*.6*t,y+.37*v-u*.6*t);
    c.strokeStyle=lit>.64?'#edb974a0':'#b5754373';c.lineWidth=.21+rand()*.29;c.stroke();
  }
}
function galleryCrumbs(c:Pen,edge:BurrowEdges){
  for(const bank of [edge.left,edge.right]){
    const r=rng(edge.seed+(bank===edge.left?134:189));
    for(let i=0;i<bank.length;i++){
      const p=bank[i],t=atan2(-p.nx,p.ny),lit=unit(.33+.63*p.light);
      // Overlapping groups rather than a row of regularly spaced grains.
      if(r()>.46||p.cap<.4)continue;
      const spread=.8+r()*2.9;
      const n=2+floor(5*r());
      for(let j=0;j<n;j++){
        const along=(r()-.5)*spread*1.88,b=.68+r()*spread;
        const x=p.x+p.nx*b+p.ny*along,y=p.y+p.ny*b-p.nx*along;
        const radius=j===0?.73+spread*.55:.18+r()**1.7*1.27;
        galleryGrain(c,x,y,radius,t+.6-r()*1.2,lit*(.3+r()),r);
      }
    }
  }
}
// Restrict the fill to the measured closure. Anchor every crumb to the
// segment itself so the rest of the tunnel does not slide as it closes.
function galleryFill(c:Pen,g:KqBedGallerySegment){
  if(g.open>=g.progress)return;
  const u=kqGalleryPoint(g,0),v=kqGalleryPoint(g,1),len=distance2(u,v);
  const a=len*g.open,b=len*g.progress;
  if(b-a<.001)return;
  const angle=atan2(v.y-u.y,v.x-u.x),seed=78463+floor(g.x1*42910+g.y1*12130);
  const worn=smooth((g.progress-g.open)/max(.01,g.progress))*(g.inherited?1:.64);
  c.save();c.translate(u.x,u.y);c.rotate(angle);
  c.beginPath();c.rect(a,-6.8,b-a,13.6);c.clip();
  oval(c,(a+b)*.5,0,(b-a)*.5,4.7,'#2b170f68');
  const phase=rng(seed)()*tau;
  for(let i=max(0,floor(a)-3);i<b+3;i++){
    const r=rng(seed+Math.imul(i,95497)),k=i+r()*.9;
    const scale=.57+.43*smooth(min(b-k,k-a)/4);
    const pathY=sin(k*.32+phase)*1.12+.32*sin(k*.65);
    const y=pathY+(r()-.5)*4.1*scale;
    c.globalAlpha=1-worn*(.27+.16*r());
    if(i%3===0){
      const sign=r()>.5?1:-1,bank=pathY+sign*(3.52+r()*.85);
      oval(c,k,bank,1.5+r()*1.7,.45+r()*.68,'#260f0c77',.23*sin(k*.32+phase));
      line(c,k-.93,bank-.15,k+1.28,bank+.2,'#d7a67465',.21);
    }
    const size=scale*(.95+r()*2.38)*(1-.19*worn);
    oval(c,k+.39,y+.68,size*.92,size*.59,'#29130c94',.32*sin(k*.32+phase));
    galleryGrain(c,k,y,size,r()*1.6-.8,(.17+r()*.8)*(1-worn*.28),r);
    for(let j=0;j<4;j++)oval(c,k+r()*1.4,y+(r()-.5)*5,.14+r()*.51,.1+r()*.38,j?'#e4ad7160':'#40201289',r()*PI);
    if(i%7===1){
      const sk=r()-.5;
      line(c,k-1.6,y-2*sk,k+2.3,y+3*sk,'#341d12ac',.50);
      line(c,k-1.6,y-2*sk-.13,k+1.9,y+2.6*sk-.13,'#ba854eb0',.18);
    }
  }
  c.restore();
}
function galleryPaint(c:Pen,segments:readonly KqBedGallerySegment[],network:readonly KqBedGallerySegment[]=segments){
  c.save();
  const edges:BurrowEdges[]=[];
  for(const g of segments){
    galleryFill(c,g);
    const edge=galleryWall(g,network);if(edge)edges.push(edge);
  }
  // Draw all banks before the cavities so an adjoining edge can never
  // put a hard cap across its neighbour. Warm light reaches the lower lip.
  for(const edge of edges){
    galleryRibbon(c,edge,2.9,1.3,'#210f0e27');
    galleryRibbon(c,edge,1.45,.75,'#1b0e104d');
    galleryRibbon(c,edge,.40,.48,'#361c17bc');
    galleryRibbon(c,edge,-.12,.62,'#ae6944ab',.96);
    galleryCrumbs(c,edge);
  }
  for(const edge of edges)galleryRibbon(c,edge,-.56,.33,'#321b18',-.41);
  for(const edge of edges)galleryRibbon(c,edge,-1.05,.26,'#211315',-.76);
  for(const edge of edges)galleryRibbon(c,edge,-1.56,.15,'#130d10',-.52);
  // A low-contrast reflected edge only occupies the lit side of the cavity.
  for(const edge of edges){
    for(const bank of [edge.left,edge.right]){
      const r=rng(edge.seed+(bank===edge.left?311:427));
      for(let i=2;i<bank.length-2;i++){
        const p=bank[i];
        if(p.light<.15||r()>.39)continue;
        const x=p.x-p.nx*.42,y=p.y-p.ny*.42;
        for(let j=0;j<4;j++){
          const a=(r()-.5)*2.5,b=r()*2.1;
          oval(c,x+a*p.ny-b*p.nx,y-a*p.nx-b*p.ny,.12+r()*.43,.08+r()*.23,j?'#bc794465':'#efb36c7d',atan2(-p.nx,p.ny));
        }
      }
    }
  }
  c.restore();
}
function rootStroke(c:Pen,pts:Point[],width:number,order:number,taper:number){
  const n=pts.length;
  if(n<2)return;
  // Continuous tapered ribbon. Fixed centres are also the anchors of the
  // original uptake routes. A narrow edge follows the illuminated side.
  const nodes=pts.map((p,i)=>{
     const q=pts[max(0,i-1)],r=pts[min(n-1,i+1)],a=atan2(r.y-q.y,r.x-q.x)
     const t=i/(n-1),w=width*(1-taper*t)*(1-.42*smooth((t-.8)/.2));
     const f=(order===0?1.03:order===1?1.12:1.0)*(.97+.05*sin(p.y*1.25+p.x*.47)+.06*cos(i*.66));
     const nx=-sin(a),ny=cos(a);
     return {x:p.x,y:p.y,nx,ny,w:w*f*.5,facing:-.68*nx-.74*ny};
  });
  const point=(i:number,side:number,offset:number,span:number,extra:number)=>{
    const p=nodes[i],delta=(side*span+offset*p.facing)*p.w+extra*side
    return {x:p.x+delta*p.nx,y:p.y+delta*p.ny}
  }
  function draw(color:string,offset:number,span:number,extra=0){
    c.fillStyle=color;c.beginPath();
    for(const d of [1,-1]){
      const head=d>0?0:n-1,last=d>0?n-1:0,s=point(head,d,offset,span,extra);
      c.lineTo(s.x,s.y)
      for(let j=head+d;j!==last;j+=d){
        const p=point(j,d,offset,span,extra),q=point(j+d,d,offset,span,extra);
        c.quadraticCurveTo(p.x,p.y,(p.x+q.x)/2,(p.y+q.y)/2);
      }
      const e=point(last,d,offset,span,extra);c.lineTo(e.x,e.y)
    }
    c.closePath();c.fill();
  }
  if(order<=1)draw('#713919ee',0,1,.29)
  draw(order===0?'#d59052':order===1?'#e4ad6e':order===2?'#f4d5a5d9':'#efcd9cc6',0,1)
  if(order<=1){
    draw('#f8dfb2',.26,.75);
    draw('#fff6d8c8',.52,.21);
  }
}

// A small matte, crumbly facing for the existing organic fragment.
function microAggregate(c:Pen,seed:number){
 const r=rng(seed+3307);
 c.save();
 for(let j=0;j<21;j++){
   const angle=j*2.39,dist=Math.sqrt(1-j/21);
   const x=cos(angle)*7.4*dist,y=sin(angle)*3.94*dist;
   const a=1.13+r()*1.94,b=a*(.49+r()*.29);
   const w=.41*(r()-.5);
   const g=c.createLinearGradient(-a*.39,-b,a*.15,b);
   g.addColorStop(0,j%4?'#815137':'#a16a3b');
   g.addColorStop(.42,j%4?'#4b3023':'#69402b');g.addColorStop(1,'#25160e');
   c.save();c.translate(x,y);c.rotate(w);c.beginPath();
   for(let i=0;i<11;i++){
    const t=tau*i/11,f=.69+r()*.47;
    c.lineTo(a*cos(t)*f,b*sin(t)*f);
   }
   c.closePath();c.fillStyle=g;c.fill();
   c.lineWidth=.11;c.strokeStyle='#27180eb3';c.stroke();c.clip();
   for(let i=0;i<11;i++){
    const u=(r()-.5)*a*1.6,v=(r()-.5)*b*1.72,k=.045+r()*.22;
    oval(c,u,v,k,k*.62,i%4?'#10090654':'#f2b56685',-r()*.8);
   }
   c.restore();
 }
 c.restore();
}
// Draw a single dividing silhouette whose neck narrows before the pair
// separates. The phenotype is illustrative, driven only by existing flux.
function drawBacillus(c:Pen,len:number,angle:number,division:number,active:boolean,detail:boolean,id:number,pulse:number){
 const center=len*(.45+.56*division);
 const half=len*.68,span=center+half;
 const w=.85+.055*sin(2.4*id)+.03*(active?pulse:0);
 const split=smooth((division-.05)/.36);
 const size=min(w*.79,half*.74);
 // A fixed source in scene space on the upper left.
 const ux=-.49*cos(angle)-.87*sin(angle),uy=.49*sin(angle)-.87*cos(angle);
 const edge=active?"#0c5046":"#33473e",tint=active?"#52bda2":"#85998c";
 if(detail){
  oval(c,-ux*.55,-uy*.55,span+.18,w+.32,'#140c0a76');
 }
 const nx=ux/span,ny=uy/w,reach=1/(nx*nx+ny*ny);
 const fill=detail?c.createLinearGradient(nx*reach,ny*reach,-nx*reach,-ny*reach):null;
 if(fill){fill.addColorStop(0,active?'#a6efcd':'#b7c8b3');fill.addColorStop(.4,tint);
   fill.addColorStop(.81,active?'#30947e':'#6a8276');fill.addColorStop(1,active?'#166656':edge);}
 c.beginPath();
 if(center<half){
   const neck=w*(1-.98*split);
   c.moveTo(-span,0);
   for(const side of [-1,1]){
    c.bezierCurveTo(span*side,w*.72*side,(span-size)*side,w*side,center*side,w*side);
    c.bezierCurveTo(center*.43*side,w*side,center*.3*side,neck*side,0,neck*side);
    c.bezierCurveTo(-center*.3*side,neck*side,-center*.43*side,w*side,-center*side,w*side);
    c.bezierCurveTo(-(span-size)*side,w*side,-span*side,w*.72*side,-span*side,0);
   }
   c.closePath();
 }else for(const side of [-1,1]){
   const h=side*center;
   c.moveTo(h+half,0);c.ellipse(h,0,half,w,0,0,tau);c.closePath();
 }
 c.fillStyle=fill??tint;c.fill();
 c.strokeStyle=active?'#0c342e':'#222f28';c.lineWidth=detail?.145:.23;c.stroke();
 if(!detail) {
  oval(c,-center+ux*.38,uy*.49,.54,.24,active?'#cbffdf':'#cad4bc');
  oval(c,center+ux*.38,uy*.49,.54,.24,active?'#cbffdf':'#cad4bc');
  return;
 }
 for(const side of [-1,1]){
  const h=side*center,u=h+.07*side;
  oval(c,u,0,half*.56,.49,active?'#0e625378':'#334f4366',.18*side);
  c.beginPath();c.moveTo(u-.47,.04);
  c.bezierCurveTo(u-.1,-.48,u+.01,.44,u+.46,-.13);
  c.strokeStyle=active?'#a8efd19e':'#c3d2c088';c.lineWidth=.11;c.stroke();
  oval(c,u-.32,-.13,.14,.12,edge);
  oval(c,u+.32,.1,.11,.09,edge);
  oval(c,h+ux*half*.54,uy*w*.65,.22,.115,active?'#ecffdaed':'#e0e8d0d6',atan2(uy,ux)+PI*.5);
  oval(c,h+ux*half*.49-uy*.33,uy*w*.52+ux*.33,.068,.071,'#ffffe8ca');
 }
 if(division>.14&&center<half) {
    line(c,0,-w*(1-split),0,w*(1-split),'#116d6388',.13);
 }
}
// Fine, woody-ivory hyphae. The 5 segments and the forks stay on the
// existing polyline. Accents remain in the soil even by the surface.
function ivoryHypha(c:Pen,x:number,y:number,nx:number,ny:number,depth:number,i:number,seed:number){
 const dx=nx-x,dy=ny-y;
 const width=(.23+.197*depth)*(1-.073*i);
 const bend=seed*.113;
 const mx=x+dx*.5-dy*bend,my=y+dy*.5+dx*bend;
 if(depth>0){
   c.beginPath();c.moveTo(x+.24,y+.38);c.quadraticCurveTo(mx+.24,my+.38,nx+.24,ny+.38);
   c.strokeStyle='#27171376';c.lineWidth=width+.34;c.stroke();
 }
 c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(mx,my,nx,ny);
 c.strokeStyle=depth>0?'#ffe9c2ed':'#f3d9b2b4';c.lineWidth=width;c.stroke();
 if(depth>=2){
   c.beginPath();c.moveTo(x-.08,y-.16);c.quadraticCurveTo(mx-.08,my-.16,nx-.08,ny-.16);
   c.strokeStyle='#fff9e9cf';c.lineWidth=width*.4;c.stroke();
   if(i===1||i===3)oval(c,nx,ny,width*.71,width*.6,'#ffedc6df',atan2(dy,dx));
   if(seed>.15&&i!==1){
    const ex=nx+.35*dx-.67*dy,ey=ny+.35*dy+.67*dx;
    if(ey>surface(ex)&&ey<516){
     c.beginPath();c.moveTo(nx,ny);
     c.bezierCurveTo(nx+.18*dx,ny+.18*dy,nx+.45*dx-.55*dy,ny+.45*dy+.55*dx,ex,ey);
     c.strokeStyle='#ffedcc97';c.lineWidth=.25;c.stroke();
    }
   }
 }
}
// The sea-green threads are attached only where root association exists.
function rootFilament(c:Pen,x:number,y:number,mx:number,my:number,ex:number,ey:number,a:number,len:number,phase:number,maturity:number){
 const dx=cos(a),dy=sin(a),side=phase<0?-1:1;
 const b=len*(.067+.079*abs(phase))*side;
 const firstX=x+(mx-x)*.47-dy*b,firstY=y+(my-y)*.47+dx*b;
 const lastX=mx+(ex-mx)*.47+.61*dy*b,lastY=my+(ey-my)*.47-.61*dx*b;
 c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(firstX,firstY,mx,my);
 c.quadraticCurveTo(lastX,lastY,ex,ey);
 c.strokeStyle='#122e259a';c.lineWidth=.95;c.stroke();
 c.strokeStyle='#8fdcbded';c.lineWidth=.52;c.stroke();
 const ux=cos(a+.83*side),uy=sin(a+.83*side),h=len*(.31+.14*abs(phase))*(.21+.79*maturity);
 if(len>5.5&&maturity>.08){
   // A narrow forked sheath where the hypha leaves the root.
   const wa=atan2(firstY-y,firstX-x);
   oval(c,mx,my,.38,.27,'#c1f3ceca',a);
   c.beginPath();c.moveTo(x,y);
   c.quadraticCurveTo(firstX,firstY,mx,my);
   c.strokeStyle='#c2f5c995';c.lineWidth=.21;c.stroke();
   if(len>9&&phase>.2){
     const u=.51,ox=(1-u)**2*x+2*u*(1-u)*firstX+u*u*mx,oy=(1-u)**2*y+2*u*(1-u)*firstY+u*u*my;
     const q=wa-.82*side,k=len*.24*maturity;
     const tx=ox+k*cos(q),ty=oy+k*sin(q);
     if(ty>131&&ty<515){
       c.beginPath();c.moveTo(ox,oy);c.quadraticCurveTo(ox+dx*k*.61,oy+dy*k*.61,tx,ty);
       c.strokeStyle='#aae9c5cc';c.lineWidth=.28;c.stroke();
       line(c,tx,ty,tx+cos(q-.66)*k*.36,ty+sin(q-.66)*k*.36,'#b3edd0ac',.18);
     }
   }
 }
 const tx=mx+ux*h,ty=my+uy*h;
 if(ty<=130||ty>=514)return;
 c.beginPath();c.moveTo(mx,my);
 c.bezierCurveTo(mx+dx*h*.28,my+dy*h*.28,tx-ux*h*.35+dy*h*.19,ty-uy*h*.35-dx*h*.19,tx,ty);
 c.strokeStyle='#b1e6c6d1';c.lineWidth=.35;c.stroke();
 if(abs(phase)>.67&&len>6&&maturity>.42){
   const px=(mx+ex+2*lastX)*.25,py=(my+ey+2*lastY)*.25;
   const d=smooth((maturity-.42)/.58)*len*.27;
   const tipX=px+cos(a-side*.72)*d,tipY=py+sin(a-side*.72)*d;
   if(tipY>130&&tipY<514){
    c.beginPath();c.moveTo(px,py);c.quadraticCurveTo(px+dx*d*.46,py+dy*d*.46,tipX,tipY);
    c.strokeStyle='#bfe8cdda';c.lineWidth=.26;c.stroke();
   }
 }
}

// Grumeaux accolés, pores et particules. Les deux échelles emploient le même
// repère que les racines. Aucune valeur biologique ne dépend du relief.
function reliefEnGrappes(z:Float32Array,w:number,h:number,seed:number,detail:boolean) {
 const rnd=rng(seed+77063);
 // Un lobe n'est pas une bille indépendante. Les lobes latéraux se fondent
 // dans le noyau, et la matière se creuse entre deux agrégats.
 const stamp=(x:number,y:number,rx:number,ry:number,tilt:number,power:number)=>{
  const xa=floor(x-rx),xb=Math.ceil(x+rx),ya=floor(y-ry-abs(tilt)*rx),yb=Math.ceil(y+ry+abs(tilt)*rx);
  for(let i=ya;i<=yb;i++){
   const row=((i+h)%h)*w;
   for(let j=xa;j<=xb;j++){
    const dx=(j-x)/rx,dy=(i-y-(j-x)*tilt)/ry,q=1-dx*dx-dy*dy;
    if(q>0){
     const idx=row+(j+w)%w,prev=z[idx];
     z[idx]=prev+power*q*(1.46-.46*q);
    }
   }
  }
 };
 const count=detail?1780:3300;
 for(let i=0;i<count;i++){
   const x=rnd()*w,y=rnd()*h,a=(rnd()-.5)*1.0,sz=detail?1.3+rnd()**3*9:1.75+rnd()**2.5*12;
   const dark=rnd()<.18,amplitude=(dark?-1:1)*(.5+sz*.34);
   stamp(x,y,sz,sz*(.42+.45*rnd()),a,amplitude);
   const branches=dark?2:6;
   for(let j=0;j<branches;j++){
    const ang=rnd()*tau,radius=sz*(.25+.84*rnd()),dx=radius*cos(ang),dy=radius*sin(ang)*.68;
    const size=max(.8,sz*(.13+rnd()*.41));
    stamp(x+dx,y+dy+dx*a,size,size*(.47+.5*rnd()),a,amplitude*(.21+.53*rnd()));
   }
 }
}
// A periodic, fine bump map. Render the surface to a transparent texture,
// keeping the underlying moisture grade visible. Only build at close range.
function bakeSoilDetail(seed:number) {
 const N=512,M=N-1,f=new Float32Array(N*N),r=rng(seed+3312);
 const tile=document.createElement('canvas');tile.width=tile.height=N;
 const ctx=tile.getContext('2d');if(!ctx)return tile;
 const im=ctx.createImageData(N,N),d=im.data;
 reliefEnGrappes(f,N,N,seed,true);
 for(let i=0;i<f.length;i++)f[i]+=(r()-.5)*.49;
 for(let y=0;y<N;y++){
  for(let x=0;x<N;x++){
    const i=y*N+x,o=4*i,h=f[i];
    const dx=f[y*N+((x+1)&M)]-f[y*N+((x-1)&M)];
    const dy=f[((y+1)&M)*N+x]-f[((y-1)&M)*N+x];
    const occlusion=max(0,f[((y-4)&M)*N+((x-3)&M)]-h-1.6);
    const v=(.58*dx+.81*dy)/Math.sqrt(1+.48*(dx*dx+dy*dy))+.10*h-.2*occlusion-.07;
    if(v>0){d[o]=241;d[o+1]=170;d[o+2]=102;d[o+3]=min(67,37*v)}
    else {d[o]=21;d[o+1]=9;d[o+2]=10;d[o+3]=min(113,-84*v)}
  }
 }
 ctx.putImageData(im,0,0);return tile;
}
function renderSoilDetail(c:Pen,tile:HTMLCanvasElement,box:{x:number;y:number;w:number;h:number;k:number}){
 const step=92;
 c.save();c.globalCompositeOperation="source-atop";
 c.globalAlpha=.80*smooth((box.k-1.6)/3.2);
 for(let x=step*floor(box.x/step);x<box.x+box.w;x+=step)
  for(let y=step*floor(box.y/step);y<box.y+box.h;y+=step)c.drawImage(tile,x,y,step+.06,step+.06);
 c.restore();
}
// Les brins restent accrochés à la terre, et gardent la même silhouette
// à tous les grossissements. Les couleurs évitent celles des flux du jeu.
function fragmentsVegetaux(c:Pen,s:KqEcosystemScene,box:{x:number;y:number;w:number;h:number;k:number}){
 const r=rng(s.seed+39266);
 c.save();
 for(let i=0;i<1010;i++){
   const x=r()*1000,y=surface(x)+6+r()**1.7*377;
   if(x<box.x-29||x>box.x+box.w+29||y<box.y-30||y>box.y+box.h+30)continue;
   const sub=rng(s.seed+1935*i),length=2.2+sub()**2.35*22;
   const tilt=(sub()-.5)*2.34,bend=(sub()-.5)*length*.6;
   const width=.38+sub()**3*1.27,z=unit((y-124)/370);
   if(y<surface(x)+abs(sin(tilt))*length*.63+3)continue;
   c.save();c.translate(x,y);c.rotate(tilt);c.globalAlpha=.76-.21*z;
   const tip=length*.5;
   c.beginPath();c.moveTo(-tip,0);c.bezierCurveTo(-.31*length,bend*.64,.22*length,-bend*.25,tip,0);
   c.strokeStyle='#190e0cba';c.lineWidth=width+.49;c.stroke();
   c.translate(0,-width*.26);c.lineWidth=width;c.strokeStyle=i%5===0?'#ab7648':i%3===0?'#593722':'#865534';c.stroke();
   if(width>.6){
     c.beginPath();c.moveTo(-tip,-width*.3);c.bezierCurveTo(-.31*length,bend*.64-width*.4,.22*length,-bend*.25-.16,tip,0);
     c.strokeStyle='#e2b378a6';c.lineWidth=.2;c.stroke();
     for(let j=0;j<3;j++)line(c,tip-.3,0,tip+sub()*width*1.4,(sub()-.5)*width*1.18,'#c4854a9f',.2)
   }
   c.restore()
 }
 c.restore()
}
function irregularCrumb(c:Pen,x:number,y:number,rx:number,ry:number,shade:number,seed:number){
 const r=rng(seed);
 const glow=shade===0?'#dda466':shade===1?'#af7044':'#77503a';
 const mid=shade===0?'#855031':shade===1?'#5c3220':'#44271b';
 const ink=shade===0?'#442315':shade===1?'#311a14':'#241615';
 c.save();c.translate(x,y);
 const verts=16+floor(rx*.68),lobes=3+floor(r()*4);
 const p:Point[]=[];
 for(let i=0;i<verts;i++){
  const a=i/verts*tau,rad=.73+.13*sin(lobes*a)+.08*cos(8*a)+.23*r();
  p.push({x:rx*cos(a)*rad,y:ry*sin(a)*rad})
 }
 oval(c,rx*.04,ry*.41,rx*.94,ry*.68,'#160b0a70');
 path(c,p);c.closePath();
 const grad=c.createLinearGradient(-rx*.28,-ry,rx*.25,ry*.82);
 grad.addColorStop(0,glow);grad.addColorStop(.4,mid);grad.addColorStop(1,ink);
 c.fillStyle=grad;c.fill();c.strokeStyle='#24100c9c';c.lineWidth=min(.8,.19*ry);c.stroke();
 c.clip();
 for(let j=0;j<min(180,7+rx*ry*1.05);j++){
   const px=(r()-.5)*2*rx,py=(r()-.5)*2*ry,axis=r()*3;
   const z=.14+r()**3*min(ry*.45,3.8);
   const h=z*(.34+.5*r());
   oval(c,px,py+h*.25,z,h,'#160d0a65',axis);
   oval(c,px-z*.08,py-h*.31,z*.89,h*.9,j%4?'#d6986033':'#d1975a6c',axis);
   if(z>1)oval(c,px-z*.29,py-h*.64,.38*z,.24*h,j%3?'#ffc28055':'#f3ac6f8c',axis);
 }
 c.restore()
}
// Fine velvety hairs behind the tip. They are never feeding or hit routes.
function finDuvet(c:Pen,pts:Point[],width:number,order:number,taper:number){
 if(pts.length<4||order>2)return;
 const m=c.getTransform?.();if(!m||m.a<2.1)return;
 const detail=smooth((m.a-2)/4.3);
 const f=rng(Math.round(pts[0].x*397+pts[0].y*31)+order*51);
 c.save();c.globalAlpha=.82*detail;
 for(let i=1;i<pts.length;i++){
   const p=pts[i-1],q=pts[i],t=i/pts.length,dx=q.x-p.x,dy=q.y-p.y;
   const l=Math.hypot(dx,dy);if(l<.3)continue;
   const N=order===0?2:order===1?6:3;
   const rr=width*.47*(1-t*taper);
   for(let j=0;j<N;j++){
     const a=f(),side=f()>.5?1:-1,u=side*dy/l,v=-side*dx/l;
     const x=p.x+a*dx+rr*u*.64,y=p.y+a*dy+rr*v*.64;
     const reach=(.55+f()*1.97)*(.29+.94*smooth((t-.18)*2.2))*(1-smooth((t-.85)*7));
     const lean=(f()-.72)*reach;
     c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+u*reach*.52+lean*.19,y+v*reach*.52,x+u*reach+dx/l*lean,y+v*reach+dy/l*lean);
     c.lineWidth=.075+.07*f();c.strokeStyle=j%3?'#ffdeac94':'#fff0c8b8';c.stroke()
   }
   if(order<2){
    for(let n=0;n<3;n++){
     const u=(f()-.5)*rr*.68,tx=p.x+u*dy/l,ty=p.y-u*dx/l;
     line(c,tx,ty,tx+dx*.79,ty+dy*.79,n===0?'#fff9e269':'#95623753',min(.13,width*.12))
    }
   }
 }
 c.restore();
}

// Illustration of displaced crumbs, only along a newly confirmed extension.
// Each seed rests in world space, rolls out of the way, then settles into
// the bank. Never replay a closure, an inherited passage or a resting animal.
function galleryFronts(c:Pen,s:KqEcosystemScene,tips:ReadonlyMap<string,KqBedGallerySegment>,growth:ReadonlyMap<string,KqGalleryGrowth>,time:number){
  for(const [id,g] of growth){
    const tip=tips.get(g.segment.id),water=s.actorWater?.[id];
    if(!tip||tip.inherited||!s.actorIds?.worms?.includes(id)||s.actorRefuge?.[id]||
       (s.actorMotion?.[id]??1)<=0||water!==undefined&&(water<42||water>88))continue;
    const a=kqGalleryPoint(tip,g.before),b=kqGalleryPoint(tip,g.opening),h=kqGalleryPoint(tip,tip.open);
    const total=distance2(a,b),advanced=distance2(a,h),px=faunaScale(c,h.x,h.y,14);
    if(!px||total<.3||advanced<.001)continue;
    const f=unit(advanced/total),pressure=smooth(f*9)*smooth((1-f)*8);
    const angle=atan2(b.y-a.y,b.x-a.x),seed=9131+floor(13*a.x+951*a.y);
    const size=min(1.2,max(.35,s.actorScale?.[id]??1));
    c.save();c.translate(h.x,h.y);c.rotate(angle);
    c.globalAlpha=pressure;
    oval(c,.54,.07,2.6*size,2.66*size,'#1b100bc9');
    for(const side of [-1,1]){
      const push=.4+.2*sin(time*8.6+side);
      c.beginPath();c.moveTo(-2.2,3.54*side);
      c.quadraticCurveTo(1.4,side*(3.1+push),size*(2.63+push),.33*side);
      c.strokeStyle='#210f0ebc';c.lineWidth=.86;c.stroke();
      c.strokeStyle=side>0?'#c880458e':'#95592e98';c.lineWidth=.3;c.stroke();
    }
    // A compressed lip with fragments big enough to read on a phone.
    const pitch=px>3?.82:1.55;
    for(let i=floor((advanced-8)/pitch);i*pitch<advanced+3.8;i++){
      const r=rng(seed+Math.imul(i,19573));
      const target=i*pitch+.43*r(),local=advanced-target;
      const stage=unit((local+3.4)/10.8),lift=sin(PI*stage);
      if(!lift)continue;
      const sign=i%2===0?1:-1;
      const roll=smooth(stage*1.9),y=sign*(.58+r()*1.75+roll*(2.46+r()*1.97)+lift*.78);
      const x=-local+lift*(.29+1.33*r());
      const radius=.54+r()**1.65*1.78,rot=sign*(.41+r()+roll*1.7);
      const light=unit(.53+.33*sin(angle)+.23*sign*cos(angle)+.21*(r()-.5));
      c.globalAlpha=pressure*smooth(lift*1.32);
      oval(c,x+.26,y+.39,radius*.98,radius*.76,'#1d0c0abd',rot);
      galleryGrain(c,x,y,radius,rot,light,r);
      if(px>3){
        for(let j=0;j<3;j++){
          const ox=x+.65+lift*(r()-.5)*4,oy=y+sign*(r()-.1)*2.55;
          oval(c,ox,oy,.12+r()*.3,.13+r()*.2,j===2?'#653722':j?'#b97b4a':'#edb573db',rot);
        }
      }
    }
    c.restore();
  }
}
// Draw the contact only for the subject chosen by the game's meal painter.
// The food ledger records a shared return, never a count of individual casts.
function mealAccents(c:Pen,s:KqEcosystemScene,hits:KqEcosystemHit[],time:number){
  const meal=s.feeding;
  if(!meal)return;
  for(const h of hits){
    if(!h.meal||s.actorRefuge?.[h.id]||(s.actorMotion?.[h.id]??1)<=0)continue;
    const size=s.actorScale?.[h.id]??1;
    if(h.kind==="woodlice"&&h.mouth&&faunaScale(c,h.x,h.y,18*size)*size>2){
      const stage=mealStage("woodlice",time+2,meal);
      if(!stage||stage.t>=.42)continue;
      const a=atan2(h.mouth.y-h.y,h.mouth.x-h.x);
      const phase=tau*stage.t*12,pinch=.5-.5*cos(phase);
      c.save();c.translate(h.x,h.y);c.rotate(a);c.scale(size,size);
      c.globalAlpha=smooth(stage.t*12)*smooth((.42-stage.t)*16);c.lineCap='round';
      for(const d of [-1,1]){
        const spread=.27+pinch*.84;
        c.beginPath();c.moveTo(7.5,d*.74);c.lineTo(8.7,d*(.51+spread));c.lineTo(10.21-.44*pinch,d*spread*.46);
        c.strokeStyle='#261614';c.lineWidth=.76;c.stroke();
        c.strokeStyle='#ca995c';c.lineWidth=.43;c.stroke();
        oval(c,8.72,d*(.51+spread),.25,.25,'#f9d79d');
      }
      c.restore();
    }
    const d=h.deposit;
    if(!d||h.kind!=="worms"||(meal.returned??0)<=0||!s.gallerySegments?.length)continue;
    const water=s.actorWater?.[h.id];
    if(water!==undefined&&(water<42||water>88))continue;
    const px=faunaScale(c,d.x,d.y,12*size);
    if(px*size<1.6)continue;
    // Keep an illustrated casting pinned to its deposited position on the
    // owner's recorded route, even after the worm advances.
    const near=s.gallerySegments.some(g=>{
      if(g.actorId===undefined||g.guild+":"+g.actorId!==h.id||!g.open||g.inherited)return false;
      const a=kqGalleryPoint(g,0),b=kqGalleryPoint(g,g.open);
      const x=b.x-a.x,y=b.y-a.y,u=unit(((d.x-a.x)*x+(d.y-a.y)*y)/max(.0001,x*x+y*y));
      return Math.hypot(d.x-a.x-u*x,d.y-a.y-u*y)<8;
    });
    if(!near)continue;
    const f=d.progress,scale=size*(1-.38*smooth(f));
    c.save();c.translate(d.x,d.y);c.scale(scale,scale);
    c.globalAlpha=smooth(7*f)*smooth((1-f)*5.8);
    const r=rng(s.seed+kqBedActorDrawingIndex(h.id,0));
    for(let i=0;i<6;i++){
      const x=(i%3-1)*2.8,y=floor(i/3)*-2.2+sin(i)*.65;
      for(let j=0;j<8;j++){
        const a=tau*r(),u=x+cos(a)*(1+r()*1.72),v=y+sin(a)*(.85+r()*1.15);
        const rad=.17+r()*.58;
        oval(c,u+.13,v+.14,rad+.1,rad*.81,'#231512be',a);
        oval(c,u,v,rad,rad*.77,j%3?'#74452b':'#986139',a);
        oval(c,u-.12,v-.19,rad*.62,rad*.29,'#e5ad68a8',-.26);
      }
    }
    c.restore();
  }
}

// V3 close-ups. The endpoints are the existing vertices. This paints the
// root cap on the axis and never extends the measured length of the root.
function v3RootCap(c:Pen,pts:Point[],width:number,order:number,taper:number){
 const m=c.getTransform?.();if(!m||m.a<2||order>2||pts.length<3)return;
 const q=pts[pts.length-1],prev=pts[pts.length-2],before=pts[pts.length-3];
 const angle=atan2(q.y-before.y,q.x-before.x);
 const l=min(1.65,distance2(prev,q)+.51,width*(2.5-taper));
 const b=min(.7,width*(1-taper)*.53+.12);
 c.save();c.translate(q.x,q.y);c.rotate(angle);
 c.globalAlpha=.92*smooth((m.a-1.5)/4);
 c.beginPath();c.moveTo(-l,-b*.86);c.quadraticCurveTo(-l*.25,-b,0,0);
 c.quadraticCurveTo(-l*.25,b,-l,b*.86);c.quadraticCurveTo(-l*.72,0,-l,-b*.86);
 c.fillStyle='#ffedbd';c.fill();
 c.strokeStyle='#66321c90';c.lineWidth=.09;c.stroke();
 line(c,-l*.68,-b*.37,-l*.21,-b*.08,'#fffce2cd',.13);c.restore();
}

// Draw an irregular advancing fan, with independent seeds for every branch.
// The same old trunks remain fixed as younger distal segments are uncovered.
// Cover decomposition adjusts the spacing of fine fibres under the litter.
// It cannot enable a layer where the recorded density is zero.
function v3FungalFan(c:Pen,s:KqEcosystemScene,x:number,y:number,row:number,group:number,density:number){
 const m=c.getTransform?.(),detail=m&&m.a>=2.1;
 if(m&&m.a>0&&!m.b&&!m.c){
   const mx=x*m.a+m.e,my=y*m.d+m.f,pad=96*m.a;
   if(mx < -pad||my < -pad||mx>c.canvas.width+pad||my>c.canvas.height+pad)return;
 }
 const litter=row===0&&s.mulch&&s.mulch!=='jute'?unit(s.decay??0):0;
 const base=rng(s.seed+group*6079+row*1937+85427);
 const opacity=c.globalAlpha,top=125+row*layerHeight+3,bottom=top+layerHeight-7;
 const angle0=2.48+(base()-.5)*1.31;
 const originHeight=row===0?.73:.97;
 function shoot(px:number,py:number,a:number,dist:number,reach:number,depth:number,key:number){
   const noise=rng(key),step=depth===2?5:depth===1?3.7:2.45;
   const pieces=Math.ceil(dist/step),bend=(noise()-.5)*.24;
   const n=floor(noise()*2);
   if(reach<=.02)return;
   for(let j=0;j<pieces&&reach>0;j++){
     const x0=px,y0=py,L=min(step,dist-j*step);
     const d=min(reach,L),turn=(noise()-.5)*.77;
     a+=bend+turn;
     const dx=L*cos(a);
     let dy=L*sin(a)*originHeight;
     const limit=max(top,row===0?surface(px+dx)+1:top);
     if(py+dy<limit||py+dy>bottom){
       a=-a;dy=-dy*.52;
       if(py+dy<limit)dy=limit-py;
     }
     px+=dx*d/L;py+=dy*d/L;
     const scale=(1-j/pieces*.73)*(.95+noise()*.10);
     const spread=(depth===2?.55:depth===1?.37:.24)*scale;
     c.globalAlpha=opacity*min(1,reach/2)*(.66+.33*scale);
     const bias=(noise()-.5)*.28;
     const cx=x0+.5*(px-x0)-(py-y0)*bias,cy=y0+.5*(py-y0)+(px-x0)*bias;
     c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(cx,cy,px,py);
     if(depth===2){
       c.lineWidth=spread+.48;c.strokeStyle='#29150f75';c.stroke();
     }
     c.lineWidth=spread;c.strokeStyle=depth===2?'#ffebcce8':depth?'#fce5c5ce':'#eed6b1b8';c.stroke();
     if(detail&&depth===2&&j%2===n){
       oval(c,px,py,.42*scale,.35*scale,'#fff6d6c9',a);
       c.lineWidth=.1;c.strokeStyle='#54332487';c.stroke();
     }
     if(d<L)break;
     reach-=d;
     if(detail&&depth>0&&reach>.2){
       const fork=sin(key*.321+j*4.97),sign=fork<0?-1:1;
       const dir=a+sign*(.7+.61*abs(fork)),length=min(1+.82*depth+abs(fork)*2.65,reach*.76)*(1-.20*j/pieces);
       const fx=px+length*cos(dir),fy=py+length*sin(dir);
       if(fy>top&&fy<bottom&&fy>surface(fx)){
         const sx=px+.43*length*cos(dir-.27*sign),sy=py+.43*length*sin(dir-.27*sign);
         c.beginPath();c.moveTo(px,py);c.quadraticCurveTo(sx,sy,fx,fy);c.strokeStyle=depth===2?"#fff0cda9":"#f4dbbac3";c.lineWidth=depth===2?.17:.12;c.stroke();
         if(length>2&&abs(fork)>.5){
           const cx=(px+fx+sx*2)*.25,cy=(py+fy+sy*2)*.25;
           line(c,cx,cy,cx+length*.39*cos(dir+.56*sign),cy+length*.39*sin(dir+.56*sign),"#ffe6c18a",.13);
         }
       }
     }
     // Split only at a completed vertex. No young branch moves a parent.
     if(depth>0&&j%2===n&&(depth===2||detail)){
       const sign=noise()>.5?-1:1,ang=a+sign*(.39+noise()*.94);
       const span=dist*(.29+noise()*.21);
       const rate=depth===2?.81:.59+.33*litter;
       shoot(px,py,ang,span,min(span,reach*rate),depth-1,key+14931+j*7217);
     }
   }
 }
 const count=row===0?7:4;
 for(let j=0;j<count;j++){
   const a=angle0+2.399*j+.47*(base()-.5);
   const length=(row===0?38:29)+base()*23,delay=j*.083;
   const live=unit((density-delay)/(1-delay));
   const span=j===0?5+live*(length-5):live*length;
   const key=floor(base()*4294967295);
   if(span>0)shoot(x,y,a,length,span,2,key);
 }
 c.globalAlpha=opacity;
}
function v3BacterialFringe(c:Pen,length:number,phase:number){
 const u=-length;
 const arc=.43*sin(phase*1.53);
 c.beginPath();c.moveTo(u*.91,.06);
 c.bezierCurveTo(u-.78,arc-.7,u-1.37,arc+.88,u-2.12,arc);
 c.quadraticCurveTo(u-2.54,arc-.43,u-3.13,arc*.65+.46*cos(phase*2));
 c.strokeStyle='#0c332d77';c.lineWidth=.19;c.stroke();
 c.strokeStyle='#9dd8b9b8';c.lineWidth=.09;c.stroke();
}
