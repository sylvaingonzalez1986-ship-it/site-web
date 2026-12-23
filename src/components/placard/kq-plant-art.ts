import {parts,trunkLeaves,baseLeaves,type Point,type Branch,type Study} from "./kq-four-study";

import {drawFoot, drawShoot, drawAxil} from "./kq-plant-habit-art";
import {natural} from "./kq-plant-habit";
import {createFanPainter} from "./kq-plant-fans";
import {nodalAttachments,nodalValue} from "./kq-plant-nodal";
import {naturalFloralLayout} from "./kq-plant-floral-layout";
import {paintFlowerStigmas,paintNodalStigmas,paintSpike} from "./kq-plant-spikes";
import type {KqLeafPattern} from "@/lib/kq-bed-leaf-pattern";

type Pen=CanvasRenderingContext2D;
type Layer={art:HTMLCanvasElement;gold:HTMLCanvasElement};
export function branchCode(key:string){
 if(key==="base")return "Pied";
 const [axis,...steps]=key.split(":");
 return (Number(axis)+1)+steps.map(s=>["G","D","G²","D²"][Number(s)]).join("");
}

// Registration, detached leaves and branch transforms are shared by the live
// crop and the standalone study. Keep the 2D layers local to this atlas.
export function createPlantArt(atlas:HTMLImageElement|undefined,flowers:readonly (HTMLImageElement|undefined)[]=[]){
 const paintFan=createFanPainter();
 const frame=document.createElement("canvas"),pieces:Layer[]=[],leaves:Layer[][]=[],fans:Layer[]=[];
 const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(v,b));
 const art=atlas?[[8,181],[635,181],[8,749],[635,749]].map(([x,y])=>cropAt(atlas,x,y)):[];
function path(c:Pen,points:Point[]){c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();}
function cropAt(source:HTMLImageElement,x:number,y:number){
 const c=document.createElement("canvas");c.width=720;c.height=581;
 const brush=c.getContext("2d",{willReadFrequently:true})!;
 brush.drawImage(source,x,y,610,445,0,55,720,526);
 // Matte the olive backdrop during composition. Cached once per pose.
 const data=brush.getImageData(0,0,c.width,c.height);
 for(let i=0;i<data.data.length;i+=4){
  const g=data.data[i+1],b=data.data[i+2];
  const opacity=clamp((Math.max(g-42,(g-b)-14)-2)/20,0,1);
  data.data[i+3]=Math.round(data.data[i+3]*opacity);
 }
 brush.putImageData(data,0,0);return c;
}
// Extract each original stem once. Descendants reuse the two inner illustrations,
// with the same local registration for drawing, cutting, dragging and hit tests.
function compose(){
 frame.width=720;frame.height=581;
 const base=frame.getContext("2d")!;base.drawImage(art[3],0,0);
 base.globalCompositeOperation="destination-out";
 for(const part of parts){
  const piece=document.createElement("canvas");piece.width=720;piece.height=350;
  const c=piece.getContext("2d")!;
  c.beginPath();path(c,part.mask);c.clip();c.drawImage(art[3],0,0);
  base.beginPath();path(base,part.mask);base.fill();
  // Separate leaves before slicing the stem. A blade can cross the cut
  // line even when its attachment is below it.
  leaves.push(extract(piece,part.leaves));
  // Restore stem segments hidden behind the foreground fans in the atlas.
  if(part===parts[0])bridge(c,[[192,292],[211,315],[236,331]]);
  if(part===parts[3])bridge(c,[[489,331],[514,315],[538,290]]);
  pieces.push({art:piece,gold:tint(piece)});
 }
 fans.push(...extract(frame,trunkLeaves));
 // Continue the printed trunk behind the centre fan with its own texture.
 base.globalCompositeOperation="destination-over";
 base.drawImage(art[3],349,394,22,32,349,420,22,100);
}
function bridge(c:Pen,points:Point[]){
 c.save();c.globalCompositeOperation="destination-over";c.lineCap="round";
 c.beginPath();c.moveTo(...points[0]);c.quadraticCurveTo(...points[1],...points[2]);
 c.lineWidth=3;c.strokeStyle="#86962a";c.stroke();
 c.lineWidth=6;c.strokeStyle="#273514";c.stroke();c.restore();
}
function extract(source:HTMLCanvasElement,blades:{mask:Point[]}[]){
 const c=source.getContext("2d")!;c.save();c.globalCompositeOperation="destination-out";
 const layers=blades.map(({mask})=>{
  const leaf=document.createElement("canvas");
  leaf.width=source.width;leaf.height=source.height;
  const brush=leaf.getContext("2d")!;
  brush.beginPath();path(brush,mask);brush.clip();brush.drawImage(source,0,0);
  c.beginPath();path(c,mask);c.fill();
  return {art:leaf,gold:tint(leaf)};
 });
 c.restore();return layers;
}
function tint(source:HTMLCanvasElement){
 const layer=document.createElement("canvas");
 layer.width=source.width;layer.height=source.height;
 const brush=layer.getContext("2d")!;
 brush.drawImage(source,0,0);brush.globalCompositeOperation="source-atop";
 brush.fillStyle="#ffb02dcc";brush.fillRect(0,0,layer.width,layer.height);
 return layer;
}
function drawBranch(ctx:Pen,b:Branch,pick:string,removed=false,whole=false,look?:KqLeafPattern){
 const part=parts[b.index],piece=pieces[b.index].art;
 // Only section targets use “:”. A leaf such as 0@2 has no cut level.
 const level=whole?null:pick===b.key+":0"?0:pick===b.key+":1"?1:null;
 ctx.save();ctx.translate(...b.j);ctx.rotate(b.angle);ctx.scale(b.scale,b.scale);
 ctx.translate(-part.base[0],-part.base[1]);
 if(b.cut){
  const [x,y]=part.points[b.cut.level];
  const start=removed?0:y,end=removed?y:piece.height;
  ctx.drawImage(piece,0,start,720,end-start,0,start,720,end-start);
  if(!removed){
   ctx.beginPath();ctx.ellipse(x,y,3.55,2.1,-.22,0,Math.PI*2);ctx.fillStyle="#e1bd7b";ctx.fill();
  }
 }else{
  ctx.drawImage(whole?pieces[b.index].gold:piece,0,0);
  if(level!==null){
   const y=part.points[level][1];
   ctx.drawImage(pieces[b.index].gold,0,0,720,y,0,0,720,y);
  }
 }
 if(removed){
  for(const i of b.severed)ctx.drawImage(leaves[b.index][i].art,0,0);
 }else for(const leaf of b.leaves){
  const selected=whole||leaf.id===pick||level!==null&&part.leaves[leaf.index].tier>level;
  const layer=leaves[b.index][leaf.index];
  if(selected)ctx.drawImage(layer.gold,0,0);
  else{
   const blade=part.leaves[leaf.index];
   const age=b.key.includes(":")?.23:[.84,.63,.36][blade.tier];
   paintFan(ctx,layer.art,blade.mask,look,age);
  }
 }
 ctx.restore();
}

 if(atlas)compose();
 const textures=new Map<string,HTMLCanvasElement>();
 function draw(ctx:Pen,state:Study,list:Branch[],pick="",thin="",look?:KqLeafPattern){
  if(natural(state))drawFoot(ctx,state,pick,look);
  else ctx.drawImage(frame,0,0);
  if(!natural(state))for(const l of baseLeaves(state)){
   const layer=fans[l.index];
   if(l.id===pick)ctx.drawImage(layer.gold,0,0);
   else paintFan(ctx,layer.art,l.mask,look,[1,.89,.73][l.index],l.index);
  }
  for(const b of list){
   const lower=pick.endsWith(":0")?pick.slice(0,-2):"";
   const upperLoss=lower&&list.find(branch=>branch.key===lower)?.nodes.some(n=>n.level===1&&(n.childKey===b.key||b.key.startsWith(n.childKey+":")));
   const whole=!!upperLoss||!!thin&&(b.key===thin||b.key.startsWith(thin+":"));
   if(b.pose)drawShoot(ctx,b,pick,whole,look);
   else drawBranch(ctx,b,pick,false,whole,look);
   for(const node of b.nodes){
    ctx.save();ctx.beginPath();ctx.moveTo(...b.joins[node.level]);ctx.lineTo(...node.p);
    ctx.strokeStyle=node.status==="removed"?"#d1a353":"#7e993a";
    ctx.lineWidth=4*b.scale;ctx.lineCap="round";ctx.stroke();ctx.restore();
    if(node.status==="removed")continue;
    if(b.pose){
     drawAxil(ctx,b,node,whole||(pick===b.key+":0"&&node.level===1));continue;
    }
    ctx.save();ctx.translate(...node.p);ctx.rotate(b.angle+node.side*.52);
    ctx.scale(b.scale,b.scale);
    // Stipule remains visible at the axil as the lateral grows.
    const size=node.status==="waking"?9+node.wake*9:node.status==="growing"?4:8;
    ctx.beginPath();ctx.moveTo(-2,2);ctx.quadraticCurveTo(-5,-3,1,-size);
    ctx.quadraticCurveTo(5,-3,2,2);ctx.closePath();
    ctx.fillStyle=node.status==="waking"?"#ffe484":"#afc948";ctx.strokeStyle="#233814";ctx.lineWidth=1.6;ctx.fill();ctx.stroke();
    ctx.restore();
   }
   function flower(p:Point,angle:number,amount:number,induction:number,relative:number,variant:number){
    const key=b.index+"-"+(b.key.length%4)+"-"+variant+"-"+(amount>.62);
    ctx.save();ctx.translate(...p);ctx.rotate(angle);
    ctx.scale(relative*b.scale,relative*b.scale);
    if(amount<.17){
     const mark=Math.max(induction,amount/.17);
     if(b.pose)paintNodalStigmas(ctx,mark,b.index+variant);
     else paintFlowerStigmas(ctx,mark,b.index+variant);
    }else if(!paintSpike(ctx,flowers,amount,3*b.index+variant+1,look)){
     if(!textures.has(key))textures.set(key,cluster(key,amount>.62));
     const scale=.34+.66*Math.sqrt(amount);
     ctx.scale(scale,scale);ctx.drawImage(textures.get(key)!,-38,-66,76,74);
    }
    ctx.restore();
   }
   if(b.pose&&state.nodalFloral){
    // Individual clusters render the recorded state, not the apex's aggregate.
    for(const site of nodalAttachments(b)){
     const value=nodalValue(state,site.id);
     if(!value.induction)continue;
     const relative=.43+.19*value.bloom;
     flower(site.point,site.angle,value.bloom,value.induction,relative,10+site.tier*2+Number(site.side===1));
    }
    if(!b.cut&&b.bloom>=.17)flower(b.tip,b.pose.heading,b.bloom,b.induction,.22+.52*b.bloom,0);
   }else if(b.pose){
    for(const stamp of naturalFloralLayout(b))flower(stamp.point,stamp.angle,stamp.amount,stamp.induction,stamp.relative,stamp.variant);
   }else if((b.bloom||b.induction)&&!b.cut){
    const [x,y]=b.points[1];
    const tilt=Math.atan2(b.tip[0]-x,y-b.tip[1]);
    flower(b.tip,tilt*.72+b.angle*.28,b.bloom,b.induction,1,0);
   }
   for(const node of b.nodes){
    if((node.floret||node.floretInduction)&&node.status==="dormant")flower(node.p,b.angle+node.side*.65,node.floret,node.floretInduction,.52,node.side);
   }
  }
 }
 return {art,draw,drawBranch};
}

// Each spike is built from short alternating laterals. Each bract carries
// its own pair of stigmas. Seeded variation keeps them still across redraws.
function cluster(key:string,mature:boolean){
 let seed=23;
 for(const c of key)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const art=document.createElement("canvas");art.width=228;art.height=222;
 const c=art.getContext("2d")!;c.scale(3,3);c.translate(38,66);c.lineCap="round";
 const height=29+random()*8;
 const ink="#273f22";
 function line(x:number,y:number,u:number,v:number,width:number,color:string){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=color;c.stroke();
 }
 line(0,4,0,-height,5,ink);line(0,4,0,-height,2.4,"#9eac53");
 const tiers=[.04,.16,.28,.45,.51,.73,1];
 for(const [i,t] of tiers.entries()){
  const side=i%2?1:-1;
  c.save();c.translate(0,-height*t);
  c.rotate(side*(t===1?.06:.32+random()*.42+(1-t)*.39));
  const h=t===1?6:t<.6?10+random()*8:7+random()*4;
  line(0,1,0,-h,3,"#799148");
  if(t<.7){
   c.save();c.rotate(side*.51);
   c.beginPath();c.moveTo(0,1);
   for(const s of [-1,1]){
    if(s===1)c.lineTo(0,-h-13);
    for(let n=0;n<6;n++){
     const j=s<0?n:5-n;
     c.lineTo(s*(j%2?2.3:4),-j*(h+9)/6);
    }
   }
   c.closePath();c.fillStyle="#698932";c.strokeStyle=ink;c.lineWidth=1.1;c.fill();c.stroke();
   line(0,0,0,-h-6,.9,"#bfd063");c.restore();
  }
  // The lower groups overlap the axis. Behind each front pair are
  // bracts whose stigmas are concealed by the neighbouring flowers.
  const count=t<.6?4:3;
  for(let n=0;n<count;n++){
   c.save();
   const flank=n%2?-1:1;
   c.translate(flank*(.6+random()*2),-n*h/(count-1));
   c.rotate(flank*(.18+random()*.84));
   const width=.77+random()*.52;
   c.scale(width,.73+random()*.43);
   c.beginPath();c.moveTo(0,2);c.bezierCurveTo(-7,1,-5,-5,0,-12);
   c.bezierCurveTo(3,-6,8,0,0,2);
   const shade=c.createLinearGradient(-5,-4,4,0);
   shade.addColorStop(0,"#cfdb7d");shade.addColorStop(.52,random()<.5?"#93a449":"#829b39");shade.addColorStop(1,"#495f24");
   c.fillStyle=shade;c.strokeStyle=ink;c.lineWidth=.77;c.fill();c.stroke();
   c.beginPath();c.moveTo(-.3,1);c.quadraticCurveTo(-2.3,-4,0,-10);
   c.strokeStyle="#dce59e";c.lineWidth=.7;c.stroke();
   for(let j=0;j<5;j++){
    c.fillStyle="#f1f8be9f";c.fillRect(random()*4-2,-random()*5-1,.69,.69);
   }
   if(n>=count-2){
    const color=mature&&random()<.64?"#f6ac67":"#ffedbd";
    for(const s of [-1,1]){
     c.beginPath();c.moveTo(0,-10);c.bezierCurveTo(s,-13,s*4,-12-random()*3,s*(2+random()*3),-13-random()*3);
     c.strokeStyle=color;c.lineWidth=.89;c.stroke();
    }
   }
   c.restore();
  }
  c.restore();
 }
 return art;
}
