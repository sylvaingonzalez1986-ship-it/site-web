import {createKqEcosystemRenderer} from "../../../src/components/placard/kq-bed-ecosystem-render";
import atlasUrl from "./atlas.png?inline";

// Private storyboard: recorded illustrations as textures on the real 2D cutaway.
// These units locate marks in the illustration, not on a real plant.
const labels=["Départs","Feuilles","Allongement","Quatre tiges"];
import {indicators,loss,summary,tipRows,nodeRows} from "../../../src/components/placard/kq-plant-presentation";
import {createPlantArt,branchCode} from "../../../src/components/placard/kq-plant-art";
import {advance,lampSlope,exposure,illuminate,flower,baseLeaves,branches,createHistory,defoliate,thin,orient,initialStudy,maxAngle,recover,section} from "../../../src/components/placard/kq-four-study";
const storageKey="kq.four-study.v1";
const main=document.querySelector("main"),notice=document.querySelector("small");
let state=initialStudy();
const edits=createHistory();
const foliage=document.querySelector("#foliage"),undo=document.querySelector("#undo"),redo=document.querySelector("#redo");
function unavailable(){notice.textContent="Stockage indisponible. Cet essai reste en mémoire jusqu’à la fermeture.";}
function save(){
 try {localStorage.setItem(storageKey,JSON.stringify({version:1,...state}));}
 catch {unavailable();}
}
try {state=recover(localStorage.getItem(storageKey),()=>{notice.textContent="Essai local illisible. Nouvel essai, sans effet sur ta partie.";});} catch {unavailable();}
const scene={seed:42,moisture:.54,roots:.81,branches:.61,mulch:"straw",decay:.15,worms:2,springtails:2,woodlice:1,fungi:.45};
const renderer=createKqEcosystemRenderer(()=>paint());
const canvas=document.querySelector("canvas"),ctx=canvas.getContext("2d");
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const atlas=new Image();
const gourmand=document.querySelector("#thin");
let thinMode=false,leafMode=false,mode=false,pick="",frame,lastPaint=0,t0=performance.now(),layout;
let detach=null,tween=null,trellisMode=false,chosenChild="",drag=null;

const trellis=document.querySelector("#trellis"),child=document.querySelector("#child"),angleInput=document.querySelector("#angle");
const buttons=labels.map((label,i)=>{
 const b=document.createElement("button");b.type="button";b.textContent=["Départs","Feuilles","Pousse","4 tiges"][i];b.title=label;b.dataset.stage=String(i);
 document.querySelector(".timeline").append(b);b.addEventListener("click",()=>choose(i));return b;
});
const modeButton=document.querySelector("#mode"),next=document.querySelector("#next"),select=document.querySelector("select"),confirm=document.querySelector("#confirm"),status=document.querySelector("#status");
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function path(c,points){c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();}
function leafGroups(list){
 return [...list.filter(b=>b.ready),{key:"base",leaves:baseLeaves(state)}];
}
function targets(list){
 if(thinMode)return list.filter(b=>b.key.includes(":")).map(b=>({id:b.key,p:b.tip}));
 if(leafMode)return leafGroups(list).flatMap(b=>b.leaves.map(({id,p})=>({id,p})));
 return list.filter(b=>b.canCut).flatMap(b=>b.points.map((p,i)=>({id:b.key+":"+i,p})));
}
function marker([x,y],active,cut){
 const r=(active?7:4.5)/layout.plantScale;
 ctx.beginPath();
 if(cut&&leafMode){
  ctx.moveTo(x-r,y);ctx.lineTo(x+r,y);
 }else if(cut){
  ctx.moveTo(x-r*.85,y-r*.55);ctx.lineTo(x+r*.85,y+r*.55);
 }else ctx.arc(x,y,r,0,Math.PI*2);
 if(cut){
  ctx.save();ctx.lineCap="round";
  ctx.strokeStyle="#11271c";ctx.lineWidth=6/layout.plantScale;ctx.stroke();
  ctx.strokeStyle=active?"#ffc358":"#fff3c9";ctx.lineWidth=3/layout.plantScale;ctx.stroke();
  ctx.restore();return;
 }
 ctx.fillStyle=active?"#ffc358":"#16372e";ctx.fill();
 ctx.strokeStyle="#ffe5a7";ctx.lineWidth=1.5/layout.plantScale;ctx.stroke();
 ctx.beginPath();ctx.arc(x,y,r*.33,0,Math.PI*2);ctx.fillStyle=active?"#16372e":"#ffe5a7";ctx.fill();
}
// Exposures depend on settled geometry. Recompute on intervention, never
// on the animation clock. A selected cut or leaf is still only a preview.
const lamp=document.querySelector("#lamp"),flowerButton=document.querySelector("#flower");
const mapButton=document.querySelector("#map"),readings=document.querySelector("#readings");
const impact=document.querySelector("#impact");
let lightMap=false,baseline,measured,current;
function preview(){
 if(drag)return orient(state,drag.key,drag.angle);
 if(!pick)return state;
 return thinMode?thin(state,pick):leafMode?defoliate(state,pick):section(state,pick.slice(0,-2),Number(pick.at(-1)));
}
function measure(){
 lamp.value=state.lamp;
 flowerButton.setAttribute("aria-pressed",String(state.flowering));
 mapButton.setAttribute("aria-pressed",String(lightMap));
 document.querySelector("#legend").hidden=!lightMap;
 const axils=document.querySelector("#axils");
 axils.hidden=readings.hidden=state.stage!==3;
 if(current!==state){
  baseline=exposure(state);current=state;

 }
 const candidate=preview();
 measured=candidate===state?baseline:exposure(candidate);

 impact.hidden=state.stage!==3;
 main.dataset.lamp=state.lamp;main.dataset.flowering=String(state.flowering);
 main.dataset.blooms=JSON.stringify(state.blooms);main.dataset.progress=JSON.stringify(state.progress);
 main.dataset.thinned=JSON.stringify(state.thinned);
 main.dataset.wake=JSON.stringify(state.wake);
 main.dataset.induction=JSON.stringify(state.induction);
 impact.textContent=summary(baseline,measured);
 const metrics=document.querySelector("#metrics");
 metrics.hidden=impact.hidden;
 metrics.textContent=indicators(measured);
 for(const [panel,table] of [[readings,tipRows],[axils,nodeRows]]){
 if(!panel.open)continue;
 const rows=table(baseline,measured).map(row=>{
  const tr=document.createElement("tr");
  for(const value of row){
   const cell=document.createElement(tr.children.length?"td":"th");cell.textContent=value;tr.append(cell);
  }
  return tr;
 });
 panel.querySelector("tbody").replaceChildren(...rows);
 }
}
document.querySelector("#axils").ontoggle=()=>measure();
readings.ontoggle=()=>{if(readings.open)measure();};
function lighting(updated,message){
 mode=thinMode=leafMode=trellisMode=false;drag=cutPointer=null;chosenChild=pick="";
 status.textContent=message;
 if(state.stage!==3)change({...updated,stage:3});
 else{state=edits.record(state,updated);save();refresh();}
}
lamp.onchange=()=>{
 lightMap=true;
 lighting(illuminate({...state,stage:3},lamp.value),lamp.value==="off"?"Dans le noir, croissance et floraison s’arrêtent.":"Lumière modifiée. Avance un relevé pour observer son effet.");
};
flowerButton.onclick=()=>{lightMap=false;lighting(flower({...state,stage:3},!state.flowering),state.flowering
 ?"Floraison suspendue. Les fleurs présentes sont conservées."
 :"Floraison active. Observe l’induction puis le gonflement des fleurs au fil des relevés.");};
mapButton.onclick=()=>{
 lightMap=!lightMap;
 if(state.stage===3){refresh();return;}
 lighting(state,lightMap?"La carte indique la lumière reçue par les feuilles et les pointes.":"Repères de lumière masqués.");
};
function drawLight(w,ground){
 ctx.save();
 const slope=lampSlope(state.lamp);
 if(state.lamp==="off"){
  ctx.fillStyle="#041a2888";ctx.fillRect(0,0,w,ground);
 }else{
  if(slope){
   const shade=ctx.createLinearGradient(slope>0?0:w,0,slope>0?w:0,0);
   shade.addColorStop(0,"#ffe67d45");shade.addColorStop(.55,"#081d2830");shade.addColorStop(1,"#041a2888");
   ctx.fillStyle=shade;ctx.fillRect(0,0,w,ground);
  }
  // Schematic rays use the central direction of the model's five samples.
  if(lightMap||slope){
   const glow=ctx.createLinearGradient(0,0,0,ground*.95);
   glow.addColorStop(0,"#fff5b478");glow.addColorStop(1,"#ffe28a00");ctx.fillStyle=glow;
   for(const offset of [-.26,-.12,0,.14,.27]){
    const x=w*(.5+offset-.53*slope);
    ctx.beginPath();path(ctx,[[x,0],[x+w*.016,0],[x+ground*slope+w*.055,ground],[x+ground*slope-w*.028,ground]]);
    ctx.fill();
   }
  }
 }
 ctx.restore();
}
function lightPoint({p,light,bloom}){
 ctx.save();ctx.translate(...p);ctx.scale(1/layout.plantScale,1/layout.plantScale);
 if(bloom)ctx.translate(0,12);
 ctx.fillStyle="#0c2824";ctx.strokeStyle="#fff1bc";ctx.lineWidth=1.5;
 ctx.beginPath();ctx.arc(0,0,5,0,2*Math.PI);ctx.fill();ctx.stroke();
 if(light>0){
  ctx.fillStyle="#ffcc58";ctx.beginPath();ctx.arc(0,0,4,-Math.PI/2,light>=.65?Math.PI*1.5:Math.PI/2);ctx.fill();
 }
 ctx.restore();
}
// A growing tip is drawn at a fractional age. Only the settled geometry is
// actionable, including when a touch starts before the final animation frame.
let cutPointer=null;
function lockGestures(locked){
 lamp.disabled=flowerButton.disabled=mapButton.disabled=locked;
 gourmand.disabled=modeButton.disabled=foliage.disabled=select.disabled=child.disabled=trellis.disabled=locked;
 undo.disabled=locked||!edits.canUndo;redo.disabled=locked||!edits.canRedo;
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
  for(const {key,progress} of tween.tips){
   const start=tween.start.get(key)??0;
   ages[key]=start+(progress-start)*ease;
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
 if(state.stage===3)drawLight(w,ground);
 ctx.save();ctx.translate(px,py);ctx.scale(plantScale,plantScale);
 function draw(stage){
  if(stage!==3){ctx.drawImage(frame.art[stage],0,0);return;}
  frame.draw(ctx,state,list,thinMode?"":pick,thinMode?pick:"");
 }
 if(tween&&tween.from.stage!==state.stage){
  ctx.globalAlpha=1-ease;draw(tween.from.stage);ctx.globalAlpha=ease;
 }
 draw(state.stage);ctx.globalAlpha=1;
 if(lightMap&&!tween&&state.stage===3&&measured){
  for(const point of mode||trellisMode?measured.tips:[...measured.leaves,...measured.tips])lightPoint(point);
 }
 if(mode&&!tween){
  const marks=targets(list);
  canvas.dataset.targets=JSON.stringify(marks);
  ctx.globalAlpha=pick ? .25 : 1;
  for(const {id,p} of marks)if(id!==pick)marker(p,false,true);
  ctx.globalAlpha=1;
  const selected=marks.find(m=>m.id===pick);
  if(selected)marker(selected.p,true,true);
 }else delete canvas.dataset.targets;
 if(trellisMode&&!tween){
  const exposed=list.filter(b=>b.ready);
  canvas.dataset.handles=JSON.stringify(exposed.map(({key,tip,j})=>({key,tip,j})));
  const active=exposed.find(h=>h.key===chosenChild);
  ctx.globalAlpha=active ? .38 : 1;
  for(const h of exposed)if(h!==active)marker(h.tip,false,false);
  ctx.globalAlpha=1;
  if(active){
   ctx.save();ctx.beginPath();ctx.moveTo(...active.j);ctx.lineTo(...active.tip);
   ctx.strokeStyle="#ffdb8d";ctx.lineWidth=2/plantScale;ctx.setLineDash([4/plantScale,3/plantScale]);ctx.stroke();ctx.restore();
   marker(active.j,false,false);marker(active.tip,true,false);
  }
 }else delete canvas.dataset.handles;
 if(detach){
  const p=reduced.matches?1:clamp((now-detach.at)/780,0,1);
  if(p<1){
   ctx.save();ctx.translate((detach.b.index<2?-1:1)*95*p,145*p*p);
   ctx.globalAlpha=1-p*.88;frame.drawBranch(ctx,detach.b,"",true);ctx.restore();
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
 const value=Math.round((drag?.angle??state.angles[chosenChild]??0)*180/Math.PI);
 angleInput.value=String(value);
 document.querySelector("output").value=value+"°";
 main.dataset.angles=JSON.stringify(state.angles);
 measure();
}
function code(b){return branchCode(b.key);}
function refresh(){
 buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===state.stage)));
 modeButton.setAttribute("aria-pressed",String(mode&&!leafMode&&!thinMode));
 gourmand.setAttribute("aria-pressed",String(thinMode));
 foliage.setAttribute("aria-pressed",String(leafMode));
 const choices=handles();
 const options=thinMode?branches(state).filter(b=>b.key.includes(":")).map(b=>new Option("Tige "+code(b)+(b.weak?" · faible":""),b.key)):(leafMode?leafGroups(choices):choices).flatMap(b=>leafMode
  ?b.leaves.map(l=>new Option(code(b)+" · "+l.name,l.id))
  :[0,1].map(i=>{
   const option=new Option(code(b)+(i?" · Haute":" · Basse"),b.key+":"+i);
   option.disabled=!b.canCut;return option;
  }));
 select.replaceChildren(new Option(thinMode?"Choisir le rameau":leafMode?"Choisir la feuille":"Choisir la coupe",""),...options);
 select.setAttribute("aria-label",thinMode?"Choisir le rameau":leafMode?"Choisir la feuille":"Choisir la section");
 select.value=pick;
 confirm.textContent=leafMode||thinMode?"Retirer":"Sectionner";
 document.querySelector("#cuts").hidden=!mode;
 trellis.setAttribute("aria-pressed",String(trellisMode));
 document.querySelector("#orienter").hidden=!trellisMode;
 child.replaceChildren(new Option("Choisir la tige",""),...choices.map(h=>new Option("Tige "+code(h),h.key)));
 child.value=chosenChild;
 main.dataset.removed=JSON.stringify(state.removed);
 lockGestures(!!tween);
 showAngle();
 const count=Object.keys(state.cuts).length;
 canvas.setAttribute("aria-label",`Coupe 2D · ${labels[state.stage]} · ${count} coupe(s), ${state.removed.length} feuille(s) retirée(s) à la main.`);
 main.dataset.pose=state.stage;main.dataset.cuts=JSON.stringify(state.cuts);main.dataset.pick=pick;
 paint();
}
function change(updated){
 drag=null;cutPointer=null;
 if(!reduced.matches){
  tween={from:state,at:performance.now(),message:status.textContent,
   start:new Map(branches(state).map(b=>[b.key,b.progress])),tips:branches(updated)};
  status.textContent="Dessin en cours… Les gestes reprennent dès que les tiges sont en place.";
 }
 state=edits.record(state,updated);save();refresh();
}
function choose(n){
 lightMap=false;mode=false;thinMode=leafMode=false;pick="";trellisMode=false;drag=null;chosenChild="";detach=null;delete canvas.dataset.departing;
 status.textContent=n<3?"Vue initiale. Retrouve tes interventions dans « 4 tiges ».":labels[n]+" · pose "+(n+1)+"/4";
 change({...state,stage:n});
}
function hint(){
 if(trellisMode)return "Glisse un point ou choisis la tige et règle l’angle. G = gauche, D = droite.";
 if(!mode)return "Choisis un outil. Les tiges sont numérotées de gauche à droite.";
 if(thinMode)return branches(state).some(b=>b.key.includes(":"))?"Compare les rameaux faibles et leur exposition avant de les retirer.":"Aucun rameau latéral à retirer. Palisse une tige ou taille, puis avance les relevés.";
 if(leafMode)return leafGroups(branches(state)).some(b=>b.leaves.length)
  ?"Barre horizontale ou liste pour retirer une feuille sans couper la tige."
  :"Aucune feuille disponible sur les tiges adultes.";
 return branches(state).some(b=>b.canCut)
  ?"Trait oblique ou liste pour choisir une coupe. Le sommet à retirer apparaît en or."
  :branches(state).some(b=>!b.ready)||baseline?.tips.some(t=>t.progress<1)?"Éclaire les repousses et avance les relevés pour les tailler.":"Limite de coupes atteinte pour cet essai.";
}
function tool(button){
 const open=button.getAttribute("aria-pressed")!=="true";
 trellisMode=open&&button===trellis;
 leafMode=open&&button===foliage;thinMode=open&&button===gourmand;
 mode=open&&!trellisMode;drag=null;cutPointer=null;pick="";chosenChild="";
 status.textContent=hint();
 if(state.stage!==3)change({...state,stage:3});else refresh();
}
for(const button of [modeButton,trellis,foliage,gourmand])button.onclick=()=>tool(button);
child.onchange=()=>{
 chosenChild=child.value;refresh();
 status.textContent=chosenChild?"Le trait relie l’attache au sommet. Les descendants suivent la tige.":hint();
};
function rotate(key,angle){
 const updated=orient(state,key,angle);
 if(updated!==state){
  state=edits.record(state,updated);save();lockGestures(false);
  status.textContent="Tige palissée autour de son attache, avec ses descendants.";
 }
 showAngle();paint();
}
// Preview the whole range gesture without recording each intermediate degree.
angleInput.oninput=()=>{
 if(!chosenChild||drag?.pointer!==undefined)return;
 drag={key:chosenChild,angle:Number(angleInput.value)*Math.PI/180};
 showAngle();paint();
};
angleInput.onchange=()=>{
 if(!chosenChild||!drag||drag.pointer!==undefined)return;
 drag=null;rotate(chosenChild,Number(angleInput.value)*Math.PI/180);
};
next.onclick=()=>{
 if(state.stage<3){choose(state.stage+1);return;}
 const updated=advance(state);
 if(updated===state){
  status.textContent=!baseline.factor?"Aucune lumière captée. Rétablis la lumière ou le feuillage."
   :baseline.tips.some(t=>!t.light)?"Change la lumière pour atteindre les pointes dans le noir."
   :state.flowering?"Développement terminé.":"Pointes adultes. Active la floraison ou taille une tige.";
  return;
 }
 pick="";
 const growing=exposure(updated).tips;
 const previous=new Map(baseline.tips.map(t=>[t.key,t]));
 const changed=growing.filter(t=>t.progress>(previous.get(t.key)?.progress??0)).length;
 const blooming=growing.filter(t=>t.bloom>(previous.get(t.key)?.bloom??0)||t.induction>(previous.get(t.key)?.induction??0)).length;
 status.textContent=changed||blooming
  ?"Sur "+growing.length+" pointes, "+changed+" en croissance et "+blooming+" en progression florale."
  :"Relevé enregistré. Observe les bourgeons et la récupération de la plante.";
 change(updated);
};
function chooseMark(id){
 pick=id;
 if(!pick)status.textContent=hint();
 else if(thinMode)status.textContent="Tige "+branchCode(id)+" · retrait de "+loss(state,id)+".";
 else if(leafMode){
  const b=leafGroups(handles()).find(h=>h.leaves.some(l=>l.id===id));
  const leaf=b.leaves.find(l=>l.id===id);
  status.textContent=(b.key==="base"?"Pied":"Tige "+code(b))+" · "+leaf.name+" — 1 feuille en moins. La tige reste entière.";
 }else{
  const b=handles().find(h=>h.key===pick.slice(0,-2));
  status.textContent="Tige "+code(b)+" · retrait de "+loss(state,b.key,Number(pick.at(-1)))+".";
 }
 refresh();
}
select.onchange=()=>chooseMark(select.value);
confirm.onclick=()=>{
 if(!pick||!mode)return;
 const key=pick.slice(0,-2);
 const updated=preview();
 if(updated===state)return;
 const focus=document.activeElement===confirm;
 state=edits.record(state,updated);save();tween=null;
 pick="";
 if(focus)select.focus({preventScroll:true});
 if(thinMode){status.textContent="Rameau et ramifications retirés.";refresh();return;}
 if(leafMode){
  status.textContent="Feuille retirée. La tige et son orientation sont conservées.";
  refresh();return;
 }
 const b=branches(state).find(b=>b.key===key);
 detach=reduced.matches?null:{at:performance.now(),b};
 if(detach)canvas.dataset.departing="true";
 status.textContent="Section retirée. Observe les bourgeons conservés aux prochains relevés.";
 refresh();
};
function pointFromEvent(e){
 const r=canvas.getBoundingClientRect();
 return [(e.clientX-r.left-layout.px)/layout.plantScale,(e.clientY-r.top-layout.py)/layout.plantScale];
}
// Do not arm a blade or start a drag between two nearly equidistant
// marks. Bring only the ambiguous choices to the top of the native list.
function nearest(x,y,items,menu){
 const sorted=items.map(h=>({...h,d:Math.hypot(x-h.p[0],y-h.p[1])})).sort((a,b)=>a.d-b.d);
 const first=sorted[0],scale=layout.plantScale;
 if(!first||first.d*scale>=22)return;
 const close=sorted.filter(h=>(h.d-first.d)*scale<3&&h.d*scale<22);
 if(close.length===1)return first;
 pick=chosenChild="";refresh();
 const group=document.createElement("optgroup");group.label="Repères voisins";
 for(const item of close){
  const option=Array.from(menu.options).find(o=>o.value===item.id);
  if(option)group.append(option);
 }
 menu.options[0].after(group);menu.value="";
 status.textContent=close.length+" repères voisins. Choisis dans la liste, les plus proches sont en tête.";
}
canvas.addEventListener("pointerdown",e=>{
 if(tween||!layout||drag||!e.isPrimary||e.button!==0)return;
 if(mode)cutPointer=e.pointerId;
 if(!trellisMode)return;
 const [x,y]=pointFromEvent(e);
 const h=nearest(x,y,handles().map(h=>({...h,id:h.key,p:h.tip})),child);
 if(!h)return;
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
 showAngle();paint();
});
function endDrag(e,cancel=false){
 if(drag?.pointer!==e.pointerId)return false;
 const {key,angle}=drag;
 drag=null;
 if(!cancel)rotate(key,angle);else status.textContent="Geste annulé. Orientation conservée.";
 refresh();return true;
}
document.addEventListener("keydown",e=>{
 if(e.key!=="Escape"||tween)return;
 if(drag){drag=null;status.textContent="Geste annulé. Orientation conservée.";refresh();}
 else if(mode)chooseMark("");
});
canvas.addEventListener("pointercancel",e=>{cutPointer=null;endDrag(e,true);});
canvas.addEventListener("lostpointercapture",e=>endDrag(e,true));
canvas.addEventListener("pointerup",e=>{
 if(endDrag(e)||tween||!mode||!layout||e.pointerId!==cutPointer)return;
 cutPointer=null;
 const [x,y]=pointFromEvent(e);
 const found=nearest(x,y,targets(branches(state)),select);
 if(found)chooseMark(found.id);
});
function replay(button){
 const focus=document.activeElement===button;
 state=button===undo?edits.undo(state):edits.redo(state);
 detach=drag=cutPointer=null;delete canvas.dataset.departing;
 pick="";chosenChild="";
 status.textContent=button===undo?"Intervention annulée.":"Intervention rétablie.";
 save();refresh();
 if(focus&&button.disabled)(button===undo?redo:undo).focus({preventScroll:true});
}
undo.onclick=()=>replay(undo);
redo.onclick=()=>replay(redo);
document.querySelector("#reset").onclick=()=>{
 if(edits.canUndo||edits.canRedo||state.thinned.length||Object.keys(state.wake).length||state.flowering||state.lamp!=="center"||Object.keys(state.blooms).length||state.removed.length||Object.keys(state.cuts).length||Object.keys(state.angles).length){
  if(!window.confirm("Effacer cet essai local et son historique ?"))return;
 }
 edits.clear();state=initialStudy();choose(0);
};
reduced.addEventListener("change",()=>paint());
atlas.onload=()=>{
 frame=createPlantArt(atlas);
 if(state.thinned.length||Object.keys(state.wake).length||state.flowering||state.lamp!=="center"||Object.keys(state.blooms).length||state.removed.length||Object.keys(state.cuts).length||Object.keys(state.angles).length)status.textContent=state.stage===3?"Essai local repris. Interventions conservées, historique vide.":"Retrouve tes interventions dans « 4 tiges ».";
 new ResizeObserver(size).observe(canvas);size();refresh();
 main.dataset.ready="true";
 requestAnimationFrame(function tick(t){if(!document.hidden&&!reduced.matches&&t-lastPaint>29){lastPaint=t;paint(t);}requestAnimationFrame(tick);});
};
atlas.src=atlasUrl;
