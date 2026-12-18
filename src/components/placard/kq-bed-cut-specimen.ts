import {kqCutawayBounds,kqCutawayTrainingPreset} from "./kq-bed-cutaway-camera";
import {advancePlantCutReading,findPlantCut,litPlantShoots,visiblePlant,type PlantGraph,type PlantPoint,type PlantCutState,type PlantCut} from "./kq-bed-cut-graph";

type XY=readonly [number,number];
// Authoring coordinates measured on the accepted, translucent plant texture.
// The original illustration is the base of every frame, never redrawn procedurally.
const X=351,Y=-303,W=286,H=429;
const world=([x,y]:XY):PlantPoint=>({x:X+x*W,y:Y+y*H});
const uv=({x,y}:PlantPoint):XY=>[(x-X)/W,(y-Y)/H];
// Actual pictured leaf junctions set the cut bands; fans attach to the lower end of that band's segment.
const edges:XY[]=[[.521,1],[.518,.710],[.516,.554],[.518,.423],[.521,.265],[.522,.145],[.522,.100],[.522,.065]];
const main=edges.slice(1).map((edge,i)=>({id:i===6?"cime":"tronc"+(i+1),parent:i?"tronc"+i:null,from:world(edges[i]),to:world(edge)}));
const fans=[
 {id:"f0",stem:1,at:0,pt:[.237,.656],r:27,mask:[[.00,.583],[.31,.580],[.338,.63],[.370,.685],[.334,.77],[.224,.81],[0,.81]]},
 {id:"f1",stem:1,at:0,pt:[.831,.705],r:29,mask:[[.709,.641],[.733,.621],[.989,.622],[1,.735],[.891,.78],[.771,.775],[.699,.692]]},
 {id:"f2",stem:2,at:0,pt:[.246,.398],r:24,mask:[[0,.338],[.25,.350],[.304,.374],[.327,.412],[.284,.464],[.142,.465],[.02,.428]]},
 {id:"f3",stem:2,at:0,pt:[.883,.491],r:24,mask:[[.794,.445],[.984,.445],[1,.493],[.988,.555],[.836,.538],[.791,.507]]},
 {id:"f4",stem:3,at:0,pt:[.258,.230],r:24,mask:[[0,.184],[.32,.184],[.340,.22],[.289,.247],[.226,.255],[.157,.266],[.08,.332],[0,.334]]},
 {id:"f5",stem:3,at:0,pt:[.872,.296],r:24,mask:[[.76,.281],[.813,.26],[.86,.263],[.963,.278],[.999,.305],[.997,.39],[.958,.365],[.905,.327],[.827,.333],[.78,.311]]},
 {id:"f6",stem:0,at:.35,pt:[.454,.877],r:19,mask:[[.30,.869],[.45,.832],[.547,.850],[.599,.947],[.390,.980],[.300,.931]]},
 {id:"f7",stem:0,at:.54,pt:[.675,.810],r:26,mask:[[.561,.747],[.682,.737],[.858,.827],[.818,.946],[.635,.894],[.545,.796]]},
 {id:"f8",stem:0,at:.74,pt:[.340,.816],r:16,mask:[[.174,.778],[.403,.759],[.503,.785],[.443,.848],[.325,.837],[.181,.857]]},
 {id:"f9",stem:0,at:.93,pt:[.419,.752],r:13,mask:[[.352,.727],[.45,.717],[.487,.75],[.452,.788],[.391,.791],[.359,.766]]}
] as const;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const onStem=(s:{from:PlantPoint;to:PlantPoint},t:number)=>({x:mix(s.from.x,s.to.x,t),y:mix(s.from.y,s.to.y,t)});
const artShoots=[
 {segment:"tronc2",attach:0,rate:.21,side:-1},
 {segment:"tronc2",attach:0,rate:.08,side:1},
 {segment:"tronc3",attach:0,rate:.17,side:-1},
 {segment:"tronc3",attach:0,rate:.12,side:1},
 {segment:"tronc4",attach:0,rate:.15,side:-1},
 {segment:"tronc4",attach:0,rate:.11,side:1},
] as const;
const raw:PlantGraph={stems:main,
 leaves:fans.map(l=>({id:l.id,segment:main[l.stem].id,attach:l.at,center:world(l.pt),radius:l.r})),
 shoots:artShoots.map((s,i)=>{
  const segment=main.find(x=>x.id===s.segment)!;
  return {id:"p"+i,segment:s.segment,attach:s.attach,point:{x:segment.from.x+s.side*3.1,y:segment.from.y-.75},rate:s.rate};
 })};
export function findFreeSpecimenCut(graph:PlantGraph,state:PlantCutState,mode:PlantCut["kind"],p:PlantPoint,margin:number):PlantCut|null{
 if(mode==="leaf")return findPlantCut(graph,state,mode,p,margin);
 const parts=visiblePlant(graph,state);
 const selectable=new Set(parts.stems.filter(s=>s.id!=="tronc1"&&s.limit>=.08).map(s=>s.id));
 // Suppress an invalid base hit without invalidating the topology of its descendants.
 const nearest=findPlantCut(graph,state,"stem",p,margin);
 if(nearest?.kind!=="stem"||!selectable.has(nearest.id))return null;
 const segment=parts.stems.find(s=>s.id===nearest.id)!;
 return {...nearest,at:segment.limit*.5};
}
export const trialLamp={x:453,y:-365};
export const stripLineBounds={top:Y+8,bottom:Y+H-3,left:X-38,right:X+W+38};
export function freeCutSpecimen(state:PlantCutState):PlantGraph{
 const stems=[...raw.stems],leaves=[...raw.leaves];
 for(const [i,s] of raw.shoots.entries()){
  const growth=state.lengths[s.id]??0;if(growth<.15)continue;
  const side=artShoots[i].side, angle=boundedBranchAngle(state.bends?.[s.id]??0);
  const rotate=(x:number,y:number)=>({x:s.point.x+x*Math.cos(angle)-y*Math.sin(angle),
    y:s.point.y+x*Math.sin(angle)+y*Math.cos(angle)});
  // Three authored tiers. An unfinished internode gets a small tip, not an
  // adult leaf fan prematurely parked at the end of one long bare stem.
  const tiers=[
   {at:.15,mature:.34,x:17,y:-23},
   {at:.34,mature:.61,x:33,y:-56},
   {at:.61,mature:.89,x:42,y:-91},
  ];
  let from=s.point,parent=s.segment;
  for(const [tier,step] of tiers.entries()){
   if(growth<=step.at)break;
   const complete=Math.min(1,(growth-step.at)/(step.mature-step.at));
   const previous=tiers[tier-1]??{x:0,y:0};
   const to=rotate(side*mix(previous.x,step.x,complete),mix(previous.y,step.y,complete));
   const id=tier===0?"rameau"+i:tier===1?"ext"+i:"ext"+i+"b";
   stems.push({id,parent,parentAt:tier===0?s.attach:1,from,to});
   const size=(tier===0?22:tier===1?20:17)*Math.max(.35,complete);
   const spread=complete>=.72?[-1,1]:[0];
   for(const direction of spread){
    const center=rotate(side*mix(previous.x,step.x,complete)+direction*size*.57,
      mix(previous.y,step.y,complete)-size*(direction===0?.34:.24));
    leaves.push({id:`rf${i}-${tier}-${direction}`,segment:id,attach:1,center,radius:size*.43,ownerShoot:s.id});
   }
   from=to;parent=id;
  }
 }
 return {...raw,stems,leaves};
}
export function advanceTrialBranches(state:PlantCutState){
 const graph=freeCutSpecimen(state),shape=visiblePlant(graph,state);
 const opened=shape.stems.find(s=>s.limit<1&&main.some(m=>m.id===s.id));
 const pair=opened?shape.shoots.filter(s=>s.segment===opened.id):[];
 return advancePlantCutReading(graph,state,trialLamp,pair.length?new Set(pair.map(s=>s.id)):undefined);
}
export function boundedBranchAngle(value:number){
 return Number.isFinite(value)?Math.max(-1.04,Math.min(1.04,value)):0;
}
export function trialBranchHandles(state:PlantCutState){
 const {stems}=visiblePlant(freeCutSpecimen(state),state);
 return stems.filter(s=>s.id.startsWith("rameau")).map(s=>{
  let outer=s;
  for(const child of stems.filter(t=>t.id.startsWith("ext"))){if(child.parent===outer.id)outer=child;}
  return {id:"p"+s.id.slice(6),base:s.from,tip:onStem(outer,outer.limit)};
 });
}
export function moveTrialBranch(state:PlantCutState,id:string,angle:number):PlantCutState{
 if(!Number.isFinite(angle)||!trialBranchHandles(state).some(branch=>branch.id===id))return state;
 const value=boundedBranchAngle(angle);
 if(value===(state.bends?.[id]??0))return state;
 return {...state,bends:{...state.bends,[id]:value}};
}
export function freeCutCamera(size:{width:number;height:number}){
 const frame=kqCutawayTrainingPreset(size,Y);
 return size.height>size.width?kqCutawayBounds({...frame,y:frame.y+46},size,true):frame;
}
function poly(c:CanvasRenderingContext2D,p:readonly XY[]){
 p.forEach((v,i)=>{const a=world(v);if(i)c.lineTo(a.x,a.y);else c.moveTo(a.x,a.y);});c.closePath();
}
export function drawYoungCutSpecimen(c:CanvasRenderingContext2D,img:HTMLImageElement,state:PlantCutState,preview:PlantCut|null,hide:readonly string[],gain:readonly string[],retained:readonly string[],strip?:{line:number;after:PlantCutState},guides?:{selected:string|null;before:PlantCutState}){
 if(!img.complete||!img.naturalWidth)return;
 c.canvas.dataset.trialArt="ready";
 const graph=freeCutSpecimen(state),shape=visiblePlant(graph,state);
 const cover=(st:PlantCutState)=>{
  const shape=visiblePlant(graph,st);
  const cut=shape.stems.find(s=>main.some(x=>x.id===s.id)&&s.limit<1);
  const actualCut=cut?onStem(cut,cut.limit):null;
  const top=actualCut?uv(actualCut)[1]:0;
  const stripBottom=st.stripFloor===undefined?1:Math.max(top,Math.min(1,uv({x:X,y:st.stripFloor})[1]));
  const hasFoliage=shape.leaves.some(x=>fans.some(fan=>fan.id===x.id));
  const paintLimit=hasFoliage?stripBottom:top;
  if(paintLimit>top){
   c.save();c.beginPath();poly(c,[[0,top],[1,top],[1,1],[0,1]]);
   for(const fan of fans)if(st.removed.has(fan.id))poly(c,fan.mask);
   c.clip("evenodd");c.beginPath();c.rect(X,Y+top*H,W,(paintLimit-top)*H);c.clip();
   c.drawImage(img,X,Y,W,H);c.restore();
  }
  if(st.stripFloor!==undefined&&paintLimit<1){
   // Continuous stem curves measured from the reference; they avoid flecks
   // of leaf from a photographic stencil after the blades themselves are removed.
   const routes:readonly (readonly XY[])[]=[
    edges, [[.522,.936],[.502,.913],[.464,.877]],
    [[.52,.864],[.55,.826],[.635,.775]],
    [[.519,.805],[.463,.787],[.34,.777]],
    [[.520,.736],[.463,.694],[.302,.634]],
    [[.52,.731],[.603,.689],[.747,.650]],
    [[.517,.568],[.405,.495],[.275,.397]],
    [[.517,.572],[.642,.46],[.815,.29]],
   ];
   c.save();c.beginPath();c.rect(X,Y+paintLimit*H,W,(1-paintLimit)*H);c.clip();c.lineCap="round";
   for(const [i,route] of routes.entries()){
    if(route[0][1]<top)continue;
    c.beginPath();route.forEach((value,k)=>{const a=world(value);if(k)c.lineTo(a.x,a.y);else c.moveTo(a.x,a.y);});
    c.strokeStyle=i===0?"#64743d":"#708547";c.lineWidth=i===0?4.3:1.75;c.stroke();
    c.strokeStyle="#b7c475";c.lineWidth=i===0?1.3:.52;c.stroke();
   }
   c.restore();
  }
  // Restore crossing foliage already attached below the cut, not foliage of the severed leader.
  if(actualCut){
   c.save();c.beginPath();c.rect(X,Y,W,top*H);c.clip();
   for(const fan of fans)if(shape.leaves.some(x=>x.id===fan.id)&&fan.pt[1]>=top){
    c.save();c.beginPath();poly(c,fan.mask);c.clip();c.drawImage(img,X,Y,W,H);c.restore();
   }
   c.restore();
  }
  return actualCut;
 };
 c.save();c.lineCap="round";
 if(strip){
  c.save();c.globalAlpha=.23;cover(state);c.restore();
  cover(strip.after);
 }else if(preview&&hide.length){
  c.save();c.globalAlpha=.27;cover(state);c.restore();
  const after:PlantCutState=preview.kind==="stem"?{...state,limits:{...state.limits,[preview.id]:preview.at}}:
    {...state,removed:new Set([...state.removed,preview.id])};
  cover(after);
 }else cover(state);
 const selected=preview?.kind==="stem"?shape.stems.find(x=>x.id===preview.id):undefined;
 if(selected&&preview?.kind==="stem"){
  const to=onStem(selected,selected.limit),q=onStem(selected,preview.at);
  c.beginPath();c.moveTo(selected.from.x,selected.from.y);c.lineTo(to.x,to.y);c.lineWidth=7;c.strokeStyle="#f1ca7644";c.stroke();
  c.beginPath();c.moveTo(q.x-9,q.y+2);c.lineTo(q.x+9,q.y-2);c.lineWidth=2;c.strokeStyle="#ffdf91";c.stroke();
 }
 for(const s of shape.stems.filter(s=>s.limit<1&&main.some(m=>m.id===s.id))){
  const q=onStem(s,s.limit);c.fillStyle="#ead49a";c.beginPath();c.ellipse(q.x,q.y,3.3,1.9,-.15,0,Math.PI*2);c.fill();
 }
 for(const s of shape.stems.filter(s=>!main.some(m=>m.id===s.id))){
  const to=onStem(s,s.limit);
  c.globalAlpha=hide.includes(s.id)?.33:1;
  c.beginPath();c.moveTo(s.from.x,s.from.y);c.quadraticCurveTo(mix(s.from.x,to.x,.72),mix(s.from.y,to.y,.4),to.x,to.y);c.strokeStyle="#617a38";c.lineWidth=2.8;c.stroke();c.strokeStyle="#aec565";c.lineWidth=.85;c.stroke();
  if(s.limit<1){c.beginPath();c.ellipse(to.x,to.y,2.7,1.5,0,0,Math.PI*2);c.fillStyle="#ead49a";c.fill();}
 }
 const paintedParts=strip?visiblePlant(graph,strip.after):shape;
 const sprite=(at:PlantPoint,w:number,angle:number)=>{
  c.save();c.translate(at.x,at.y);c.rotate(angle);
  c.drawImage(img,img.naturalWidth*.456,img.naturalHeight*.020,img.naturalWidth*.16,img.naturalHeight*.064,-w*.49,-w*.48,w,w*.79);c.restore();
 };
 for(const leaf of paintedParts.leaves.filter(l=>l.id.startsWith("rf"))){
  const stem=paintedParts.stems.find(s=>s.id===leaf.segment)!;
  const join=onStem(stem,leaf.attach);
  const dx=leaf.center.x-join.x,dy=leaf.center.y-join.y;
  c.globalAlpha=hide.includes(leaf.id)||hide.includes(leaf.segment)?.28:1;
  c.beginPath();c.moveTo(join.x,join.y);c.lineTo(join.x+dx*.65,join.y+dy*.65);
  c.strokeStyle="#8fa953";c.lineWidth=1.1;c.stroke();
  sprite(leaf.center,leaf.radius*2.7,Math.atan2(dx,-dy));
 }
 for(const s of shape.shoots){
  if(!graph.stems.some(x=>x.id==="rameau"+s.id.slice(1))){
   c.globalAlpha=1;
   sprite({x:s.point.x,y:s.point.y-4},9,s.id.charCodeAt(1)%2?.38:-.38);
  }
  if(gain.includes(s.id)||retained.includes(s.id)){
   c.globalAlpha=1;c.beginPath();c.arc(s.point.x,s.point.y,retained.includes(s.id)?5.8:8,0,Math.PI*2);
   c.strokeStyle=retained.includes(s.id)?"#f4dea0":"#cbdf9c";c.lineWidth=1.35;c.stroke();
  }
 }
 if(guides){
  c.globalAlpha=1;
  const lit=new Set(litPlantShoots(graph,state,trialLamp));
  const beforeLit=new Set(litPlantShoots(freeCutSpecimen(guides.before),guides.before,trialLamp));
  for(const shoot of shape.shoots){
   const bright=lit.has(shoot.id),changed=bright!==beforeLit.has(shoot.id);
   if(changed&&bright){
    c.beginPath();c.moveTo(trialLamp.x,trialLamp.y);c.lineTo(shoot.point.x,shoot.point.y);
    c.setLineDash([6,5]);c.strokeStyle="#ffe4a6";c.lineWidth=2;c.stroke();c.setLineDash([]);
   }
   c.beginPath();c.arc(shoot.point.x,shoot.point.y,changed?7:4,0,Math.PI*2);
   c.fillStyle=bright?"#efc465":"#234038";c.fill();
   c.strokeStyle=bright?"#fff0bf":"#a8c7b9";c.lineWidth=1.5;c.stroke();
  }
  for(const handle of trialBranchHandles(state)){
   const active=handle.id===guides.selected;
   c.beginPath();c.arc(handle.tip.x,handle.tip.y,active?12:9,0,Math.PI*2);
   c.fillStyle=active?"#eac571":"#16372e";c.fill();
   c.strokeStyle="#ffe5a7";c.lineWidth=2;c.stroke();
   c.beginPath();c.arc(handle.tip.x,handle.tip.y,2.4,0,Math.PI*2);c.fillStyle=active?"#16372e":"#ffe5a7";c.fill();
  }
 }
 if(strip){
  c.globalAlpha=1;c.beginPath();c.setLineDash([6,5]);
  c.moveTo(stripLineBounds.left,strip.line);c.lineTo(stripLineBounds.right,strip.line);
  c.lineWidth=2;c.strokeStyle="#ffe19a";c.stroke();c.setLineDash([]);
  c.fillStyle="#ffe19a";c.beginPath();c.arc(stripLineBounds.left,strip.line,4.2,0,Math.PI*2);c.arc(stripLineBounds.right,strip.line,4.2,0,Math.PI*2);c.fill();
 }
 c.restore();
}

export type PrunedDeparture={started:number;before:PlantCutState;after:PlantCutState;cut:Extract<PlantCut,{kind:"stem"}>};
export const PRUNED_DEPARTURE_MS=890;
const clippedFragments=new WeakMap<PrunedDeparture,{canvas:HTMLCanvasElement;pivot:PlantPoint;pixels:number}|null>();
const PLANT_TILE={x:170,y:-440,w:660,h:578};

/** One local raster diff per cut: the retained plant never moves with the offcut. */
function makePrunedFragment(img:HTMLImageElement,event:PrunedDeparture){
 const segment=visiblePlant(freeCutSpecimen(event.before),event.before).stems.find(s=>s.id===event.cut.id);
 if(!segment)return null;
 const layer=()=>{
  const canvas=document.createElement("canvas");
  canvas.width=PLANT_TILE.w;canvas.height=PLANT_TILE.h;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  if(!ctx)return null;
  ctx.translate(-PLANT_TILE.x,-PLANT_TILE.y);
  return {canvas,ctx};
 };
 const before=layer(),after=layer();
 if(!before||!after)return null;
 drawYoungCutSpecimen(before.ctx,img,event.before,null,[],[],[]);
 drawYoungCutSpecimen(after.ctx,img,event.after,null,[],[],[]);
 const old=before.ctx.getImageData(0,0,PLANT_TILE.w,PLANT_TILE.h);
 const stay=after.ctx.getImageData(0,0,PLANT_TILE.w,PLANT_TILE.h);
 let pixels=0;
 for(let i=3;i<old.data.length;i+=4){
  const remaining=Math.max(0,old.data[i]-stay.data[i]);
  if(remaining>5)pixels++;
  old.data[i]=remaining;
 }
 if(!pixels)return null;
 before.ctx.putImageData(old,0,0);
 return {canvas:before.canvas,pivot:onStem(segment,event.cut.at),pixels};
}

export function paintPrunedDeparture(c:CanvasRenderingContext2D,img:HTMLImageElement,event:PrunedDeparture,t:number,reduced:boolean){
 if(!img.complete||!img.naturalWidth)return false;
 const elapsed=Math.max(0,t-event.started);
 if(elapsed>=PRUNED_DEPARTURE_MS)return false;
 if(!clippedFragments.has(event))clippedFragments.set(event,makePrunedFragment(img,event));
 const fragment=clippedFragments.get(event);
 if(!fragment)return false;
 const p=elapsed/PRUNED_DEPARTURE_MS;
 const lift=Math.min(1,p/.20);
 const fly=Math.max(0,(p-.10)/.90);
 const m=c.getTransform(),worldLeft=-m.e/m.a;
 const travel=Math.max(260,fragment.pivot.x-worldLeft+215);
 // Slide and tip the detached piece aside; reduced motion shows one still offcut.
 const dx=reduced?-101:-18*lift-travel*fly*fly;
 const dy=reduced?10:-12*Math.sin(lift*Math.PI/2)+185*fly*fly;
 c.save();
 c.translate(fragment.pivot.x+dx,fragment.pivot.y+dy);
 if(!reduced)c.rotate(-.16*lift-.44*fly);
 c.globalAlpha=reduced?.83:1-.90*Math.max(0,(p-.70)/.30);
 c.drawImage(fragment.canvas,PLANT_TILE.x-fragment.pivot.x,PLANT_TILE.y-fragment.pivot.y);
 c.restore();
 c.canvas.dataset.prunedDeparture=reduced?"static":p<.24?"detached":"leaving";
 c.canvas.dataset.prunedTexturePixels=String(fragment.pixels);
 c.canvas.dataset.prunedOffset=String(dx.toFixed(1));
 return true;
}
