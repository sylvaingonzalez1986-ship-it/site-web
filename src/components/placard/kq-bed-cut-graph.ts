/** Independent 2D game-state geometry. Lengths and rates are illustration units only. */
export type PlantPoint={x:number;y:number};
export type StemSegment={id:string;parent:string|null;parentAt?:number;from:PlantPoint;to:PlantPoint};
export type PlantLeaf={id:string;segment:string;attach:number;center:PlantPoint;radius:number;ownerShoot?:string};
export type LateralShoot={id:string;segment:string;attach:number;point:PlantPoint;rate:number};
export type PlantGraph={stems:readonly StemSegment[];leaves:readonly PlantLeaf[];shoots:readonly LateralShoot[]};
export type PlantCut={kind:"stem";id:string;at:number}|{kind:"leaf";id:string};
export type PlantCutState={limits:Readonly<Record<string,number>>;removed:ReadonlySet<string>;lengths:Readonly<Record<string,number>>;stripFloor?:number;bends?:Readonly<Record<string,number>>};
export const initialPlantCutState:PlantCutState={limits:{},removed:new Set(),lengths:{}};
const between=(a:PlantPoint,b:PlantPoint,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi));
function project(a:PlantPoint,b:PlantPoint,p:PlantPoint){
 const x=b.x-a.x,y=b.y-a.y,l=x*x+y*y;
 const t=l?clamp(((p.x-a.x)*x+(p.y-a.y)*y)/l,0,1):0;
 const q=between(a,b,t);
 return {t,distance:Math.hypot(p.x-q.x,p.y-q.y),point:q};
}
/** A branch survives a cut when its attachment is below that cut. */
export function visiblePlant(graph:PlantGraph,state:PlantCutState){
 const stemById=new Map(graph.stems.map(s=>[s.id,s]));
 const visible=(id:string)=> {
  const seen=new Set<string>();let segment=stemById.get(id);
  if(!segment)return false;
  while(segment.parent){
   if(seen.has(segment.id)||!stemById.has(segment.parent)||(state.limits[segment.parent]??1)<(segment.parentAt??1))return false;
   seen.add(segment.id);segment=stemById.get(segment.parent)!;
  }
  return (state.limits[id]??1)>0;
 };
 const stems=graph.stems.filter(s=>visible(s.id)).map(s=>({...s,limit:state.limits[s.id]??1}));
 const attached=(part:{segment:string;attach:number})=>visible(part.segment)&&part.attach<(state.limits[part.segment]??1)+1e-8;
 return {stems,leaves:graph.leaves.filter(l=>!state.removed.has(l.id)&&attached(l)),shoots:graph.shoots.filter(attached)};
}
export function findPlantCut(graph:PlantGraph,state:PlantCutState,mode:PlantCut["kind"],p:PlantPoint,margin:number):PlantCut|null{
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(margin)||margin<0)return null;
 const shape=visiblePlant(graph,state);
 if(mode==="leaf"){
  const candidates=shape.leaves.map(leaf=>({leaf,d:Math.hypot(p.x-leaf.center.x,p.y-leaf.center.y)}))
    .filter(({d,leaf})=>d<=leaf.radius+margin).sort((a,b)=>a.d-b.d||a.leaf.id.localeCompare(b.leaf.id));
  return candidates[0]?{kind:"leaf",id:candidates[0].leaf.id}:null;
 }
 const candidates=shape.stems.map(s=>({s,...project(s.from,between(s.from,s.to,s.limit),p)}))
  .filter(q=>q.distance<=margin).sort((a,b)=>a.distance-b.distance||a.s.id.localeCompare(b.s.id));
 const hit=candidates[0];
 return hit?{kind:"stem",id:hit.s.id,at:clamp(hit.t*hit.s.limit,.01,.99)}:null;
}
export function applyPlantCut(graph:PlantGraph,state:PlantCutState,cut:PlantCut):PlantCutState{
 const shape=visiblePlant(graph,state);
 if(cut.kind==="leaf")return shape.leaves.some(l=>l.id===cut.id)?{...state,removed:new Set([...state.removed,cut.id])}:state;
 const stem=shape.stems.find(s=>s.id===cut.id);
 if(!stem||!Number.isFinite(cut.at)||cut.at<.01||cut.at>=stem.limit)return state;
 return {...state,limits:{...state.limits,[cut.id]:cut.at}};
}
export function litPlantShoots(graph:PlantGraph,state:PlantCutState,light:PlantPoint){
 const {leaves,shoots}=visiblePlant(graph,state);
 return shoots.filter(s=>!leaves.some(l=>{
  if(l.ownerShoot===s.id)return false;
  const q=project(light,s.point,l.center);
  return q.t>0&&q.t<1&&q.distance<l.radius;
 })).map(s=>s.id);
}
export function previewPlantCut(graph:PlantGraph,state:PlantCutState,cut:PlantCut,light:PlantPoint){
 const after=applyPlantCut(graph,state,cut);
 const beforeShape=visiblePlant(graph,state),afterShape=visiblePlant(graph,after);
 const oldLights=new Set(litPlantShoots(graph,state,light));
 return {after,
  leafLoss:beforeShape.leaves.filter(l=>!afterShape.leaves.some(other=>other.id===l.id)).map(l=>l.id),
  stemLoss:beforeShape.stems.filter(s=>!afterShape.stems.some(other=>other.id===s.id&&other.limit===s.limit)).map(s=>s.id),
  gains:litPlantShoots(graph,after,light).filter(id=>!oldLights.has(id))};
}
export function advancePlantCutReading(graph:PlantGraph,state:PlantCutState,light:PlantPoint,leading?:ReadonlySet<string>):PlantCutState{
 const shape=visiblePlant(graph,state),lit=new Set(litPlantShoots(graph,state,light));
 const lengths={...state.lengths};
 for(const branch of shape.shoots){
  if(leading&&!leading.has(branch.id)&&!state.lengths[branch.id])continue;
  const limit=state.limits[branch.segment]??1;
  const stem=shape.stems.find(s=>s.id===branch.segment);
  const ownCut=limit<1&&branch.attach<limit;
  const leaderLost=Boolean(stem&&graph.stems.some(s=>s.parent===stem.id&&(s.parentAt??1)===1)&&
    !shape.stems.some(s=>s.parent===stem.id&&(s.parentAt??1)===1));
  const nearbyCut=ownCut||leaderLost;
  const extent=(state.lengths[branch.id]??0)+branch.rate*(lit.has(branch.id)?1:leading?.has(branch.id)?0.55:0)*(nearbyCut?1.12:1);
  lengths[branch.id]=Math.min(1,extent);
 }
 return {...state,lengths};
}

/** One atomic strip: compare the petiole attachment, not the hanging tip of the leaf. */
export function previewPlantDefoliation(graph:PlantGraph,state:PlantCutState,line:number,light:PlantPoint){
 const old=visiblePlant(graph,state);
 const stemById=new Map(old.stems.map(s=>[s.id,s]));
 const leafLoss=Number.isFinite(line)?old.leaves.filter(l=>{
  const stem=stemById.get(l.segment)!;
  return between(stem.from,stem.to,l.attach).y>line;
 }).map(l=>l.id):[];
 if(!leafLoss.length)return {after:state,leafLoss,stemLoss:[],gains:[],workMinutes:0};
 const after={...state,stripFloor:Math.min(line,state.stripFloor??line),removed:new Set([...state.removed,...leafLoss])};
 const oldLit=new Set(litPlantShoots(graph,state,light));
 return {after,leafLoss,stemLoss:[],gains:litPlantShoots(graph,after,light).filter(id=>!oldLit.has(id)),workMinutes:2*leafLoss.length};
}
