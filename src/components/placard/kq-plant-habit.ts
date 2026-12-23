import type { Branch, Point, Study } from "./kq-four-study";

// Game drawing units. The pre-existing 4 identifiers stay selectable. Axis 2
// continues the trunk, 0 and 3 share a lower node and 1 is seen in projection.
// Only new growth histories carry primary progress. Unversioned artwork in
// the offline training study and historic settlement must keep its old maths.
export const leader = "2";
export function naturalStudy(s:Study):Study {
 return {...s,stage:3,progress:{"0":1.22,"1":1.04,"2":1.86,"3":1.15,...s.progress}};
}
export function natural(s:Study){ return s.progress[leader]!==undefined; }
export const collar:Point=[360,579], low:Point=[358,449], crown:Point=[361,388];
const unit=(v:number)=>Math.min(1,Math.max(0,v));
const ease=(v:number)=>{const a=unit(v);return a*a*(3-2*a);};
export const along=(o:Point,angle:number,d:number):Point=>[o[0]+Math.cos(angle)*d,o[1]+Math.sin(angle)*d];
const PI=Math.PI;

export type FanPose={
 origin:Point; joint:Point; angle:number; length:number; spread:number;
 side:number; count:number; maturity:number; mask:Point[];
};
function fan(id:string,index:number,name:string,origin:Point,side:number,tilt:number,length:number,
 maturity:number,rotation:number,tier:number,count:number){
 // The petiole rises to the joint. The leaflets then spread and bow
 // under their weight. Projection changes between successive pairs.
 const phase=index*2.39+origin[0]*.032+side*.4;
 const lift=tilt-maturity*(.34+.085*Math.cos(phase));
 const joint=along(origin,rotation+(side===1?lift:PI-lift),length*(.32+.125*maturity));
 const fall=tilt+maturity*(.20+.105*Math.sin(phase)+(tier%2?.13:0));
 const angle=rotation+(side===1?fall:PI-fall);
 const spread=(.36+.64*maturity)*(count===7?1.12:count===5?.93:.54)*(1+.088*Math.cos(phase));
 const blade=(a:number,t:number)=>along(joint,angle+side*a,length*t);
 const p=blade(.045,.48);
 const mask:Point[]=[joint,blade(-spread,.51),blade(-spread*.52,.83),blade(.28,1),blade(spread*.68+.19,.8),blade(spread+.10,.52)];
 const pose:FanPose={origin,joint,angle,length,side,spread,count,maturity,mask};
 return {id,index,name,tier,p,mask,pose};
}
export function basalFans(s:Study){
 const age=unit((s.progress[leader]-1.86)/4);
 return [
   fan("base@0",0,"Grande gauche",low,-1,-.12+.20*age,123+15*age,1,0,0,5),
   fan("base@1",1,"Grande droite",low,1,-.04+.21*age,115+15*age,1,0,0,5),
   fan("base@2",2,"Petite gauche",[359,507],-1,.18+.14*age,69,.93,0,0,3),
   fan("base@3",3,"Petite droite",[359,507],1,.33+.17*age,59,.89,0,0,3),
 ].filter(l=>!s.removed.includes(l.id));
}

export function tipSpan(b:Branch){
 return ((b.key===leader?22:13)+18*Math.min(1,b.progress/4))*(b.key.includes(":")?unit(b.progress/1.3):1);
}
export function leaflets(f:FanPose){
 const {side,angle,length,spread,count,maturity}=f;
 const n=Math.floor(count/2),parts=[];
 for(let i=n;i>=0;i--)for(const d of i?[1,-1]:[0]){
  const rank=d*i/n,phase=angle*5.7+side*.9+i*3.1;
  parts.push({rank,angle:angle+rank*spread+.059*Math.sin(phase+d),
   length:length*(1-.50*Math.abs(rank)**1.32+.041*Math.sin(phase+rank)),
   bend:side*(.018+.33*maturity+.05*d+.068*Math.sin(phase+rank)),tone:d*7+i+side+angle});
 }
 return parts;
}
export type ShootPose={line:Point[]; width:number; heading:number; tiers:number[]; upper:number; stop:number; endPair?:Point; extra?:number; attachments?:{tier:number;point:Point;sides?:[Point,Point]}[]};
// Build one continuous axis. Lower internodes extend first, the terminal
// bud moves ahead of the expanding fans. A cut freezes this branch's progress.
export function growAxis(b:Branch,s:Study,depth:number,origin:Point,rotation:number) {
 const primary=depth===0, central=b.key===leader, lower=b.index===0||b.index===3;
 const side=b.index<2?-1:1;
 const start=primary?(lower?low:crown):origin;
 const angle=(s.angles[b.key]??0)+(primary?0:rotation);
 const v=unit(b.progress/7), a=unit((b.progress-1)/6);
 const gain=central?1:primary?(lower?.9:.7):.7*Math.pow(.84,Math.min(4,depth-1));
 const rise=central?103+234*a:gain*(primary?23+251*a:(side<0?287:302)*v);
 // New shoots turn upwards. At the second fork the two inner shoots
 // have much less room than the outer ones. They must not swap sides.
 const parentSide=depth>1?(Number(b.key.split(":").at(-2))%2===0?-1:1):0;
 // An inner shoot on a lower lateral turns up on its own side instead
 // of growing through the trunk. Explicit ties still rotate the stem.
 const lateral=depth===1&&b.key[0]!==leader;
 const out=b.key[0]==="3"?1:-1;
 const split=lateral?out*151+side*120:depth>1?side*137+parentSide*131:side*(side<0?192:186);
 const reach=central?8:primary?side*gain*(lower?29+245*a:26+173*a):gain*split*v;
 const axis=(t:number):Point=>{
  const x=central?reach*t*Math.sin(5.3*t):reach*t*(1.46-.46*t)
   +(depth>1?side*12*v*Math.sin(Math.PI*t):lateral?side*5*v*Math.sin(Math.PI*t):0);
  const y=-rise*t*(central?1:.72+.28*t);
  return [start[0]+Math.cos(angle)*x-Math.sin(angle)*y,start[1]+Math.sin(angle)*x+Math.cos(angle)*y];
 };
 // The high section on the leader keeps the third pair. The small
 // emerging pair above it, if present, is part of the removed tip.
 const j0=.34-.14*a,mid=.61-.14*a,j1=central?.80-.04*a:primary?.745-.275*a:.71-.125*a;
 const upper=central?2:1;
 const joins=[axis(j0),axis(j1)];
 const cuts=[(j0+(central?mid:j1))*.5,j1+(central?.062:.12)];

 const line=[start,joins[0],axis(cuts[0]),joins[1],axis(cuts[1]),axis(1)].slice(0,b.cut?3+2*b.cut.level:6);
 const last=line.at(-1)!,prev=line.at(-2)!;
 const heading=Math.atan2(last[0]-prev[0],prev[1]-last[1]);
 const width=central?9+4*a:gain*(primary?3.5+5*a:2+9*v);
 b.j=start;b.angle=angle;b.points=cuts.map(axis);b.joins=joins;b.extent=axis(1);b.tip=last;

 b.leaves=[];b.removed=[];b.severed=[];
 const tiers=central?[j0,mid,j1,.927]:primary?[j0,j1]:[j0,j1,.81];
 b.pose={line,width,heading,tiers,upper,stop:b.cut?cuts[b.cut.level]:1,attachments:[]};
 for(const [tier,t] of tiers.entries()){
  const birth=central?[.1,1.25,1.85,5.4][tier]:[.32,1,3.3][tier];
  const age=ease((b.progress-birth)/(central?2.45:2.6));
  if(!age)continue;
  const node=axis(t);
  if(t<=b.pose.stop){
   const sides: [Point,Point]=[-1,1].map(side=>[node[0]+Math.cos(heading)*width*.38*side,node[1]+Math.sin(heading)*width*.38*side] as Point) as [Point,Point];
   b.pose.attachments!.push({tier,point:node,sides});
  }
  if(tier===(central?1:2)&&t<b.pose.stop){
   b.pose.endPair=node;b.pose.extra=tier;
  }
  for(const d of [-1,1]){
   const index=tier*2+Number(d===1),id=b.key+"@"+index;
   if(s.removed.includes(id)){b.removed.push(index);continue;}
   if(b.cut&&t>b.pose.stop){b.severed.push(index);continue;}
   const depthScale=central?(tier%2===0?(d===-1?1:.92):(d===-1?.69:.79)):
    (d===side?1:.69);
   const size=central?[151,166,126,76][tier]:gain*(primary?[90,78,67]:[102,96,79])[tier];
   const length=size*depthScale*(.04+.96*Math.sqrt(age))*(primary?1:unit(v*3));
   const tilt=-.94+age*(.81+.08*d+.075*Math.sin(b.index+tier*5+d))
    +.135*Math.sin(tier*4+b.index+d)+(central&&tier===1?.11:0)-(primary&&!central?.13:0);
   const label=["Basse","Haute","Supérieure","Terminale"][tier]+(d===-1?" gauche":" droite");
   b.leaves.push(fan(id,index,label,node,d,tilt,length,age,angle,tier,central&&tier<2?7:central||tier<2?5:3));
  }
 }
 for(const node of b.nodes){
   node.p=along(joins[node.level],angle+(node.side<0?PI+.38:-.38),width*.38);
   node.leafId=b.key+"@"+((node.level?upper:0)*2+Number(node.side===1));
 }
}

// Estimate the gaps seen from the side in a fixed strip at the base. This
// is a projected opening, never a fan speed or a bonus to root aeration.
export function openBase(s:Study,list:Branch[]){
 const occupied=new Set<number>();
 function mark(f:FanPose){
  for(const a of leaflets(f)){
   const dx=Math.cos(a.angle),dy=Math.sin(a.angle);
   for(let j=0;j<a.length;j+=4){
    const t=j/a.length,offset=j*a.bend*t*t;
    const x=f.joint[0]+j*dx-offset*dy,y=f.joint[1]+j*dy+offset*dx;
    const radius=a.length*.090*Math.sin(PI*t);
    for(let d=-radius;d<=radius;d+=3){
     const u=Math.floor((x-d*dy-140)/5),v=Math.floor((y+d*dx-388)/5);
     if(u>=0&&u<88&&v>=0&&v<38)occupied.add(v*88+u);
    }
   }
  }
 }
 for(const l of basalFans(s))mark(l.pose);
 for(const b of list)for(const l of b.leaves)if(l.pose)mark(l.pose);
 return Math.round(100*(1-occupied.size/(88*38)));
}

// Follow the retained pair at each actual cut. A dormant bud does not
// count as a tip, nor does an unrelated lateral lower on the trunk.
export function mainTips(list:Branch[]){
 const byKey=new Map(list.map(b=>[b.key,b]));
 const queue=[leader],tips:Branch[]=[];
 for(const key of queue){
  const b=byKey.get(key);
  if(!b)continue;
  if(!b.cut){
   if(b.progress>0)tips.push(b);
   continue;
  }
  for(const n of b.nodes)if(n.level===b.cut.level&&n.status!=="removed")queue.push(n.childKey);
 }
 return tips.sort((a,b)=>a.tip[0]-b.tip[0]);
}
