import {createKqEcosystemRenderer} from "../../../src/components/placard/kq-bed-ecosystem-render";
import atlasUrl from "./atlas.png?inline";

// Private storyboard: recorded illustrations as textures on the real 2D cutaway.
// These units locate marks in the illustration, not on a real plant.
const labels=["Départs","Feuilles","Allongement","Quatre tiges"];
const crops=[[8,181],[635,181],[8,749],[635,749]];
const segments=[
 {name:"Extérieure gauche",side:-1, mask:[[0,65],[185,65],[205,152],[257,265],[0,295]],points:[[181,284],[146,239]],joins:[[200,307],[165,259]]},
 {name:"Intérieure gauche",side:-1, mask:[[172,18],[355,18],[354,330],[230,312],[190,179]],points:[[307,251],[280,205]],joins:[[325,281],[290,231]]},
 {name:"Intérieure droite",side:1, mask:[[360,16],[525,16],[513,191],[452,318],[360,334]],points:[[409,246],[430,200]],joins:[[389,275],[419,222]]},
 {name:"Extérieure droite",side:1, mask:[[510,73],[720,73],[720,316],[442,304],[492,202]],points:[[541,279],[576,227]],joins:[[519,303],[556,254]]},
];
const scene={seed:42,moisture:.54,roots:.81,branches:.61,mulch:"straw",decay:.15,worms:2,springtails:2,woodlice:1,fungi:.45};
const renderer=createKqEcosystemRenderer(()=>paint());
const canvas=document.querySelector("canvas"),ctx=canvas.getContext("2d");
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const atlas=new Image(), art=[];
let stage=0,mode=false,pick="",cuts={},frame=0,lastPaint=0,t0=performance.now(),layout;
let detach=null;
const transitions=new Map();
const grafts=[];
const maxReading=7;
let trellisMode=false,chosenChild="",angles={},drag=null;
const trellis=document.querySelector("#trellis"),child=document.querySelector("#child"),angleInput=document.querySelector("#angle");
const originTips=[[[-33,-18],[32,-23]],[[-60,-43],[65,-51]],[[-94,-126],[91,-138]],[[-105,-212],[103,-229]]];
const buttons=labels.map((label,i)=>{
 const b=document.createElement("button");b.type="button";b.textContent=label;b.dataset.stage=String(i);
 document.querySelector(".timeline").append(b);b.addEventListener("click",()=>choose(i));return b;
});
const modeButton=document.querySelector("#mode"),next=document.querySelector("#next"),select=document.querySelector("select"),confirm=document.querySelector("#confirm"),status=document.querySelector("#status");
for(const [a,part] of segments.entries())for(let j=0;j<2;j++){
 const opt=document.createElement("option");opt.value=a+":"+j;opt.textContent=part.name+" · "+(j===0?"section basse":"section haute");select.append(opt);
}
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function path(c,points){c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();}
function cropAt(x,y){
 const c=document.createElement("canvas");c.width=720;c.height=581;
 const brush=c.getContext("2d",{willReadFrequently:true});
 brush.drawImage(atlas,x,y,610,445,0,55,720,526);
 // Matte the olive backdrop during composition. Cached once per pose.
 const data=brush.getImageData(0,0,c.width,c.height);
 for(let i=0;i<data.data.length;i+=4){
  const [r,g,b]=[data.data[i],data.data[i+1],data.data[i+2]];
  const opacity=clamp((Math.max(g-42,(g-b)-14)-2)/20,0,1);
  data.data[i+3]=Math.round(data.data[i+3]*opacity);
 }
 brush.putImageData(data,0,0);return c;
}
// Two ascending silhouettes taken from the SAME approved atlas, registered
// on the source junction before they are instanced on a retained junction.
const originY=[345,335,327,327],scales=[.5,.49,.35,.30,.39,.47,.54];
function graftFrom(pose){
 const c=document.createElement("canvas");c.width=360;c.height=340;
 const b=c.getContext("2d");const y=originY[pose];
 b.translate(-(359-180),-(y-322));
 b.beginPath();
 path(b,[[178,65],[540,65],[537,147],[524,186],[487,219],[429,266],
  [390,y-18],[373,y+5],[344,y+5],[325,y-18],[286,266],[236,222],[198,182],[177,145]]);
 b.clip();b.drawImage(art[pose],0,0);
 return [-1,1].map(side=>{
  const wing=document.createElement("canvas");wing.width=360;wing.height=340;
  const cut=wing.getContext("2d");cut.beginPath();cut.rect(side<0?0:180,0,180,340);cut.clip();
  cut.drawImage(c,0,0);return wing;
 });
}
function cutMask(c,index){path(c,segments[index].mask);}
function sectionOutline(c,index,level){
 const p=segments[index], [x,y]=p.points[level];
 c.rect(0,0,720,y);
 if(index===1&&level===0)path(c,[[236,y-1],[286,y-1],[287,y+9],[233,y+14]]);
}
function fragment(c,index,level){
 c.save();c.beginPath();cutMask(c,index);c.clip();c.beginPath();sectionOutline(c,index,level);c.clip();
 c.drawImage(art[3],0,0);c.restore();
}
function croppedCanopy(c){
 const mask=Object.entries(cuts);
 if(!mask.length){c.drawImage(art[stage],0,0);return;}
 const composited=document.createElement("canvas");composited.width=720;composited.height=581;
 const layer=composited.getContext("2d");
 layer.drawImage(art[3],0,0);layer.globalCompositeOperation="destination-out";
 for(const [index,cut] of mask){
  layer.save();layer.beginPath();cutMask(layer,Number(index));layer.clip();
  layer.beginPath();sectionOutline(layer,Number(index),cut.level);layer.fill();layer.restore();
 }
 c.drawImage(composited,0,0);
}
function scar(c,index,cut){
 const [x,y]=segments[index].points[cut.level];
 c.beginPath();c.ellipse(x,y,3.55,2.1,-.22,0,Math.PI*2);c.fillStyle="#b7a56c";c.fill();
}
function regrowthPlacement(index,cut,reading,wing){
 const part=segments[index],q=part.points[cut.level],j=part.joins[cut.level];
 const key=index+":"+wing;
 const baseAngle=Math.atan2(q[0]-j[0],j[1]-q[1])*.62;
 const angle=baseAngle+(drag?.key===key?drag.angle:angles[key]??0),scale=scales[reading]*(wing===1?.93:1);
 const [x,y]=originTips[Math.min(3,reading)][wing],cs=Math.cos(angle),sn=Math.sin(angle);
 return {key,index,wing,j,angle,scale,tip:[j[0]+scale*(x*cs-y*sn),j[1]+scale*(x*sn+y*cs)]};
}
function handles(){
 return Object.entries(cuts).flatMap(([index,cut])=>cut.readings>=4
  ?[0,1].map(wing=>regrowthPlacement(Number(index),cut,cut.readings-1,wing)):[]);
}
function regrowth(c,index,cut,now){
 if(!cut.readings)return;
 const pose=cut.readings-1,transition=transitions.get(index);
 const p=transition&&!reduced.matches?clamp((now-transition.at)/420,0,1):1;
 const ease=p*p*(3-2*p);
 for(const wing of [0,1]){
  const place=(reading,opacity,overScale)=>{
   if(reading<0||opacity<=0)return;
   const look=regrowthPlacement(index,cut,reading,wing);
   c.save();c.translate(...look.j);c.rotate(look.angle);
   c.globalAlpha=opacity;c.scale(look.scale*overScale,look.scale*overScale);
   c.drawImage(grafts[Math.min(3,reading)][wing],-180,-322);c.restore();
  };
  if(p<1){
   const before=transition.from;
   if(before>=3&&pose>=3){
    const scale=(scales[before]+(scales[pose]-scales[before])*ease)/scales[pose];
    place(pose,1,scale);
   }else{
    place(before,1-ease,1+ease*.07);
    place(pose,ease,.9+ease*.1);
   }
  }else place(pose,1,1);
 }
 if(p===1)transitions.delete(index);
}
function compose(){
 const c=document.createElement("canvas");c.width=720;c.height=581;
 const brush=c.getContext("2d");
 croppedCanopy(brush);
 for(const [index,cut] of Object.entries(cuts))scar(brush,Number(index),cut);
 frame=c;
}
function paint(now=performance.now()){
 if(!art.length||!layout||!ctx||!frame)return;
 const {w,h,ratio,ground,plantScale,px,py}=layout;
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
 ctx.save();
 const s=w/700;
 ctx.translate(w/2-500*s,ground-125*s);ctx.scale(s,s);
 renderer.draw(ctx,scene,reduced.matches?0:(now-t0)/1000,s);ctx.restore();
 ctx.save();ctx.translate(px,py);ctx.scale(plantScale,plantScale);ctx.drawImage(frame,0,0);
 for(const [index,cut] of Object.entries(cuts))regrowth(ctx,Number(index),cut,now);
 if(transitions.size)canvas.dataset.reprise="fondu";else delete canvas.dataset.reprise;
 if(mode && stage===3){
  for(const [a,part] of segments.entries())for(const [j,p] of part.points.entries()){
   if(cuts[a])continue;
   const chosen=pick===a+":"+j;
   ctx.beginPath();ctx.arc(...p,chosen?11:7,0,Math.PI*2);ctx.fillStyle=chosen?"#f6d58f":"#245044";ctx.fill();
   ctx.lineWidth=2;ctx.strokeStyle="#f8dfa9";ctx.stroke();
   if(chosen){ctx.beginPath();ctx.moveTo(p[0]-19,p[1]-4);ctx.lineTo(p[0]+19,p[1]+4);ctx.stroke();}
  }
 }
 if(trellisMode){
  const exposed=handles();
  canvas.dataset.handles=JSON.stringify(exposed.map(({key,tip,j})=>({key,tip,j})));
  for(const h of exposed){
   const active=h.key===chosenChild;
   const [x,y]=h.tip;
   ctx.beginPath();ctx.arc(x,y,active?12:9,0,Math.PI*2);ctx.fillStyle=active?"#eac571":"#16372e";ctx.fill();
   ctx.strokeStyle="#ffe5a7";ctx.lineWidth=2;ctx.stroke();
   ctx.beginPath();ctx.arc(x,y,2.4,0,Math.PI*2);ctx.fillStyle=active?"#16372e":"#ffe5a7";ctx.fill();
  }
 }else delete canvas.dataset.handles;
 if(detach&&!reduced.matches){
  const progress=clamp((now-detach.at)/780,0,1);
  if(progress<1){
   ctx.save();ctx.translate(segments[detach.index].side*95*progress,progress*progress*145);
   ctx.globalAlpha=1-progress*.88;fragment(ctx,detach.index,detach.level);ctx.restore();
  }else{detach=null;delete canvas.dataset.departing;}
 }
 ctx.restore();
}
function size(){
 const box=canvas.getBoundingClientRect(),w=box.width,h=box.height,ratio=Math.min(devicePixelRatio,2);
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 const ground=h*.76,plantScale=Math.min(w*.93/720,(ground-8)/530);
 layout={w,h,ratio,ground,plantScale,px:(w-720*plantScale)/2,py:ground-579*plantScale};
 paint();
}
function refresh(){
 buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===stage)));
 modeButton.setAttribute("aria-pressed",String(mode));
 select.value=pick;confirm.disabled=!pick;
 document.querySelector("#cuts").hidden=!mode;
 trellis.disabled=!handles().length;
 trellis.setAttribute("aria-pressed",String(trellisMode));
 document.querySelector("#orienter").hidden=!trellisMode;
 const choices=handles();
 child.replaceChildren(new Option("Choisir un nouveau rameau",""),...choices.map(h=>new Option(segments[h.index].name+" · "+(h.wing===0?"gauche":"droite"),h.key)));
 child.value=chosenChild;
 angleInput.disabled=!chosenChild;
 angleInput.value=String(Math.round((angles[chosenChild]??0)*180/Math.PI));
 document.querySelector("main").dataset.angles=JSON.stringify(angles);
 canvas.setAttribute("aria-label",`Coupe 2D : ${labels[stage]}, ${Object.keys(cuts).length} tige(s) retaillée(s).`);
 document.querySelector("main").dataset.pose=stage;
 document.querySelector("main").dataset.cuts=JSON.stringify(cuts);
 document.querySelector("main").dataset.pick=pick;
 for(const o of select.options)if(o.value)o.disabled=Boolean(cuts[o.value.split(":")[0]]);
 compose();paint();
}
function choose(n){
 stage=n;mode=false;pick="";cuts={};trellisMode=false;drag=null;chosenChild="";angles={};detach=null;transitions.clear();delete canvas.dataset.departing;
 status.textContent=labels[n]+" · pose "+(n+1)+"/4";
 refresh();
}
function begin(){
 trellisMode=false;drag=null;
 if(mode){mode=false;pick="";status.textContent="Sélection quittée.";}
 else if(stage===3){mode=true;status.textContent="Touche un repère doré sur une des quatre tiges.";}
 else {stage=3;mode=true;status.textContent="Touche un repère doré sur une des quatre tiges.";}
 refresh();
}
modeButton.onclick=begin;
trellis.onclick=()=>{
 if(!handles().length)return;
 trellisMode=!trellisMode;mode=false;pick="";drag=null;
 status.textContent=trellisMode?"Glisse un point doré pour orienter son rameau.":"Palissage fermé.";
 refresh();
};
child.onchange=()=>{chosenChild=child.value;refresh();};
angleInput.oninput=()=>{
 if(!chosenChild)return;
 angles={...angles,[chosenChild]:Number(angleInput.value)*Math.PI/180};
 document.querySelector("main").dataset.angles=JSON.stringify(angles);
 paint();
};
next.onclick=()=>{
 if(!Object.keys(cuts).length){choose(Math.min(stage+1,3));return;}
 const at=performance.now();
 for(const [id,cut] of Object.entries(cuts)){
  if(cut.readings>=maxReading)continue;
  if(!reduced.matches)transitions.set(Number(id),{at,from:cut.readings-1});
  cuts[id]={...cut,readings:cut.readings+1};
 }
 status.textContent=handles().length?"Les nouveaux rameaux s’allongent. Tu peux les orienter avec Palisser.":"Deux départs poussent sur la tige retaillée. Les autres restent en place.";
 refresh();
};
select.onchange=()=>{pick=select.value;refresh();};
confirm.onclick=()=>{
 if(!pick||stage!==3||!mode)return;
 const [index,level]=pick.split(":").map(Number);
 if(cuts[index])return;
 cuts={...cuts,[index]:{level,readings:0}};detach=reduced.matches?null:{at:performance.now(),index,level};
 if(detach)canvas.dataset.departing="true";pick="";
 status.textContent="Section retirée. Passe au relevé suivant pour voir deux nouveaux départs.";
 refresh();
};
function pointFromEvent(e){
 const r=canvas.getBoundingClientRect();
 return [(e.clientX-r.left-layout.px)/layout.plantScale,(e.clientY-r.top-layout.py)/layout.plantScale];
}
canvas.addEventListener("pointerdown",e=>{
 if(!trellisMode||!layout||drag||(e.pointerType==="mouse"&&e.button!==0))return;
 const [x,y]=pointFromEvent(e);
 const h=handles().map(h=>({...h,d:Math.hypot(x-h.tip[0],y-h.tip[1])})).sort((a,b)=>a.d-b.d)[0];
 if(!h||h.d*layout.plantScale>=23)return;
 const value=angles[h.key]??0;
 chosenChild=h.key;drag={key:h.key,pointer:e.pointerId,j:h.j,before:value,angle:value,start:Math.atan2(x-h.j[0],h.j[1]-y)};
 canvas.setPointerCapture(e.pointerId);refresh();
});
canvas.addEventListener("pointermove",e=>{
 if(drag?.pointer!==e.pointerId||!layout)return;
 const [x,y]=pointFromEvent(e),[jx,jy]=drag.j;
 if(Math.hypot(x-jx,y-jy)<8)return;
 const delta=Math.atan2(x-jx,jy-y)-drag.start;
 drag.angle=clamp(drag.before+Math.atan2(Math.sin(delta),Math.cos(delta)),-1.05,1.05);
 paint();
});
function endDrag(e,cancel=false){
 if(drag?.pointer!==e.pointerId)return false;
 const {key,angle}=drag;
 drag=null;
 if(!cancel){angles={...angles,[key]:angle};status.textContent="Rameau palissé. Le point d’attache et les autres tiges restent en place.";}
 refresh();return true;
}
canvas.addEventListener("pointercancel",e=>endDrag(e,true));
canvas.addEventListener("lostpointercapture",e=>endDrag(e,true));
canvas.addEventListener("pointerup",e=>{
 if(endDrag(e)||!mode||!layout)return;
 const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left-layout.px)/layout.plantScale,y=(e.clientY-rect.top-layout.py)/layout.plantScale;
 const found=segments.flatMap((part,a)=>cuts[a]?[]:part.points.map((p,j)=>({id:a+":"+j,d:Math.hypot(x-p[0],y-p[1])}))).sort((a,b)=>a.d-b.d)[0];
 if(found&&found.d*layout.plantScale<22){pick=found.id;status.textContent="Section en surbrillance. Confirme pour la retirer.";refresh();}
});
document.querySelector("#reset").onclick=()=>choose(0);
atlas.onload=()=>{
 for(const [x,y] of crops)art.push(cropAt(x,y));
 for(let pose=0;pose<4;pose++)grafts.push(graftFrom(pose));
 new ResizeObserver(size).observe(canvas);size();refresh();
 document.querySelector("main").dataset.ready="true";
 requestAnimationFrame(function tick(t){if(!document.hidden&&!reduced.matches&&t-lastPaint>29){lastPaint=t;paint(t);}requestAnimationFrame(tick);});
};
atlas.src=atlasUrl;
