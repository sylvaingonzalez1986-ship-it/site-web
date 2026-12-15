/**
 * Macro theatre. 1000 logical units = 1 m across; the surface is at y ~= 125.
 * Local shapes, animals and movement are illustrations, never simulation inputs.
 * No Date, game RNG, storage, network or scheduler here. The owner supplies a
 * pausable clock in seconds and a snapshot. All passes share the same transform.
 */
import {KQ_BED_COMPANION_NAMES,KQ_BED_COMPANION_STAGES,kqBedPlantX,type KqBedCompanion} from "@/lib/kq-bed-companions";
import {createKqCompanionSpriteReader,type KqCompanionSprite} from "./kq-bed-companion-sprites";
import type {KqBedGallerySegment} from "@/lib/kq-medium-recipes";

type Pen = CanvasRenderingContext2D;
type Cover = 'leaves'|'residues'|'straw'|'chips'|'jute';
type Random = () => number;
type Point = { x:number; y:number };
type Patch = { moisture?:number|null; activity?:number|null; food?:number|null; compact?:number|null;
  gallery?:number|null; mycelium?:number|null };
export type KqEcosystemScene = {
  actorLayers?:Record<string,number>; galleryDepths?:readonly [number,number,number]; gallerySegments?:readonly KqBedGallerySegment[];
  actorIds?:Partial<Record<"worms"|"springtails"|"woodlice",readonly string[]>>;
  actorMotion?:Readonly<Record<string,number>>;
  actorRefuge?:Readonly<Record<string,boolean>>;
  actorTunnels?:Readonly<Record<string,KqBedGallerySegment>>;
  releaseOrigins?:Readonly<Record<string,{x:number;y:number;layer:number;seconds:number}>>;
  companions?:readonly KqBedCompanion[];
  seed:number; wetPulse?:number; wetBands?:readonly number[]; moisture?:number|null; roots?:number; branches?:number; shoot?:number;
  mulch?:Cover|null; decay?:number|null; fungi?:number; worms:number; springtails:number; woodlice:number;
  activity?:number; mix?:{verm?:number; structure?:number; compost?:number; biochar?:number};
  zones?:ReadonlyArray<Patch>;
};
export type KqEcosystemHit = Point & { id:string; kind:'worms'|'springtails'|'woodlice'|'fungi'|'roots'|'mulch'|'gallery'|'companion';
  label:string; action:string; detail:string };
const {cos, sin, PI, floor, max, min, atan2, abs, sqrt} = Math;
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
function horizon(c:Pen,r:Random){
  const g=c.createLinearGradient(0,0,0,165);
  g.addColorStop(0,'#133935');g.addColorStop(.52,'#507a55');g.addColorStop(1,'#213d29');
  c.fillStyle=g;c.fillRect(0,0,1000,177);
  wash(c,363,-35,395,'#fff4c2ed','#fff1ac00');
  for(let i=0;i<70;i++){
    const x=r()*1060-30,y=r()*130,k=4+r()*28;
    wash(c,x,y,k,i%3?'#ffffb827':'#133d3342','#babe8700');
  }
  for(let i=0;i<100;i++){
    const x=r()*1000;
    oval(c,x,128-r()*12,12+r()*33,4+r()*10,i%3?'#1f32258e':'#8e8f5365',r()-.5);
  }
  wash(c,65,56,210,'#082826ad','#112d2500');wash(c,940,21,250,'#0b292cb0','#102e2000');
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
function plant(c:Pen,shoot:number){
  if(shoot<=0)return;
  c.save();c.translate(500,126);const scale=.12+.88*sqrt(shoot);
  c.scale(scale,scale);
  line(c,0,0,0,-160,'#364c24',10);line(c,-2,0,-2,-160,'#93b158',3);
  for(let side=-1;side<=1;side+=2){
    c.save();c.scale(side,1);const y=side===1?-71:-99;
    line(c,0,-54,61,y,'#485c24',3.6);line(c,0,-55,61,y-1,'#bad264',.9);
    c.translate(60,y);
    for(const n of [-2,2,-1,1,0]){
      c.save();c.rotate(n*.39-.065);const L=(145-abs(n)*28)*(side===1?1:.94);
      const tint=c.createLinearGradient(0,-12,0,12);
      tint.addColorStop(0,'#a4bf50');tint.addColorStop(.5,'#527936');tint.addColorStop(.52,'#365426');tint.addColorStop(1,'#668b36');
      c.beginPath();c.moveTo(0,0);
      for(const d of [1,-1]){
        for(let i=0;i<=36;i++){
          const t=d===1?i/36:1-i/36;
          c.lineTo(L*t,13*t*t+d*(i%2?.105:.084)*L*sin(PI*t)**.82);
        }
      }
      c.closePath();c.fillStyle=tint;c.fill();
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(L*.52,0,L,13);
      c.strokeStyle='#c1d881';c.lineWidth=.8;c.stroke();
      for(let i=1;i<13;i++){
        const t=i/15;
        for(const d of [-1,1])line(c,L*t,13*t*t,L*(t+.111),13*(t+.11)**2+d*.085*L*sin(PI*(t+.11)),'#d2da8666',.4);
      }
      c.restore();
    }
    c.restore();
  }
  c.restore();
}
// Growth clips the same seeded skeleton on each visit; no rolling random seed.
function rootNetwork(c:Pen,s:KqEcosystemScene){
  const root=unit(s.roots??0),spread=unit(s.branches??root);
  if(!root)return;
  const paths:{pts:Point[];width:number}[]=[];
  function grow(x:number,y:number,direction:number,L:number,w:number,amount:number,seed:number,depth:number){
    if(amount<=0||y>513)return;
    const r=rng(seed),steps=max(6,Math.ceil(L/6)),pts=[{x,y}];
    let a=direction;
    for(let j=1;j<=steps;j++){
      const u=(j-1)/steps;if(u>=amount)break;
      const len=min(L/steps,(amount-u)*L);
      a+=.16*(direction-a)+(r()-.5)*(.5+depth*.09);
      if(depth===1)a+=.029*(PI/2-a);
      x+=len*cos(a);y+=len*sin(a);if(y>515||y<123)break;
      pts.push({x,y});
      const stride=[4,3,3][depth]??6;
      if(depth<3&&j%stride===1&&j>1){
        const d=(((j-1)/stride)%2?1:-1);
        const child=depth===0?(d===1?.37:PI-.37):a+d*(.5+r()*.84);
        const length=depth===0?(114+192*r())*(1-.59*u):L*(.17+.24*r());
        const visible=min(smooth((amount-u)*3.65),smooth((spread-u*.58)*3.55));
        grow(x,y,child,length,w*(depth===0?.41:.39),visible,seed*29+j,depth+1);
      }
    }
    if(pts.length>1)paths.push({pts,width:w});
  }
  grow(500,123,1.58,376,6.5,root,s.seed*89+137,0);
  for(const shadow of [true,false]){
    c.save();if(shadow)c.translate(.87,1.35);
    for(const {pts,width} of paths){
      for(let i=1;i<pts.length;i++){
        const p=pts[i-1],q=pts[i],w=width*(1-.86*i/pts.length);
        line(c,p.x,p.y,q.x,q.y,shadow?'#130c09a6':width>2?'#d8ae6f':width>1?'#dbc293':'#eed6a8c9',max(.24,w)*(shadow?1.5:1));
        if(!shadow&&w>1.3)line(c,p.x-.34*w,p.y-.15*w,q.x-.34*w,q.y-.15*w,'#fff1c4b8',.22*w);
      }
    }
    c.restore();
  }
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
function coverLayer(c:Pen,s:KqEcosystemScene,r:Random){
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
  for(let i=0;i<156;i++){
    const x=r()*1000,y=surface(x)-r()*15+6,t=r(),sz=.24+r()*.38,a=(r()-.5)*.8;
    const disappearing=t<d;
    const sub=rng(i*193+s.seed);
    if(disappearing){
      if(t<d-.3)continue;
      for(let j=0;j<4;j++)oval(c,x+sub()*17,y+sub()*9,1+sub()*3,1.3,'#9b5b2b',sub()*3);
    }else if(cover==='leaves'||(cover==='residues'&&i%3===0)){
      leaf(c,x,y,a,sz*(1-d*.4),sub,d,cover==='residues');
    }else{
      c.save();c.translate(x,y);c.rotate(a);
      const len=(cover==='chips'?31:72)*sz*(1-d*.45),h=cover==='chips'?5:cover==='straw'?2.15:2.9;
      const tone=cover==='chips'?'#ad6535':cover==='straw'?'#dca746':'#837337';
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
function mycelium(c:Pen,s:KqEcosystemScene,r:Random,targets:KqEcosystemHit[]){
  const fungi=s.fungi??0;if(!fungi)return;
  for(let row=0;row<3;row++){
   let found=false;
   for(const group of row?[4,6,2,0,3,1,5,7]:[2,3,1,6,0,4,5,7]){
    const x=group===2?leafX:50+125*group+r()*44;
    const y=inLayer(row,row?(found?40+r()*51:37+r()*13):15+r()*18);
    const density=unit(zone(s,x,y)?.mycelium??(row===0?fungi:0));
    if(!density)continue;
    if(!found){
      const action=["Filaments près de la surface.","Filaments dans la couche intermédiaire.","Filaments dans la couche profonde."][row];
      targets.push({id:"fungi-"+row,kind:"fungi",x,y,label:"Mycélium",action,detail:action});
      found=true;
    }
    const sub=rng(s.seed+group*83+row*941);
    function branch(x:number,y:number,a:number,length:number,depth:number){
      const segs=5;
      for(let i=0;i<segs;i++){
        const nx=x+cos(a)*length/segs,ny=y+sin(a)*length/segs;
        line(c,x,y,nx,ny,depth>0?'#f8e6bfaf':'#ffe6c57f',.28+depth*.21);
        if(i%2&&depth>0)branch(nx,ny,a+(sub()>.5?1:-1)*(.5+sub()*.62),length*.45,depth-1);
        x=nx;y=ny;a+=(sub()-.5)*.62;
      }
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
function tunnelPoint(g:KqBedGallerySegment,t:number):Point{
  return {x:(g.x1+(g.x2-g.x1)*t)*1000,y:125+(g.y1+(g.y2-g.y1)*t)*395};
}
const companionTints={basil:["#49794b","#7caa63","#e8e3cb"],alyssum:["#456b45","#77995c","#ffead0"],thyme:["#547361","#819269","#d4a3b6"],marigold:["#4c7644","#719156","#f3ab41"]};
const companionSize={basil:81,alyssum:38,thyme:51,marigold:87} as const;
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
  if(sprite){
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
  return {x,y:y-height*.67,id:"companion:"+p.id,kind:"companion",label:KQ_BED_COMPANION_NAMES[p.species],action,detail:action};
}
function drawGallery(c:Pen,g:KqBedGallerySegment):KqEcosystemHit{
  const a=tunnelPoint(g,0),b=tunnelPoint(g,g.progress),o=tunnelPoint(g,g.open);
  line(c,a.x,a.y,b.x,b.y,"#392821bb",8);
  line(c,a.x,a.y,b.x,b.y,"#a377503c",3);
  if(g.open>0){
    line(c,a.x,a.y,o.x,o.y,"#21100dbc",6.5);
    line(c,a.x,a.y,o.x,o.y,"#140c09cc",3.9);
  }
  const action=g.open<g.progress?"Une partie du passage s’est comblée.":g.inherited?"Ce passage existait déjà.":"Passage ouvert dans ce relevé.";
  return {...tunnelPoint(g,g.progress*.58),id:"gallery:"+g.id,kind:"gallery",label:g.inherited?"Galerie héritée":"Galerie du bac",action,detail:action};
}
function movement(s:KqEcosystemScene,species:"worms"|"springtails"|"woodlice",i:number){
  const key=s.actorIds?.[species]?.[i];
  return key ? s.actorMotion?.[key]??1 : 1;
}
// Keep each guild legible at the same segment size. Naturalistic tints
// echo the population bars; they encode role, not health or activity.
const wormTints={
  epigeic:['#853427','#ab5436','#963d2f','#eca277','#c95f4c','#ffe5ae','#ffb398'],
  endogeic:['#485143','#7d845e','#606a50','#d1c791','#a4a675','#fff1c4','#d8d1a1'],
  anecic:['#533545','#926171','#704c63','#d29e9a','#aa778e','#ffdbb7','#dfb4ba'],
} as const;
function worm(c:Pen,s:KqEcosystemScene,i:number,time:number,zoom:number){
  const id=s.actorIds?.worms?.[i],layer=id?s.actorLayers?.[id]:undefined;
  const laneId=kqBedActorDrawingIndex(id,i);
  const palette=id?.startsWith('endogeic:')?wormTints.endogeic:id?.startsWith('anecic:')?wormTints.anecic:wormTints.epigeic;
  const travel=id?s.actorTunnels?.[id]:undefined;
  const release=id?s.releaseOrigins?.[id.split(":")[0]]:undefined;
  const anchor=travel?tunnelPoint(travel,travel.open*.8):release?{x:release.x,y:release.layer===layer?release.y:inLayer(layer??release.layer,55)}:lane(s,laneId,.35,layer);
  const localProgress=release?unit((time-release.seconds)/9):1;
  const speed=activity(s,anchor.x,anchor.y)*movement(s,"worms",i),z=time;
  const phase=z*(.128+(laneId%11)*.008)+laneId*2.8+.16*sin(.36*z+laneId*3.7);
  const t=.5-.39*(.20+.80*speed)*cos(phase),dir=sin(phase)>=0?1:-1;
  const motion=abs(sin(phase));
  const n=zoom>1.8?64:40,points:Point[]=[];
  for(let j=0;j<=n;j++){
    const u=j/n;
    const f=t+(.5-u)*(.19+.018*sin(z*2.66-u*6))+.004*sin(z*3-u*7);
    if(travel)points.push(tunnelPoint(travel,travel.open*(.58+unit(f)*.40)));
    else if(release){
      const shape=lane(s,laneId,unit(f),layer),mid=lane(s,laneId,t,layer),walk=mid.x-lane(s,laneId,.5,layer).x;
      points.push({x:max(18,min(982,anchor.x+(shape.x-mid.x)*.72+walk*.3*localProgress)),
        y:inLayer(layer??release.layer,anchor.y-125-(layer??release.layer)*layerHeight+(shape.y-mid.y)*.46)});
    }else points.push(lane(s,laneId,unit(f),layer));
  }
  path(c,points);c.strokeStyle='#170805';c.lineWidth=6.9;c.stroke();
  c.strokeStyle=palette[0];c.lineWidth=4.9;c.stroke();
  for(let j=0;j<=n;j++){
    const p=points[j],q=points[j<n?j+1:j-1],v=j/n;
    const k=sin(v*PI)**.4,r=(1.34+1.68*k)*(.94+.095*sin(v*9-z*2.5));
    const a=atan2(q.y-p.y,q.x-p.x),band=v>.21&&v<.35;
    oval(c,p.x,p.y,r*.93,r+(.24*(+band)),band?palette[1]:palette[2],a);
    oval(c,p.x-.33,p.y-.5,r*.84,r*.79,band?palette[3]:palette[4],a);
    oval(c,p.x-.7,p.y-1.11,r*.59,r*.28,band?palette[5]:palette[6],a);
    if(j%2===0&&zoom>1.8)line(c,p.x+cos(a+PI/2)*r,p.y+sin(a+PI/2)*r,p.x-cos(a+PI/2)*r,p.y-sin(a+PI/2)*r,'#6933256a',.26);
  }
  // A transient depiction of an already fragmented leaf. It is not a new
  // deposit: the only lasting fragments are derived from confirmed decay.
  const carrying=(!id?i===0:id.startsWith('epigeic:'))&&s.mulch==='leaves'&&(s.decay??0)>.14&&(s.decay??0)<.97
    &&speed>.35&&activity(s,anchor.x,anchor.y)>.35&&dir===1&&t<.31;
  if(carrying){
    const p=points[n],q=points[n-1];
    leaf(c,p.x,p.y,atan2(p.y-q.y,p.x-q.x)+.62,.105,rng(s.seed+83),.77);
  }
  return {...points[n/2],moving:motion>.16&&speed>.18,carrying,inGallery:!!travel};
}
function woodlouse(c:Pen,x:number,y:number,angle:number,step:number){
  c.save();c.translate(x,y);c.rotate(angle);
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
function collembole(c:Pen,x:number,y:number,angle:number,step:number){
  c.save();c.translate(x,y);c.rotate(angle);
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
const coverLabel:Record<Cover,string>={leaves:'Feuilles mortes',residues:'Résidus du bac',jute:'Toile de jute',chips:'Broyat de feuillus',straw:'Paille de céréales'};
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
function populate(c:Pen,s:KqEcosystemScene,time:number,zoom:number,fungi:KqEcosystemHit[]){
  const hits:KqEcosystemHit[]=[];
  function hit(kind:KqEcosystemHit['kind'],i:number,x:number,y:number,label:string,action:string){
    const id=(kind==="worms"||kind==="springtails"||kind==="woodlice"?s.actorIds?.[kind]?.[i]:null)??kind+'-'+i;
    hits.push({kind,id,x,y,label,action,detail:action});
  }
  if(s.mulch)hit('mulch',0,leafX,117,coverLabel[s.mulch],s.mulch==='jute'?'La toile protège sans nourrir le sol.':
    s.decay==null?'Couverture en surface.':s.decay>.9?'La couverture arrive en fin de cycle.':s.decay>.14?'Des fragments se détachent de la couverture.':'La matière recouvre le sol.');
  if(s.roots)hit('roots',0,500,130+min(90,s.roots*260),'Racines','Leur extension illustre le stade de la plante.');
  hits.push(...fungi);
  for(let i=0;i<min(6,s.worms);i++){
    const p=worm(c,s,i,time,zoom);
    hit('worms',i,p.x,p.y,'Ver de compost',p.carrying?'Un fragment est visible près de lui.':p.inGallery?'Il est représenté dans un passage ouvert.':p.moving?'Il se contracte pour avancer.':'Il ralentit.' );
  }
  for(let i=0;i<min(10,s.woodlice);i++){
    const id=s.actorIds?.woodlice?.[i],layer=id?s.actorLayers?.[id]??0:0;
    const release=s.releaseOrigins?.woodlice,localProgress=release?unit((time-release.seconds)/8):1;
    const n=kqBedActorDrawingIndex(id,i),home=release?release.x:n===0?leafX:72+((n*347+s.seed%117)%859);
    const resting=id&&s.actorRefuge?.[id];
    const rate=activity(s,home,inLayer(layer,50))*movement(s,"woodlice",i),t=time*(resting ? .018 : .133+.013*(n%9))+n*2.7;
    const a=t+.28*sin(t*1.72+n)+.055*sin(4*t),x=home+cos(a)*(resting?3:(n?45:75)*(.20+.80*rate));
    const offset=surface(x)-122+2*sin(.09*x+n*2.1)-5*Math.exp(-((x-366)**2)/159);
    const actualY=inLayer(layer,offset+(layer||resting?36+(n*29)%50:1));
    const y=release&&release.layer===layer?actualY*localProgress+release.y*(1-localProgress):actualY;
    const theta=atan2((surface(x+6)-surface(x-6))*.68,12)+(sin(a)>0?PI:0);
    const walking=!resting&&rate>0&&abs(sin(a))>.075;
    woodlouse(c,x,y,theta,walking?t*87:0);
    hit('woodlice',i,x,y,'Cloporte',resting?"À l’abri dans le sol.":layer?"Il explore un interstice.":!walking?'Il s’immobilise.':s.mulch==='leaves'&&abs(x-leafX)<42?'Il passe sous le bord de la feuille.':'Il progresse entre les débris de surface.');
  }
  for(let i=0;i<min(24,s.springtails);i++){
    const id=s.actorIds?.springtails?.[i],layer=id?s.actorLayers?.[id]??0:0;
    const release=s.releaseOrigins?.springtails,localProgress=release?unit((time-release.seconds)/8):1;
    const n=kqBedActorDrawingIndex(id,i),home=release?release.x:n<4?264+n*15:90+(n*211+s.seed%47)%813;
    const resting=id&&s.actorRefuge?.[id];
    const rate=activity(s,home,inLayer(layer,50))*movement(s,"springtails",i),t=time*(resting ? .09 : 1.12+.09*(n%12))+n*2.97;
    const k=floor(t),u=t-k,l=smooth(u*2.5);
    const tx=(j:number)=>21*sin(j*.95+n)+9*sin(j*2.97);
    const x=home+(tx(k)*(1-l)+tx(k+1)*l)*(resting ? .08 : .2+.8*rate)*localProgress;
    const jump=!resting&&(k+3*n)%9===3&&u<.4&&rate>0;
    const offset=layer||resting?26+(n*23)%74:surface(x)-125+7+n%4*3;
    const actualY=inLayer(layer,offset+(resting?1:5)*sin(k*.61+l*.61+n)-(jump?sin(l*PI)*18:0));
    const y=release&&release.layer===layer?actualY*localProgress+release.y*(1-localProgress):actualY;
    collembole(c,x,y,tx(k+1)>tx(k)?0:PI,u<.4?t*32:0);
    hit('springtails',i,x,y,'Collembole',resting?"À l’abri dans le sol.":jump?'Il bondit.':rate>0&&u<.4?'Il se faufile entre les grains.':'Il marque une pause.');
  }
  return hits;
}

export function createKqEcosystemRenderer(onSpriteReady?:()=>void){
  const sprites=createKqCompanionSpriteReader(onSpriteReady);
  let spriteRevision=-1;
  let background:HTMLCanvasElement|undefined,front:HTMLCanvasElement|undefined,key='';
  let last:KqEcosystemScene|undefined;
  const stationaryHits:KqEcosystemHit[]=[];
  let wormIds:readonly string[]|undefined,sample:readonly string[]=[],choice:string|undefined;
  function dispose(){
    if(background)background.width=background.height=0;
    if(front)front.width=front.height=0;
    background=front=undefined;last=undefined;key='';sprites.dispose();
  }
  function draw(ctx:Pen,scene:KqEcosystemScene,seconds:number,zoom=1,selected?:string):KqEcosystemHit[]{
    // Pulse is transient; do not invalidate two large rasters on each frame.
    const next=scene===last?key:JSON.stringify({...scene, wetPulse:undefined,wetBands:undefined,actorMotion:undefined,
      shoot:Math.round((scene.shoot??0)*500),roots:Math.round((scene.roots??0)*500),
      branches:Math.round((scene.branches??0)*500)});
    last=scene;
    if(!background||!front||key!==next||spriteRevision!==sprites.revision()){
      spriteRevision=sprites.revision();
      const size=1.25;
      background??=document.createElement('canvas');front??=document.createElement('canvas');
      for(const canvas of [background,front]){canvas.width=1000*size;canvas.height=520*size;}
      const c=background.getContext('2d'),f=front.getContext('2d');
      if(!c||!f){dispose();return [];}
      for(const con of [c,f]){con.scale(size,size);con.lineCap='round';con.lineJoin='round';}
      const seed=scene.seed;
      horizon(c,rng(seed+301));humus(c,scene,rng(seed+187),size);minerals(c,scene,rng(seed+235));
      stationaryHits.length=0;
      if(scene.gallerySegments){
        for(const g of scene.gallerySegments)stationaryHits.push(drawGallery(c,g));
      }else for(let i=0;i<3;i++)burrow(c,scene,i);
      rootNetwork(c,scene);plant(c,scene.shoot??0);coverLayer(c,scene,rng(seed+52));
      mycelium(c,scene,rng(seed+41),stationaryHits);
      for(const p of scene.companions?.slice(0,4)??[])stationaryHits.push(drawCompanion(c,p,sprites.read(p)));
      foreground(f,scene,rng(seed+11));key=next;
    }
    ctx.save();ctx.beginPath();ctx.rect(0,0,1000,520);ctx.clip();
    ctx.lineJoin='round';ctx.lineCap='round';ctx.drawImage(background,0,0,1000,520);
    wetFront(ctx,scene.wetPulse??0,scene.wetBands);
    if(wormIds!==scene.actorIds?.worms||selected!==choice){
      wormIds=scene.actorIds?.worms;choice=selected;
      sample=wormIds?kqBedWormSample(wormIds,choice):[];
    }
    const visible=wormIds?{...scene,actorIds:{...scene.actorIds,worms:sample},worms:sample.length}:scene;
    const points=populate(ctx,visible,seconds,zoom,stationaryHits);
    if(scene.mulch==='leaves'){
      const d=unit(scene.decay??0);
      if(d<.97)leaf(ctx,leafX,116,-.14,1.04-.5*d,rng(scene.seed+42),d);
    }
    ctx.drawImage(front,0,0,1000,520);ctx.restore();
    return points;
  }
  return {draw,dispose};
}
