import type { Branch, Point, Study } from "./kq-four-study";
import { basalFans, leaflets, tipSpan, type FanPose } from "./kq-plant-habit";

// The camera is side-on, the lamp above. Two fans can overlap in the
// illustration without occupying the same depth under the lamp. The Z
// coordinates here are projection units, not a second growth simulation.
type Hit={id:string;y:number};
type Section={id:string;z:number;y:number;r:number};
const bin=(x:number)=>Math.floor(x/4);
export function naturalRays(s:Study,axes:Branch[]){
 const columns=new Map<number,Section[]>();
 const depths=new Map<Point,number>();
 const byLeaf=new Map<string,number>();
 const tips=new Set<Point>();
 const origins=new Map<string,number>();
 function cover(id:string,x:number,y:number,z:number,r:number){
  const row={id,z,y,r};
  for(let i=bin(x-r),last=bin(x+r);i<=last;i++){
   const column=columns.get(i);
   if(column)column.push(row);else columns.set(i,[row]);
  }
 }
 function fan(id:string,f:FanPose,z:number,turn:number){
  const [x0,y0]=f.joint;
  const joint=z+f.length*.22*turn;
  byLeaf.set(id,joint+f.length*.20*turn);
  // Sample the individual curved leaflets. No solid shadow across their gaps.
  for(const a of leaflets(f)){
   const dx=Math.cos(a.angle),dy=Math.sin(a.angle);
   const count=Math.max(3,Math.ceil(a.length/8));
   for(let j=0;j<count;j++){
    const t=(j+.5)/count;
    const curve=a.length*a.bend*t*t*t;
    const r=1+a.length*.087*Math.sin(Math.PI*t);
    cover(id,x0+dx*t*a.length-dy*curve,y0+dy*t*a.length+dx*curve,
      joint+a.length*t*(turn*.42+a.rank*.49),r);
   }
  }
 }
 for(const l of basalFans(s))fan(l.id,l.pose,0,l.pose.side*.26);
 for(const b of axes){
  if(!b.pose||!b.scale)continue;
  const base=origins.get(b.key)??0;
  const travel=([31,-83,0,-34][b.index])*b.progress/7*(b.key.includes(":")?.42:1);
  const at=(t:number)=>base+travel*t;
  const terminal=at(b.pose.stop);
  depths.set(b.tip,terminal);tips.add(b.tip);
  for(const {point,tier,sides} of b.pose.attachments??[]){
   depths.set(point,at(b.pose.tiers[tier]));
   for(const p of sides??[])depths.set(p,at(b.pose.tiers[tier]));
  }
  depths.set(b.joins[0],at(b.pose.tiers[0]));
  depths.set(b.joins[1],at(b.pose.tiers[b.pose.upper]));
  if(b.pose.endPair&&b.pose.extra!==undefined)depths.set(b.pose.endPair,at(b.pose.tiers[b.pose.extra]));
  if(!b.cut){
   // Folded terminal leaves cast a small shadow of their own. Its removal
   // follows the real section command, without a second defoliation.
   const span=tipSpan(b);
   cover("tip/"+b.key,b.tip[0],b.tip[1]-span*.4,terminal,span*.28);
  }
  for(const node of b.nodes){
   const z=at(b.pose.tiers[node.level?b.pose.upper:0]);
   depths.set(node.p,z);origins.set(node.childKey,z);
  }
  for(const l of b.leaves){
   const f=l.pose!,tier=l.tier!;
   const turn=f.side*(tier%2===1?1:-.33);
   fan(l.id,f,at(b.pose.tiers[tier]),turn);
  }
  const line=b.pose.line;
  for(let j=1;j<line.length;j++){
   const [x,y]=line[j-1],[u,v]=line[j];
   const count=Math.max(1,Math.ceil(Math.abs(x-u)/4));
   for(let i=0;i<count;i++){
    const t=i/count;
    cover(b.key,x+(u-x)*t,y+(v-y)*t,at(b.pose.stop*(j-1+t)/(line.length-1)),b.pose.width*.26);
   }
  }
 }
 return (p:Point,offset:number,id:string):Hit|null=>{
  const z=byLeaf.get(id)??depths.get(p)??0;
  const column=columns.get(bin(p[0]+offset));
  let nearest:Section|undefined;
  if(column)for(const obj of column){
   if(obj.id===id||obj.y>=p[1]-1||Math.abs(obj.z-z)>obj.r||(nearest&&obj.y>=nearest.y))continue;
   if(obj.id==="tip/"+id&&tips.has(p))continue;
   nearest=obj;
  }
  return nearest?{id:nearest.id,y:nearest.y}:null;
 };
}
