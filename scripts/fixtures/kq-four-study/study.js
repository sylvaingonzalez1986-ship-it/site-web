import {createKqEcosystemRenderer} from "../../../src/components/placard/kq-bed-ecosystem-render";
import atlasUrl from "./atlas.png?inline";

// Private storyboard: recorded illustrations as textures on the real 2D cutaway.
// These units locate marks in the illustration, not on a real plant.
const labels=["Départs","Feuilles","Allongement","Quatre tiges"];
const crops=[[8,181],[635,181],[8,749],[635,749]];
import {advance,branches,initialStudy,lastReading,maxAngle,parts,recover,section} from "../../../src/components/placard/kq-four-study";
const storageKey="kq.four-study.v1";
const main=document.querySelector("main"),notice=document.querySelector("small");
let state=initialStudy();
function unavailable(){notice.textContent="Stockage indisponible. Cet essai reste en mémoire jusqu’à la fermeture.";}
function save(){
 try {localStorage.setItem(storageKey,JSON.stringify({version:1,...state}));}
 catch {unavailable();}
}
try {state=recover(localStorage.getItem(storageKey));} catch {unavailable();}
const scene={seed:42,moisture:.54,roots:.81,branches:.61,mulch:"straw",decay:.15,worms:2,springtails:2,woodlice:1,fungi:.45};
const renderer=createKqEcosystemRenderer(()=>paint());
const canvas=document.querySelector("canvas"),ctx=canvas.getContext("2d");
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const atlas=new Image(), art=[];
let mode=false,pick="",frame,lastPaint=0,t0=performance.now(),layout;
let detach=null,tween=null,trellisMode=false,chosenChild="",drag=null;
const pieces=[];
const trellis=document.querySelector("#trellis"),child=document.querySelector("#child"),angleInput=document.querySelector("#angle");
const buttons=labels.map((label,i)=>{
 const b=document.createElement("button");b.type="button";b.textContent=label;b.dataset.stage=String(i);
 document.querySelector(".timeline").append(b);b.addEventListener("click",()=>choose(i));return b;
});
const modeButton=document.querySelector("#mode"),next=document.querySelector("#next"),select=document.querySelector("select"),confirm=document.querySelector("#confirm"),status=document.querySelector("#status");
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function path(c,points){c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();}
function cropAt(x,y){
 const c=document.createElement("canvas");c.width=720;c.height=581;
 const brush=c.getContext("2d",{willReadFrequently:true});
 brush.drawImage(atlas,x,y,610,445,0,55,720,526);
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
 frame=document.createElement("canvas");frame.width=720;frame.height=581;
 const base=frame.getContext("2d");base.drawImage(art[3],0,0);
 base.globalCompositeOperation="destination-out";
 for(const part of parts){
  const piece=document.createElement("canvas");piece.width=720;piece.height=350;
  const c=piece.getContext("2d");
  c.beginPath();path(c,part.mask);c.clip();c.drawImage(art[3],0,0);
  base.beginPath();path(base,part.mask);base.fill();
  pieces.push(piece);
 }
}
function drawBranch(b,removed=false){
 const part=parts[b.index],piece=pieces[b.index];
 ctx.save();ctx.translate(...b.j);ctx.rotate(b.angle);ctx.scale(b.scale,b.scale);
 ctx.translate(-part.base[0],-part.base[1]);
 if(b.cut){
  const [x,y]=part.points[b.cut.level];
  const start=removed?0:y,end=removed?y:piece.height;
  ctx.drawImage(piece,0,start,720,end-start,0,start,720,end-start);
  if(!removed){
   ctx.beginPath();ctx.ellipse(x,y,3.55,2.1,-.22,0,Math.PI*2);ctx.fillStyle="#e1bd7b";ctx.fill();
  }
 }else ctx.drawImage(piece,0,0);
 ctx.restore();
}
function targets(list){
 return list.filter(b=>b.ready&&!b.cut).flatMap(b=>b.points.map((p,i)=>({id:b.key+":"+i,p})));
}
function marker([x,y],active,cut){
 const r=(active?7:4.5)/layout.plantScale;
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
 ctx.fillStyle=active?"#ffc358":"#16372e";ctx.fill();
 ctx.strokeStyle="#ffe5a7";ctx.lineWidth=1.5/layout.plantScale;ctx.stroke();
 if(active&&cut){
  ctx.beginPath();ctx.moveTo(x-r*1.6,y-r*.3);ctx.lineTo(x+r*1.6,y+r*.3);
  ctx.strokeStyle="#ffcc78";ctx.stroke();
 }else if(!cut){
  ctx.beginPath();ctx.arc(x,y,r*.33,0,Math.PI*2);ctx.fillStyle=active?"#16372e":"#ffe5a7";ctx.fill();
 }
}
// A growing tip is drawn at a fractional age. Only the settled geometry is
// actionable, including when a touch starts before the final animation frame.
let cutPointer=null;
function lockGestures(locked){
 modeButton.disabled=select.disabled=child.disabled=locked;
 trellis.disabled=locked||state.stage!==3;
 confirm.disabled=locked||!pick;
 angleInput.disabled=locked||!chosenChild;
 canvas.setAttribute("aria-busy",String(locked));
}
function paint(now=performance.now()){
 if(!layout||!ctx||!frame)return;
 const {w,h,ratio,ground}=layout;
 const t=tween&&!reduced.matches?clamp((now-tween.at)/450,0,1):1,ease=t*t*(3-2*t);
 const ages={};
 if(t<1){
  canvas.dataset.reprise="croissance";
  for(const [key,c] of Object.entries(tween.from.cuts)){
   ages[key]=c.readings+(state.cuts[key].readings-c.readings)*ease;
  }
 }else if(tween){
  status.textContent=tween.message;
  tween=null;delete canvas.dataset.reprise;lockGestures(false);
 }
 const list=branches(drag?{...state,angles:{...state.angles,[drag.key]:drag.angle}}:state,ages);
 // Fit long families without moving the base of the trunk. Hold the camera
 // during a gesture so the finger always works in the same coordinate system.
 let k=Math.min(w*.93/720,(ground-8)/530);
 if(state.stage===3)for(const b of list){
  const pad=64*b.scale;
  // Keep the former tip in the envelope when the fragment departs.
  for(const [x,y] of [b.j,b.extent]){
   k=Math.min(k,(w/2-9)/(Math.abs(x-360)+pad),(ground-10)/(Math.max(0,579-y)+pad));
   if(y>579)k=Math.min(k,(h-ground-10)/(y-579+pad));
  }
 }
 if(!drag||!layout.plantScale){
  layout.plantScale=k;layout.px=w/2-360*k;layout.py=ground-579*k;
  canvas.dataset.camera=JSON.stringify([layout.px,layout.py,k]);
 }
 const {px,py,plantScale}=layout;
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
 ctx.save();
 const s=w/700;
 ctx.translate(w/2-500*s,ground-125*s);ctx.scale(s,s);
 renderer.draw(ctx,scene,reduced.matches?0:(now-t0)/1000,s);ctx.restore();
 ctx.save();ctx.translate(px,py);ctx.scale(plantScale,plantScale);
 function draw(stage){
  if(stage!==3){ctx.drawImage(art[stage],0,0);return;}
  ctx.drawImage(frame,0,0);
  for(const b of list)drawBranch(b);
 }
 if(tween&&tween.from.stage!==state.stage){
  ctx.globalAlpha=1-ease;draw(tween.from.stage);ctx.globalAlpha=ease;
 }
 draw(state.stage);ctx.globalAlpha=1;
 if(mode&&!tween){
  const marks=targets(list);
  canvas.dataset.targets=JSON.stringify(marks);
  for(const {id,p} of marks)if(id!==pick)marker(p,false,true);
  const selected=marks.find(m=>m.id===pick);
  if(selected)marker(selected.p,true,true);
 }else delete canvas.dataset.targets;
 if(trellisMode&&!tween){
  const exposed=list.filter(b=>b.ready);
  canvas.dataset.handles=JSON.stringify(exposed.map(({key,tip,j})=>({key,tip,j})));
  for(const h of exposed)marker(h.tip,h.key===chosenChild,false);
 }else delete canvas.dataset.handles;
 if(detach){
  const p=reduced.matches?1:clamp((now-detach.at)/780,0,1);
  if(p<1){
   ctx.save();ctx.translate((detach.b.index<2?-1:1)*95*p,145*p*p);
   ctx.globalAlpha=1-p*.88;drawBranch(detach.b,true);ctx.restore();
  }else{detach=null;delete canvas.dataset.departing;}
 }
 ctx.restore();
}
function size(){
 const {width:w,height:h}=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,2);
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 layout={w,h,ratio,ground:h*.76};paint();
}
function handles(){return state.stage===3?branches(state).filter(b=>b.ready):[];}
function showAngle(){
 const value=Math.round((state.angles[chosenChild]??0)*180/Math.PI);
 angleInput.value=String(value);
 document.querySelector("output").value=value+"°";
 main.dataset.angles=JSON.stringify(state.angles);
}
function label(b){
 const [axis,...steps]=b.key.split(":");
 return (Number(axis)+1)+steps.map(s=>s==="0"?"G":"D").join("")+" · "+b.name;
}
function refresh(){
 buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===state.stage)));
 modeButton.setAttribute("aria-pressed",String(mode));
 const choices=handles();
 const options=choices.flatMap(b=>[0,1].map(i=>{
  const option=new Option((i?"Haute ":"Basse ")+label(b),b.key+":"+i);
  option.disabled=!!b.cut;return option;
 }));
 select.replaceChildren(new Option("Choisir une tige",""),...options);
 select.value=pick;
 document.querySelector("#cuts").hidden=!mode;

 trellis.setAttribute("aria-pressed",String(trellisMode));
 document.querySelector("#orienter").hidden=!trellisMode;
 child.replaceChildren(new Option("Choisir une tige",""),...choices.map(h=>new Option(label(h),h.key)));
 child.value=chosenChild;
 lockGestures(!!tween);
 showAngle();
 const count=Object.keys(state.cuts).length;
 canvas.setAttribute("aria-label",`Coupe 2D · ${labels[state.stage]} · ${count} coupe(s) enregistrée(s).`);
 main.dataset.pose=state.stage;main.dataset.cuts=JSON.stringify(state.cuts);main.dataset.pick=pick;
 paint();
}
function change(updated){
 drag=null;cutPointer=null;
 if(!reduced.matches){
  tween={from:state,at:performance.now(),message:status.textContent};
  status.textContent="Dessin en cours… Les gestes reprennent dès que les tiges sont en place.";
 }
 state=updated;save();refresh();
}
function choose(n){
 mode=false;pick="";trellisMode=false;drag=null;chosenChild="";detach=null;delete canvas.dataset.departing;
 status.textContent=n<3&&Object.keys(state.cuts).length?"Vue initiale. Retrouve tes coupes dans « Quatre tiges ».":labels[n]+" · pose "+(n+1)+"/4";
 change({...state,stage:n});
}
modeButton.onclick=()=>{
 trellisMode=false;drag=null;pick="";mode=!mode;
 status.textContent=mode?"Choisis une section sur la plante ou dans la liste.":"Sélection quittée.";
 if(state.stage!==3)change({...state,stage:3});else refresh();
};
trellis.onclick=()=>{
 if(!handles().length)return;
 trellisMode=!trellisMode;mode=false;pick="";drag=null;
 status.textContent=trellisMode?"Glisse un point ou règle son angle. Tiges 1 à 4 de gauche à droite. G = gauche, D = droite.":"Palissage fermé.";
 refresh();
};
child.onchange=()=>{chosenChild=child.value;refresh();};
function rotate(key,angle){
 state={...state,angles:{...state.angles,[key]:angle}};save();showAngle();paint();
}
angleInput.oninput=()=>{if(chosenChild)rotate(chosenChild,Number(angleInput.value)*Math.PI/180);};
next.onclick=()=>{
 if(state.stage<3){choose(state.stage+1);return;}
 const growing=Object.values(state.cuts).filter(c=>c.readings<lastReading);
 if(!growing.length){status.textContent="Croissance terminée. Choisis une tige à tailler ou à palisser.";return;}
 const updated=advance(state);
 status.textContent=branches(updated).some(b=>b.ready&&!b.cut&&b.key.includes(":"))
  ?"Tu peux retailler ou palisser les rameaux. G = gauche, D = droite."
  :"Deux départs poussent par coupe. Dès le quatrième relevé, tu peux les retailler.";
 change(updated);
};
select.onchange=()=>{pick=select.value;refresh();};
confirm.onclick=()=>{
 if(!pick||!mode)return;
 const key=pick.slice(0,pick.lastIndexOf(":")),updated=section(state,key,Number(pick.at(-1)));
 if(updated===state)return;
 state=updated;save();tween=null;
 const b=branches(state).find(b=>b.key===key);
 detach=reduced.matches?null:{at:performance.now(),b};
 if(detach)canvas.dataset.departing="true";
 pick="";
 status.textContent="Section retirée. Passe au relevé suivant pour voir deux nouveaux départs.";
 refresh();
};
function pointFromEvent(e){
 const r=canvas.getBoundingClientRect();
 return [(e.clientX-r.left-layout.px)/layout.plantScale,(e.clientY-r.top-layout.py)/layout.plantScale];
}
canvas.addEventListener("pointerdown",e=>{
 if(tween||!layout||drag||!e.isPrimary||e.button!==0)return;
 if(mode)cutPointer=e.pointerId;
 if(!trellisMode)return;
 const [x,y]=pointFromEvent(e);
 const h=handles().map(h=>({...h,d:Math.hypot(x-h.tip[0],y-h.tip[1])})).sort((a,b)=>a.d-b.d)[0];
 if(!h||h.d*layout.plantScale>=23)return;
 const value=state.angles[h.key]??0;
 chosenChild=h.key;drag={key:h.key,pointer:e.pointerId,j:h.j,before:value,angle:value,start:Math.atan2(x-h.j[0],h.j[1]-y)};
 canvas.setPointerCapture(e.pointerId);refresh();
});
canvas.addEventListener("pointermove",e=>{
 if(drag?.pointer!==e.pointerId||!layout)return;
 const [x,y]=pointFromEvent(e),[jx,jy]=drag.j;
 if(Math.hypot(x-jx,y-jy)<8)return;
 const delta=Math.atan2(x-jx,jy-y)-drag.start;
 drag.angle=clamp(drag.before+Math.atan2(Math.sin(delta),Math.cos(delta)),-maxAngle,maxAngle);
 paint();
});
function endDrag(e,cancel=false){
 if(drag?.pointer!==e.pointerId)return false;
 const {key,angle}=drag;
 drag=null;
 if(!cancel){rotate(key,angle);status.textContent="Rameau palissé. Le point d’attache et les autres tiges restent en place.";}
 refresh();return true;
}
canvas.addEventListener("pointercancel",e=>{cutPointer=null;endDrag(e,true);});
canvas.addEventListener("lostpointercapture",e=>endDrag(e,true));
canvas.addEventListener("pointerup",e=>{
 if(endDrag(e)||tween||!mode||!layout||e.pointerId!==cutPointer)return;
 cutPointer=null;
 const [x,y]=pointFromEvent(e);
 const found=targets(branches(state)).map(({id,p})=>({id,d:Math.hypot(x-p[0],y-p[1])})).sort((a,b)=>a.d-b.d)[0];
 if(found&&found.d*layout.plantScale<22){pick=found.id;status.textContent="Section en surbrillance. Confirme pour la retirer.";refresh();}
});
document.querySelector("#reset").onclick=()=>{state=initialStudy();choose(0);};
reduced.addEventListener("change",()=>paint());
atlas.onload=()=>{
 for(const [x,y] of crops)art.push(cropAt(x,y));
 compose();
 if(Object.keys(state.cuts).length)status.textContent=state.stage===3?"Essai repris. Les coupes et orientations sont conservées.":"Retrouve tes coupes dans « Quatre tiges ».";
 new ResizeObserver(size).observe(canvas);size();refresh();
 main.dataset.ready="true";
 requestAnimationFrame(function tick(t){if(!document.hidden&&!reduced.matches&&t-lastPaint>29){lastPaint=t;paint(t);}requestAnimationFrame(tick);});
};
atlas.src=atlasUrl;
