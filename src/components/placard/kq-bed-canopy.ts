import {KQ_BED_TRAINING_LEAF_LIMIT,type KqBedTraining,type KqBedTrainingTarget} from "./kq-bed-training";
import type {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";

type Pen=CanvasRenderingContext2D;
type Point={x:number;y:number};
type Frame=NonNullable<ReturnType<typeof kqBedVisualGrowth>>;
export const KQ_BED_SKY=-400;
export const KQ_BED_SEAM=126;
const KQ_STEM_X=500;
export const KQ_BUD_NAMES=["debut","formation","pleine","fin"] as const;
const BUD_DELAYS=[0,3,7,2,5,8,4] as const;
const PI=Math.PI, sin=Math.sin, cos=Math.cos;
const unit=(v:number)=>Math.max(0,Math.min(1,v));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
type Layer={opacity:number;scale:number};
type Leaf={id:string;origin:Point;angle:number;length:number;width:number;drop:number;light:number;cotyledon?:boolean};
type Branch={begin:Point;end:Point;thickness:number;axillaryRestart?:true};
export type KqBedCanopy={phase:number;shoot:number;stretch:number;late:number;flowers:Layer[][]};
export type KqCanopyLayout={base:Point;tip:Point;leaves:Leaf[];branches:Branch[];stem:Point[];buds:{point:Point;size:number;angle:number;layers:Layer[]}[];diameter:number;late:number;targets?:KqBedTrainingTarget[];stake?:{foot:Point;top:Point};ties?:{branch:Point;anchor:Point};cut?:Point};
export function kqBedCanopyFrame(frame:Frame):KqBedCanopy{
 return {phase:frame.phase,shoot:frame.shoot,stretch:frame.branch(13,28),late:frame.late,flowers:BUD_DELAYS.map(d=>frame.blossom(d))};
}
export function kqBedCanopyLayout(plant:KqBedCanopy|undefined,shoot=0,training?:KqBedTraining):KqCanopyLayout|null{
 if(plant?.phase===0||!(plant?.shoot??shoot))return null;
 const vigor=Math.sqrt(unit(plant?.shoot??shoot)),plantule=plant?.phase===1,stretch=plant?.stretch??vigor;
 const height=plantule?13+vigor*105:43+208*vigor+137*stretch;
 const base={x:KQ_STEM_X,y:KQ_BED_SEAM};
 const stem=(t:number):Point=>({x:base.x+(sin(t*5.2)*12+sin(t*10.4)*3.2)*vigor*t,y:base.y-t*height});
 const truncated=!plantule&&Boolean(training?.apex);
 const trunkEnd=truncated ? .917 : 1;
 const tip=stem(trunkEnd),targets:KqBedTrainingTarget[]=[],leaves:Leaf[]=[],branches:Branch[]=[],buds:KqCanopyLayout["buds"]=[];
 const poleX=training?.stake?base.x+training.stake*82:undefined;
 let ties:KqCanopyLayout["ties"];
 function fan(key:string,origin:Point,side:number,length:number,angle:number,count:number,light:number){
  const axis=side===1?angle:PI-angle;
  const petiole=count>1?length*.21:length*.09;
  const attach={x:origin.x+cos(axis)*petiole,y:origin.y+sin(axis)*petiole};
  if(training?.leaves.includes(key))return;
  branches.push({begin:origin,end:attach,thickness:Math.max(.7,length*.014)});
  if(training&&!plantule&&training.leaves.length<KQ_BED_TRAINING_LEAF_LIMIT&&/^\d/.test(key)){
    targets.push({id:key,tool:"leaf",x:attach.x+cos(axis)*length*.44,y:attach.y+sin(axis)*length*.44,label:`Feuille ${key.endsWith("--1")?"gauche":"droite"} · ${Number(key.split("-")[0])+1}`});
  }
  for(let i=0;i<count;i++){
   const off=i===0?0:Math.ceil(i/2)*(i%2===1?-1:1);
   const tau=angle+off*.39;
   leaves.push({id:key+"-"+i,origin:attach,angle:side===1?tau:PI-tau,length:length*(1-Math.abs(off)*.231),
     width:.104+Math.abs(off)*.010,drop:side*length*(.15+.016*off),light:light+(i%3)*.04});
  }
 }
 if(plantule){
  const node=stem(.62);
  for(const side of [-1,1]) {
   leaves.push({id:"cot"+side,origin:node,angle:side===1?-.22:PI+.22,length:19+vigor*28,width:.23,drop:4,light:.59,cotyledon:true});
   const first=stem(.89);
   fan("seed-"+side,first,side,9+vigor*28,-.48,1,.69);
  }
 }else{
  // Main axis, petiole and axillary shoot are three separate shapes.
  // Reference for silhouette only: Spitzer-Rimon et al., doi:10.3389/fpls.2019.00350.
  const positions=[.23,.325,.435,.54,.64,.738,.822,.883];
  const count=4+Math.floor(stretch*4.01), strength=.46+.54*vigor;
  for(let i=0;i<count;i++){
   const t=positions[i];
   // Lower pairs project at different depths; the upper nodes alternate.
   const sides=i<2?[-1,1]:[i%2===0?-1:1];
   for(const side of sides){
    const node=stem(t), near=side===(i%2===0?-1:1);
    const depth=near?1:.64;
    const spread=(107-75*t)*strength*depth, rise=(63-30*t)*strength;
    const petioleAngle=(near? .10 : -.21)+sin(i*2.39+side)*.24;
    fan(i+"-"+side,node,side,(107-53*t)*strength*depth,petioleAngle,i>=6?3:5,.32+.33*t+(near?.08:0));

    const joint={x:node.x+side*spread*.30,y:node.y-rise*.35};
    const end={x:node.x+side*spread,y:node.y-rise};
    const branchId=`branch-${i}/${side}`;
    if(training?.tied===branchId&&poleX!==undefined){
     end.x=mix(end.x,poleX,.85);end.y+=9;
     ties={branch:{...end},anchor:{x:poleX,y:end.y}};
    }
    branches.push({begin:node,end:joint,thickness:(3.8-2.65*t)*strength},{begin:joint,end,thickness:(2.65-1.6*t)*strength});
    if(training?.stake===side&&i>=1&&i<=3){
     targets.push({id:branchId,tool:"tie",...end,label:`Rameau ${side<0?"gauche":"droit"} · ${i+1}`});
    }
    fan("axil-mid-"+i+"-"+side,joint,side,(82-37*t)*strength*depth,-.64+.31*sin(i+side),i>=5?3:5,.35+.27*t);
    fan("axil-tip-"+i+"-"+side,end,-side,(49-24*t)*strength*depth,-.77,3,.54+.20*t);
    if(i>0&&plant?.phase!==undefined&&plant.phase>=3){
     const layer=plant.flowers[1+(i+Number(side===1))%(plant.flowers.length-1)];
     if(layer?.some(x=>x.opacity>0))buds.push({point:end,size:36+17*t,angle:side*.23,layers:layer});
    }
   }
  }
  const upperAxils=[[.898,1,1],[.852,-1,.76]] as const;
  if(training)for(const [at,side] of upperAxils){
   fan("upper-"+side,stem(at),side,15+12*vigor,-.61,3,.69);
  }
  if(!truncated){
   const side=count%2===0?-1:1;
   fan("top-"+side,stem(.957),side,29+21*vigor,-.75,3,.75);
   fan("apical-fold",stem(.982),-side,9+12*vigor,-1.16,3,.76);
   if(training)targets.push({id:"apex",tool:"tip",...tip,label:"Pointe principale"});
  } else if(training&&training.apex>=2){
   const progress=training.apex===2?.22:1;
   // Show pre-existing axillary growth at two upper nodes of this specimen.
   // The cut itself stays a scar and never splits into a fork.
   for(const [at,side,offset] of upperAxils){
    const node=stem(at),joint={x:node.x+side*(4+18*progress)*offset,y:node.y-(4+18*progress)*offset};
    const end={x:joint.x+side*(3+8*progress),y:joint.y-(3+22*progress)*offset};
    branches.push({begin:node,end:joint,thickness:1.55+progress,axillaryRestart:true},{begin:joint,end,thickness:.8+progress*.6});
    fan("reprise-"+side,joint,side,8+14*progress,-.62,3,.75);
    if(training.apex===3)fan("reprise-tip-"+side,end,-side,11,-.87,1,.75);
   }
  }
  const terminal=plant?.flowers[0];
  if(!truncated&&terminal?.some(x=>x.opacity>0))buds.push({point:tip,size:91,angle:-.05,layers:terminal});
 }
 return {base,tip,leaves,branches,stem:Array.from({length:25},(_,i)=>stem(trunkEnd*i/24)),buds,diameter:plantule?2.45:4.7+4.4*vigor,late:plant?.late??0,
   ...(training?{targets,stake:poleX!==undefined?{foot:{x:poleX,y:KQ_BED_SEAM+4},top:{x:poleX,y:base.y-height*.80}}:undefined,ties,cut:truncated?tip:undefined}: {})};
}
export function kqCanopyLeafPoint(leaf:Leaf,t:number,offset=0):Point{
 const along=leaf.length*t;
 const curve=leaf.drop*t*t+offset*sin(PI*t);
 return {x:leaf.origin.x+along*cos(leaf.angle)-curve*sin(leaf.angle),y:leaf.origin.y+along*sin(leaf.angle)+curve*cos(leaf.angle)};
}
const rgba=(r:number,g:number,b:number,a=1)=>`rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
function stroke(c:Pen,x:number,y:number,ex:number,ey:number,width:number,color:string){
 c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.lineWidth=width;c.strokeStyle=color;c.stroke();
}
function leafArt(c:Pen,leaf:Leaf,late:number,index:number,sculpted=false){
 const L=leaf.length, width=L*leaf.width, drop=leaf.drop,
  center=(t:number)=>drop*t*t, profile=(t:number)=>sin(PI*t)**(leaf.cotyledon?.58:.76)*(1.09-.29*t);
 c.save();c.translate(leaf.origin.x,leaf.origin.y);c.rotate(leaf.angle);
 c.beginPath();
 const samples=leaf.cotyledon?30:58;
 for(const d of [1,-1])for(let i=0;i<=samples;i++){
  const t=d===1?i/samples:1-i/samples;
  const edge=width*profile(t)*(leaf.cotyledon?1:i%2===0?.81:1.04);
  const x=L*t;
  if(i===0&&d===1)c.moveTo(x,center(t));else c.lineTo(x,center(t)+d*edge);
 }
 c.closePath();
 const light=leaf.light*37;
 const g=c.createLinearGradient(0,-width,L*.32,width*1.45);
 g.addColorStop(0,rgba(113+light+32*late,151+light-16*late,52+light*.40));
 g.addColorStop(.33,rgba(52+light+33*late,92+light-15*late,32+light*.38));
 g.addColorStop(.51,rgba(65+light+24*late,106+light-14*late,34+light*.32));
 g.addColorStop(.62,rgba(24+light+31*late,51+light-5*late,25+light*.25));
 g.addColorStop(1,rgba(59+light+35*late,94+light-14*late,37+light*.35));
 c.fillStyle=g;c.fill();c.strokeStyle="#26391d85";c.lineWidth=.65;c.stroke();
 c.clip();
 const sheen=c.createRadialGradient(L*.34,-width*.4,0,L*.34,-width*.4,L*.53);
 sheen.addColorStop(0,sculpted?"#eef1af29":"#eef1af48");sheen.addColorStop(.35,sculpted?"#dce8a115":"#dce8a11e");sheen.addColorStop(1,"#e7ebad00");
 c.fillStyle=sheen;c.fillRect(0,-width,L,width*3+drop);
 let r=(index+1)*8401;
 const rand=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<Math.floor(L*2.7);i++){
  const t=rand(),y=center(t)+(rand()*2-1)*width*profile(t);
  c.fillStyle=i%4?"#11261723":sculpted?"#e0eabd24":"#e0eabd4d";c.beginPath();c.ellipse(L*t,y,.22+rand()*.45,.30+rand()*.33,rand()*3,0,PI*2);c.fill();
 }
 for(let i=1;i<13;i++){
  const t=i/14,u=Math.min(.99,t+.078);
  for(const side of [-1,1]){
   const y=center(u)+side*width*profile(u)*.92;
   c.beginPath();c.moveTo(t*L,center(t));c.quadraticCurveTo(L*(t+.052),center(t)+side*width*.26,L*u,y);
   c.strokeStyle=sculpted?(side===-1?"#bfd47e52":"#adc37840"):side===-1?"#c9dd8273":"#adc37864";c.lineWidth=Math.max(.31, .75-.34*t);c.stroke();
   for(let j=1;j<=3;j++){
    const a=j/4,x=mix(t,u,a),cy=mix(center(t),y,a);
    stroke(c,L*x,cy,L*(x+.021),cy+(y-center(t))*.25,.26,sculpted?"#d8e69830":"#d8e69860");
   }
  }
 }
 c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(L*.5,0,L,drop);c.strokeStyle=sculpted?"#bbce8399":"#c7db86cd";c.lineWidth=leaf.cotyledon?.8:1.22;c.stroke();
 c.restore();
}
export function drawKqBedCanopy(c:Pen,shape:KqCanopyLayout,readBud:(i:number)=>CanvasImageSource|undefined){
 const {base,branches,late}=shape;
 if(shape.stake){
  const {foot,top}=shape.stake;
  stroke(c,foot.x+2,foot.y,top.x+2,top.y,8.5,"#5e4d32");
  stroke(c,foot.x-1,foot.y,top.x-1,top.y,5.5,"#c0a266");
  for(let y=foot.y-24;y>top.y;y-=35)stroke(c,foot.x-4,y,foot.x+4,y-.6,1.8,"#786741");
 }
 const gradient=c.createLinearGradient(base.x-5,0,base.x+12,0);
 gradient.addColorStop(0,"#354522");gradient.addColorStop(.32,"#799552");gradient.addColorStop(.61,"#9db764");gradient.addColorStop(1,"#455235");
 for(let j=0;j<shape.stem.length-1;j++){
  const a=shape.stem[j],b=shape.stem[j+1],w=shape.diameter*(1-.64*j/shape.stem.length);
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=gradient;c.lineWidth=w;c.stroke();
  stroke(c,a.x-w*.24,a.y,b.x-w*.24,b.y,w*.18,"#c5d18478");
 }
 for(const b of branches){
  c.beginPath();c.moveTo(b.begin.x,b.begin.y);c.quadraticCurveTo(mix(b.begin.x,b.end.x,.42),mix(b.begin.y,b.end.y,.56)-Math.min(3,Math.abs(b.end.y-b.begin.y)*.13),b.end.x,b.end.y);
  c.strokeStyle="#4a6638";c.lineWidth=b.thickness;c.stroke();
  c.strokeStyle="#b6ce72ad";c.lineWidth=b.thickness*.24;c.stroke();
 }
 shape.leaves.forEach((v,i)=>leafArt(c,v,late,i,Boolean(shape.targets)));
 if(shape.ties){
  const {branch,anchor}=shape.ties;
  stroke(c,branch.x,branch.y,anchor.x,anchor.y,4,"#d4cfad");
  c.beginPath();c.ellipse(anchor.x,anchor.y,6,3,.35,0,Math.PI*2);c.strokeStyle="#f1dfaa";c.lineWidth=2.2;c.stroke();
 }
 if(shape.cut){
  const p=shape.cut;
  c.beginPath();c.ellipse(p.x,p.y,3.8,2.1,-.33,0,Math.PI*2);c.fillStyle="#e1c68b";c.fill();
  c.strokeStyle="#655731";c.lineWidth=1.1;c.stroke();
 }
 for(const b of shape.buds){
  c.save();c.translate(b.point.x,b.point.y);c.rotate(b.angle);
  b.layers.forEach(({opacity,scale},i)=>{
   if(opacity<.003)return;
   const img=readBud(i), z=b.size*scale;
   c.globalAlpha=opacity;
   if(img)c.drawImage(img,-z*.47,-z*.95,z*.94,z*1.18);
   else for(let j=0;j<21;j++){
    const d=j/21,x=sin(j*3.48)*(1-d)*z*.275,y=-d*z*.72;
    const g=c.createRadialGradient(x-.05*z,y-.045*z,0,x,y,z*.17);
    g.addColorStop(0,i===3?"#d0b160":"#dbde8b");g.addColorStop(.63,i>=2?"#728244":"#829341");g.addColorStop(1,"#33482a");
    c.beginPath();c.ellipse(x,y,z*.105,z*.13,j*.9,0,2*PI);c.fillStyle=g;c.fill();
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-z*.10,y-z*.15,x+z*.04,y-z*.19);c.strokeStyle=i>1?"#b97d4a":"#f2dfb6";c.lineWidth=.56;c.stroke();
   }
  });
  c.restore();
 }
}
