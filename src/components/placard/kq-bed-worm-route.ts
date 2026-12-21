import type {KqBedGallerySegment} from "@/lib/kq-medium-recipes";

type Point={x:number;y:number};
type Edge={segment:KqBedGallerySegment;from:Point;to:Point};
type Route={edges:Edge[];length:number;key:string};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const joined=(a:Point,b:Point)=>distance(a,b)<.001;
const unit=(t:number)=>Math.max(0,Math.min(1,t));
export function kqGalleryPoint(g:KqBedGallerySegment,t:number):Point{
 return {x:(g.x1+(g.x2-g.x1)*t)*1000,y:125+(g.y1+(g.y2-g.y1)*t)*395};
}

// A passage links only at a real, open endpoint. It never jumps across a
// closed gap, grabs a nearby parallel line, or traverses another worker's cut.
export function kqWormGalleryRoute(segments:readonly KqBedGallerySegment[],id:string,layer?:number):Route|undefined{
 const [guild]=id.split(":");
 const edges=segments.filter(g=>g.open>0&&g.guild===guild&&(g.actorId===undefined||id===g.guild+":"+g.actorId))
  .map(segment=>({segment,from:kqGalleryPoint(segment,0),to:kqGalleryPoint(segment,unit(segment.open))}))
  .filter(e=>distance(e.from,e.to)>.001).sort((a,b)=>a.segment.id.localeCompare(b.segment.id,"en",{numeric:true}));
 for(const start of edges){
  if(start.segment.actorId===undefined||layer!==undefined&&Math.floor((start.from.y+start.to.y-250)/2/(395/3))!==layer)continue;
  const path=[start],used=new Set([start.segment.id]);
  for(const back of [false,true]){
   while(path.length<edges.length){
    const tip=back?path[0].from:path[path.length-1].to;
    const edge=edges.find(e=>!used.has(e.segment.id)&&joined(back?e.to:e.from,tip));
    if(!edge)break;
    used.add(edge.segment.id);
    if(back)path.unshift(edge);else path.push(edge);
   }
  }
  const length=path.reduce((sum,e)=>sum+distance(e.from,e.to),0);
  // Stay attached to the first recorded passage even when a longer,
  // disconnected segment exists on the other side of a closed gap.
  return {edges:path,length,key:path.map(e=>e.segment.id).join("/")};
 }
}
export function kqWormRoutePoint(route:Route,at:number):Point{
 let remain=Math.max(0,Math.min(route.length,at));
 for(const {from,to} of route.edges){
  const n=distance(from,to);
  if(remain<=n){const u=remain/n;return {x:from.x+(to.x-from.x)*u,y:from.y+(to.y-from.y)*u};}
  remain-=n;
 }
 return route.edges[route.edges.length-1].to;
}

// On a fresh, short gallery, part of the body is still behind the cut face.
// Clip this part instead of stretching the sprite through uncut soil.
export function kqWormGalleryBody(route:Route,head:number,bodyLength:number,samples:number){
 const front=Math.max(0,Math.min(route.length,head));
 const tail=Math.max(0,front-bodyLength);
 const points=[kqWormRoutePoint(route,front)];
 const distances=Array.from({length:samples},(_,i)=>front-(front-tail)*(i+1)/samples);
 let end=0;
 for(const e of route.edges){
  end+=distance(e.from,e.to);
  if(end>tail+.001&&end<front-.001)distances.push(end);
 }
 for(const at of distances.sort((a,b)=>b-a)){if(at<front-.001)points.push(kqWormRoutePoint(route,at));}
 return points;
}

export type KqGalleryGrowth={segment:KqBedGallerySegment;before:number;beforeProgress:number;opening:number;start:number};
// Animate only a newly confirmed extension at the forward end. Inherited
// traces, closures or a mere reopening of an already dug length do not replay.
export function kqWormGalleryGrowth(prior:readonly KqBedGallerySegment[],route:Route,start:number):KqGalleryGrowth|undefined{
 const tip=route.edges[route.edges.length-1].segment;
 if(tip.inherited||tip.actorId===undefined)return;
 const old=prior.find(g=>g.id===tip.id);
 if(old&&(old.x1!==tip.x1||old.y1!==tip.y1||old.x2!==tip.x2||old.y2!==tip.y2))return;
 const before=old?.open??0;
 if(tip.open<=Math.max(before,old?.progress??0)+.001)return;
 return {segment:tip,before,beforeProgress:old?.progress??0,opening:tip.open,start};
}
