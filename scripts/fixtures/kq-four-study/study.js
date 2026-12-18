import {createKqEcosystemRenderer} from "../../../src/components/placard/kq-bed-ecosystem-render";
import atlasUrl from "./atlas.png?inline";

// Private storyboard: recorded illustrations as textures on the real 2D cutaway.
// These units locate marks in the illustration, not on a real plant.
const labels=["Départs","Feuilles","Allongement","Quatre tiges"];
const crops=[[8,181],[635,181],[8,749],[635,749]];
import {advance,lampSlope,exposure,illuminate,flower,baseLeaves,trunkLeaves,branches,createHistory,defoliate,cutImpact,orient,initialStudy,lastReading,maxAngle,parts,recover,section} from "../../../src/components/placard/kq-four-study";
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
const atlas=new Image(), art=[];
let leafMode=false,mode=false,pick="",frame,lastPaint=0,t0=performance.now(),layout;
let detach=null,tween=null,trellisMode=false,chosenChild="",drag=null;
const pieces=[],leaves=[],fans=[];
const trellis=document.querySelector("#trellis"),child=document.querySelector("#child"),angleInput=document.querySelector("#angle");
const buttons=labels.map((label,i)=>{
 const b=document.createElement("button");b.type="button";b.textContent=["Départs","Feuilles","Pousse","4 tiges"][i];b.title=label;b.dataset.stage=String(i);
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
function bridge(c,points){
 c.save();c.globalCompositeOperation="destination-over";c.lineCap="round";
 c.beginPath();c.moveTo(...points[0]);c.quadraticCurveTo(...points[1],...points[2]);
 c.lineWidth=3;c.strokeStyle="#86962a";c.stroke();
 c.lineWidth=6;c.strokeStyle="#273514";c.stroke();c.restore();
}
function extract(source,blades){
 const c=source.getContext("2d");c.save();c.globalCompositeOperation="destination-out";
 const layers=blades.map(({mask})=>{
  const leaf=document.createElement("canvas");
  leaf.width=source.width;leaf.height=source.height;
  const brush=leaf.getContext("2d");
  brush.beginPath();path(brush,mask);brush.clip();brush.drawImage(source,0,0);
  c.beginPath();path(c,mask);c.fill();
  return {art:leaf,gold:tint(leaf)};
 });
 c.restore();return layers;
}
function tint(source){
 const layer=document.createElement("canvas");
 layer.width=source.width;layer.height=source.height;
 const brush=layer.getContext("2d");
 brush.drawImage(source,0,0);brush.globalCompositeOperation="source-atop";
 brush.fillStyle="#ffb02dcc";brush.fillRect(0,0,layer.width,layer.height);
 return layer;
}
function drawBranch(b,removed=false){
 const part=parts[b.index],piece=pieces[b.index].art;
 const level=mode&&!leafMode&&pick.slice(0,-2)===b.key?Number(pick.at(-1)):null;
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
  ctx.drawImage(piece,0,0);
  if(level!==null){
   const y=part.points[level][1];
   ctx.drawImage(pieces[b.index].gold,0,0,720,y,0,0,720,y);
  }
 }
 if(removed){
  for(const i of b.severed)ctx.drawImage(leaves[b.index][i].art,0,0);
 }else for(const leaf of b.leaves){
  const selected=leaf.id===pick||level!==null&&part.leaves[leaf.index].tier>level;
  ctx.drawImage(leaves[b.index][leaf.index][selected?"gold":"art"],0,0);
 }
 ctx.restore();
}
function leafGroups(list){
 return [...list.filter(b=>b.ready),{key:"base",leaves:baseLeaves(state)}];
}
function targets(list){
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
const percent=n=>n>0&&n<.01?"< 1 %":(n>=1?100:Math.min(99,Math.round(n*100)))+" %";
const units=n=>n>0&&n<.01?"< 0,01":n.toFixed(2).replace(".",",");
function preview(){
 if(drag)return orient(state,drag.key,drag.angle);
 if(!pick)return state;
 return leafMode?defoliate(state,pick):section(state,pick.slice(0,-2),Number(pick.at(-1)));
}
function lightLabel(light){return light>=.65?"Directe":light>0?"Filtrée":"Noir";}
function measure(){
 lamp.value=state.lamp;
 flowerButton.setAttribute("aria-pressed",String(state.flowering));
 mapButton.setAttribute("aria-pressed",String(lightMap));
 document.querySelector("#legend").hidden=!lightMap;
 readings.hidden=state.stage!==3;
 if(current!==state){
  baseline=exposure(state);current=state;
  for(const key of buds.keys())if(!state.blooms[key])buds.delete(key);
 }
 const candidate=preview();
 measured=candidate===state?baseline:exposure(candidate);
 const before=new Map(baseline.tips.map(t=>[t.key,t]));
 impact.hidden=state.stage!==3;
 main.dataset.lamp=state.lamp;main.dataset.flowering=String(state.flowering);
 main.dataset.blooms=JSON.stringify(state.blooms);main.dataset.progress=JSON.stringify(state.progress);
 let message="Captation "+units(baseline.capture);
 if(candidate!==state){
  const gains=measured.tips.filter(t=>before.has(t.key)&&t.light>before.get(t.key).light+.001).length;
  const losses=measured.tips.filter(t=>before.has(t.key)&&t.light<before.get(t.key).light-.001).length;
  message+=" → "+units(measured.capture)+" u. · pointes ↑ "+gains+" ↓ "+losses;
 }else{
  const open=measured.tips.filter(t=>t.bloom>0);
  message+=" u. · "+open.length+"/"+measured.tips.length+" en fleurs";
 }
 if(impact.textContent!==message)impact.textContent=message;
 if(!readings.open)return;
 const rows=measured.tips.map(t=>{
  const tr=document.createElement("tr"),prev=before.get(t.key);
  const display=t=>lightLabel(t.light)+" "+percent(t.light);
  const old=prev?display(prev):"Nouvelle",next=display(t);
  for(const value of [code(t),old===next?next:old+" → "+next,percent(t.progress/lastReading),percent(t.bloom)]){
   const cell=document.createElement(tr.children.length?"td":"th");cell.textContent=value;tr.append(cell);
  }
  return tr;
 });
 readings.querySelector("tbody").replaceChildren(...rows);
}
readings.ontoggle=()=>{if(readings.open)measure();};
function lighting(updated,message){
 mode=leafMode=trellisMode=false;drag=cutPointer=null;chosenChild=pick="";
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
 :"Floraison active. Les pointes adultes éclairées fleurissent à chaque relevé.");};
mapButton.onclick=()=>{
 lightMap=!lightMap;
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
// Stable local texture per shoot. Grow the same cluster between readings
// instead of rerolling its bracts and pistils on every animation frame.
const buds=new Map();
function budTexture(key){
 let seed=23;
 for(const c of key)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const art=document.createElement("canvas");art.width=96;art.height=120;
 const c=art.getContext("2d");c.scale(2,2);c.translate(24,44);
 c.rotate((random()-.5)*.44);
 const tall=15+random()*7,wide=6+random()*3;
 // Narrow, pointed leaves peeking out beneath the bracts.
 for(const side of [-1,1,-1,1]){
  c.save();c.translate(side*3,-random()*9);c.rotate(side*(.54+random()*.83));
  const h=7+random()*8;
  c.beginPath();c.moveTo(0,4);c.quadraticCurveTo(-4,-3,1,-h);
  c.quadraticCurveTo(3,-4,0,4);c.fillStyle="#557922";c.strokeStyle="#33461e";c.lineWidth=.9;c.fill();c.stroke();
  c.beginPath();c.moveTo(0,2);c.lineTo(.5,-h*.7);c.strokeStyle="#9ead50";c.stroke();c.restore();
 }
 const greens=["#708d34","#aac44e","#89a547","#b6c66b","#69872f","#95ad49"];
 for(let i=0;i<36;i++){
  const t=random(),x=(random()*2-1)*wide*(1-.63*t*t),y=3-t*tall;
  c.save();c.translate(x,y);c.rotate(x*.09+(random()-.5)*1.3);
  c.scale(.75+random()*.6,.8+random()*.45);
  c.beginPath();c.moveTo(0,2);c.bezierCurveTo(-4,1,-3,-4,1,-7);
  c.quadraticCurveTo(4,0,0,2);
  c.fillStyle=greens[Math.floor(random()*greens.length)];
  c.strokeStyle="#334220b0";c.lineWidth=.82;c.fill();c.stroke();
  c.fillStyle="#f2ef9f93";c.fillRect(-1,-3,1.3,1.3);
  if(random()<.37){
   c.beginPath();c.moveTo(0,-2);c.quadraticCurveTo(-2,-6,random()*7-3,-7-random()*3);
   c.strokeStyle=random()<.6?"#fff1c8":"#eba15b";c.lineWidth=1.1;c.stroke();
  }
  c.restore();
 }
 buds.set(key,art);return art;
}
function blossom(b){
 if(!b.bloom)return;
 const scale=Math.max(b.scale,Math.min(.88,b.scale*1.35)/layout.plantScale);
 ctx.save();ctx.translate(...b.tip);ctx.rotate(b.angle);
 ctx.scale(scale*(.38+.65*b.bloom),scale*(.44+.64*b.bloom));
 ctx.drawImage(buds.get(b.key)??budTexture(b.key),-24,-44,48,60);
 ctx.restore();
}

// A growing tip is drawn at a fractional age. Only the settled geometry is
// actionable, including when a touch starts before the final animation frame.
let cutPointer=null;
function lockGestures(locked){
 lamp.disabled=flowerButton.disabled=mapButton.disabled=locked;
 modeButton.disabled=foliage.disabled=select.disabled=child.disabled=trellis.disabled=locked;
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
  if(stage!==3){ctx.drawImage(art[stage],0,0);return;}
  ctx.drawImage(frame,0,0);
  for(const l of baseLeaves(state))ctx.drawImage(fans[l.index][l.id===pick?"gold":"art"],0,0);
  for(const b of list){drawBranch(b);blossom(b);}
 }
 if(tween&&tween.from.stage!==state.stage){
  ctx.globalAlpha=1-ease;draw(tween.from.stage);ctx.globalAlpha=ease;
 }
 draw(state.stage);ctx.globalAlpha=1;
 if(lightMap&&!mode&&!trellisMode&&!tween&&state.stage===3&&measured){
  for(const point of [...measured.leaves,...measured.tips])lightPoint(point);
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
 const value=Math.round((drag?.angle??state.angles[chosenChild]??0)*180/Math.PI);
 angleInput.value=String(value);
 document.querySelector("output").value=value+"°";
 main.dataset.angles=JSON.stringify(state.angles);
 measure();
}
function code(b){
 if(b.key==="base")return "Pied";
 const [axis,...steps]=b.key.split(":");
 return (Number(axis)+1)+steps.map(s=>s==="0"?"G":"D").join("");
}
function refresh(){
 buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===state.stage)));
 modeButton.setAttribute("aria-pressed",String(mode&&!leafMode));
 foliage.setAttribute("aria-pressed",String(leafMode));
 const choices=handles();
 const options=(leafMode?leafGroups(choices):choices).flatMap(b=>leafMode
  ?b.leaves.map(l=>new Option(code(b)+" · "+l.name,l.id))
  :[0,1].map(i=>{
   const option=new Option(code(b)+(i?" · Haute":" · Basse"),b.key+":"+i);
   option.disabled=!b.canCut;return option;
  }));
 select.replaceChildren(new Option(leafMode?"Choisir la feuille":"Choisir la coupe",""),...options);
 select.setAttribute("aria-label",leafMode?"Choisir la feuille":"Choisir la section");
 select.value=pick;
 confirm.textContent=leafMode?"Retirer":"Sectionner";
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
 lightMap=false;mode=false;leafMode=false;pick="";trellisMode=false;drag=null;chosenChild="";detach=null;delete canvas.dataset.departing;
 status.textContent=n<3?"Vue initiale. Retrouve tes interventions dans « 4 tiges ».":labels[n]+" · pose "+(n+1)+"/4";
 change({...state,stage:n});
}
function hint(){
 if(trellisMode)return "Glisse un point ou choisis la tige et règle l’angle. G = gauche, D = droite.";
 if(!mode)return "Choisis un outil. Les tiges sont numérotées de gauche à droite.";
 if(leafMode)return leafGroups(branches(state)).some(b=>b.leaves.length)
  ?"Barre horizontale ou liste pour retirer une feuille sans couper la tige."
  :"Aucune feuille disponible sur les tiges adultes.";
 return branches(state).some(b=>b.canCut)
  ?"Trait oblique ou liste pour choisir une coupe. Le sommet à retirer apparaît en or."
  :branches(state).some(b=>!b.ready)||baseline?.tips.some(t=>t.progress<1)?"Éclaire les repousses et avance les relevés pour les tailler.":"Limite de coupes atteinte pour cet essai.";
}
function tool(button){
 lightMap=false;
 const open=button.getAttribute("aria-pressed")!=="true";
 trellisMode=open&&button===trellis;
 leafMode=open&&button===foliage;
 mode=open&&!trellisMode;drag=null;cutPointer=null;pick="";chosenChild="";
 status.textContent=hint();
 if(state.stage!==3)change({...state,stage:3});else refresh();
}
for(const button of [modeButton,trellis,foliage])button.onclick=()=>tool(button);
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
 const changed=growing.filter((t,i)=>t.progress>baseline.tips[i].progress).length;
 const blooming=growing.filter((t,i)=>t.bloom>baseline.tips[i].bloom).length;
 status.textContent=changed||blooming
  ?"Sur "+growing.length+" pointes, "+changed+" en croissance et "+blooming+" en progression florale."
  :"Aucune progression. Vérifie la lumière et le feuillage.";
 change(updated);
};
function chooseMark(id){
 pick=id;
 if(!pick)status.textContent=hint();
 else if(leafMode){
  const b=leafGroups(handles()).find(h=>h.leaves.some(l=>l.id===id));
  const leaf=b.leaves.find(l=>l.id===id);
  status.textContent=(b.key==="base"?"Pied":"Tige "+code(b))+" · "+leaf.name+" — 1 feuille en moins. La tige reste entière.";
 }else{
  const b=handles().find(h=>h.key===pick.slice(0,-2));
  const count=cutImpact(b,Number(pick.at(-1)));
  const loss=count?" et "+count+" feuille"+(count>1?"s":""):"";
  status.textContent="Tige "+code(b)+" — sommet"+(b.bloom?" fleuri":"")+loss+" en moins. Deux départs sous lumière.";
 }
 refresh();
}
select.onchange=()=>chooseMark(select.value);
confirm.onclick=()=>{
 if(!pick||!mode)return;
 const key=pick.slice(0,-2);
 const updated=leafMode?defoliate(state,pick):section(state,key,Number(pick.at(-1)));
 if(updated===state)return;
 const focus=document.activeElement===confirm;
 state=edits.record(state,updated);save();tween=null;
 pick="";
 if(focus)select.focus({preventScroll:true});
 if(leafMode){
  status.textContent="Feuille retirée. La tige et son orientation sont conservées.";
  refresh();return;
 }
 const b=branches(state).find(b=>b.key===key);
 detach=reduced.matches?null:{at:performance.now(),b};
 if(detach)canvas.dataset.departing="true";
 status.textContent="Section retirée. Éclaire les deux départs et avance les relevés.";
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
 if(edits.canUndo||edits.canRedo||state.flowering||state.lamp!=="center"||Object.keys(state.blooms).length||state.removed.length||Object.keys(state.cuts).length||Object.keys(state.angles).length){
  if(!window.confirm("Effacer cet essai local et son historique ?"))return;
 }
 edits.clear();state=initialStudy();choose(0);
};
reduced.addEventListener("change",()=>paint());
atlas.onload=()=>{
 for(const [x,y] of crops)art.push(cropAt(x,y));
 compose();
 if(state.flowering||state.lamp!=="center"||Object.keys(state.blooms).length||state.removed.length||Object.keys(state.cuts).length||Object.keys(state.angles).length)status.textContent=state.stage===3?"Essai local repris. Interventions conservées, historique vide.":"Retrouve tes interventions dans « 4 tiges ».";
 new ResizeObserver(size).observe(canvas);size();refresh();
 main.dataset.ready="true";
 requestAnimationFrame(function tick(t){if(!document.hidden&&!reduced.matches&&t-lastPaint>29){lastPaint=t;paint(t);}requestAnimationFrame(tick);});
};
atlas.src=atlasUrl;
