// Pure simulation shared by the authoritative replay and the 2D study. Coordinates are registration marks in atlas.png.
// Each path component after the original stem is a side, never a list index.
export type Point = [number, number];
type Cut = { level: number; readings: number; frozen?: number; modern?:true };
const lamps=["center","left","right","off"] as const;
type Lamp=typeof lamps[number];
type Floret={induction:number; bloom:number; fill:number};
export type Study = {
 florets:Record<string,Floret>;
 lamp:Lamp; flowering:boolean; progress:Record<string,number>; blooms:Record<string,number>;
 wake:Record<string,number>; ages:Record<string,number>; induction:Record<string,number>;
 fill:Record<string,number>; thinned:string[]; wound:number; transition:number;
 stage: number; cuts: Record<string,Cut>; angles: Record<string,number>; removed:string[] };
export function initialStudy(): Study { return {florets:{},wake:{},ages:{},induction:{},fill:{},thinned:[],wound:0,transition:0,lamp:"center",flowering:false,progress:{},blooms:{},stage:0,cuts:{},angles:{},removed:[]}; }
export const lastReading = 7;
export const maxAngle = Math.PI / 3;
type Blade = { name:string; p:Point; mask:Point[]; tier:number };
// Outlines digitised on the fourth atlas pose, in source pixels. The two
// central stems have both fans above the low cut. The outer stems keep one.
// The small terminal tufts remain part of the tip.
function fan(name:string,p:Point,outline:Point[]){
 const register=([x,y]:Point):Point=>[(x-635)*720/610,55+(y-749)*526/445];
 return {name,p:register(p),mask:outline.map(register)};
}
export const trunkLeaves=[
 fan("Grande gauche",[799,1047],[[671,1069],[715,1020],[759,996],[841,995],[850,1014],[873,1016],
  [912,1045],[929,1089],[903,1077],[898,1072],[881,1073],[876,1089],[868,1079],[847,1052],[828,1120],[804,1148],
  [787,1102],[789,1075],[752,1129],[683,1158],[692,1088],[724,1051]]),
 fan("Grande droite",[1089,1047],[[949,1096],[977,1034],[1018,1020],[1064,1009],[1113,1008],[1171,1033],
  [1218,1110],[1150,1068],[1125,1060],[1137,1082],[1122,1138],[1079,1084],
  [1060,1052],[1046,1068],[1057,1096],[1004,1074],[984,1078],[958,1104]]),
 fan("Petite centrale",[914,1103],[[834,1131],[840,1098],[870,1076],[903,1069],[926,1084],
  [933,1094],[953,1093],[973,1118],[963,1116],[971,1140],[937,1135],[922,1123],
  [907,1143],[880,1166],[879,1120]]),
].map((leaf,index)=>({...leaf,index,id:"base@"+index}));
export function baseLeaves(state:Study){
 return trunkLeaves.filter(leaf=>!state.removed.includes(leaf.id));
}
function blade(name:string,tier:number,p:Point,outline:Point[]):Blade {
 return {...fan(name,p,outline),tier};
}
const foliage:Blade[][]=[
 [
  blade("Basse gauche",0,[811,965],[[775,981],[790,957],[802,955],[795,946],[831,946],[831,972],[828,983],[802,977]]),
  blade("Basse droite",0,[848,966],[[830,971],[830,946],[849,946],[848,958],[869,959],[885,981],[858,980],[846,987],[835,977]]),
  blade("Haute gauche",1,[748,926],[[711,952],[724,928],[743,916],[771,918],[779,928],[750,944],[732,940]]),
  blade("Haute droite",1,[785,903],[[761,897],[786,889],[814,892],[806,910],[787,919],[780,916]]),
 ],[
  blade("Basse gauche",1,[871,908],[[834,925],[845,903],[874,895],[891,904],[895,913],[871,927],[854,920]]),
  blade("Basse droite",1,[908,898],[[889,892],[906,884],[944,882],[921,904],[926,932],[901,918],[897,914]]),
  blade("Haute gauche",2,[842,855],[[801,881],[818,852],[858,838],[870,850],[874,856],[841,878],[826,868]]),
  blade("Haute droite",2,[891,839],[[873,838],[892,827],[925,829],[918,843],[900,848],[880,853]]),
 ],[
  blade("Basse gauche",1,[966,906],[[930,914],[951,887],[974,887],[987,896],[982,908],[970,924],[952,924],[957,912]]),
  blade("Basse droite",1,[1016,904],[[992,899],[1009,890],[1040,889],[1055,924],[1032,915],[1012,924],[988,911]]),
  blade("Haute gauche",2,[989,834],[[955,831],[978,821],[1009,823],[1011,837],[1005,850],[988,845],[974,846]]),
  blade("Haute droite",2,[1034,850],[[1014,847],[1035,838],[1060,841],[1074,871],[1046,860],[1025,863],[1009,859]]),
 ],[
  blade("Basse gauche",0,[1039,969],[[1001,988],[1022,959],[1036,958],[1036,945],[1059,945],[1056,968],[1047,982],[1021,985]]),
  blade("Basse droite",0,[1074,965],[[1055,963],[1058,945],[1084,946],[1080,958],[1100,959],[1109,980],[1085,975],[1064,981],[1052,977]]),
  blade("Haute gauche",1,[1096,901],[[1066,886],[1111,888],[1118,900],[1111,917],[1081,912]]),
  blade("Haute droite",1,[1132,928],[[1108,926],[1124,916],[1155,918],[1165,950],[1147,939],[1120,939],[1102,936]]),
 ],
];
export const maxCuts=512;
export const parts: {name:string; base:Point; tip:Point; points:Point[]; joins:Point[]; mask:Point[]; leaves:Blade[]}[] = [
 {leaves:foliage[0],name:"Extérieure gauche",base:[260,345],tip:[139,199],points:[[184,284],[153,239]],joins:[[229,327],[169,263]],
  mask:[[0,140],[177,140],[191,217],[216,217],[232,280],[293,303],[293,345],[0,345]]},
 {leaves:foliage[1],name:"Intérieure gauche",base:[346,330],tip:[269,120],points:[[316,268],[292,205]],joins:[[325,290],[308,246]],
  mask:[[177,65],[356,65],[350,321],[350,330],[293,330],[293,303],[232,280],[216,217],[191,217],[177,140]]},
 {leaves:foliage[2],name:"Intérieure droite",base:[371,330],tip:[453,104],points:[[405,267],[430,205]],joins:[[395,290],[418,245]],
  mask:[[360,65],[529,65],[525,202],[501,241],[491,290],[438,307],[438,330],[368,330],[368,321],[360,244]]},
 {leaves:foliage[3],name:"Extérieure droite",base:[476,345],tip:[586,199],points:[[543,284],[569,237]],joins:[[499,326],[557,262]],
  mask:[[529,140],[720,140],[720,345],[438,345],[438,307],[491,290],[501,241],[525,202]]},
];
// A node belongs to a stem before its axillary bud is released. Its identity
// survives blade loss. The two sides of each pair have separate attachments.
export type Axil = {
 floret:number; floretInduction:number;
 id:string; leafId:string|null; p:Point; side:-1|1; level:0|1; childKey:string; wake:number;
 status:"dormant"|"waking"|"growing"|"removed";
};
export type Branch = {
 nodes:Axil[]; induction:number; quality:number; weak:boolean; maturity:number;
 key:string; index:number; name:string; j:Point; angle:number; scale:number;
 tip:Point; extent:Point; points:Point[]; joins:Point[]; ready:boolean; cut?:Cut; canCut:boolean;
 leaves:{id:string; index:number; p:Point; name:string}[];
 removed:number[]; severed:number[]; progress:number; bloom:number;
};
const scales=[0,.10,.17,.24,.31,.39,.47,.54];
function growth(age:number) {
 const i=Math.floor(age);
 return scales[i]+((scales[i+1]??scales[i])-scales[i])*(age-i);
}
// Iterative traversal also supports long unbalanced families. Only the unfinished
// tips interpolate. A cut locks the parent to its own age, even if its twin grows.
export function branches(state:Study, ages:Record<string,number>={},includeDormant=false):Branch[] {
 const result:Branch[]=[];
 const stripped=new Set(state.removed),lost=new Set(state.thinned);
 const space=Object.keys(state.cuts).length<maxCuts;
 function append(key:string,index:number,name:string,j:Point,rotation:number,age:number,depth:number,legacy=false) {
  const part=parts[index],cut=state.cuts[key];
  const progress=state.progress[key]??cut?.frozen??age;
  if(!progress&&!includeDormant)return;
  const scale=depth===0?1:growth(ages[key]??progress)*Math.pow(.86,Math.min(5,depth-1));
  const angle=rotation+(state.angles[key]??0),cs=Math.cos(angle),sn=Math.sin(angle);
  const local=([x,y]:Point):Point=>{
   const dx=x-part.base[0],dy=y-part.base[1];
   return [j[0]+scale*(cs*dx-sn*dy),j[1]+scale*(sn*dx+cs*dy)];
  };
  const points=part.points.map(local),joins=part.joins.map(local);
  const ready=(age>=4&&progress>=1)||!!cut;
  const leaves:Branch["leaves"]=[],removed:number[]=[],severed:number[]=[];
  part.leaves.forEach((leaf,i)=>{
   const id=key+"@"+i;
   if(stripped.has(id))removed.push(i);
   else if(cut&&leaf.tier>cut.level)severed.push(i);
   else if(legacy||progress>=(i<2?.35:1))leaves.push({id,index:i,p:local(leaf.p),name:leaf.name});
  });
  const nodes:Axil[]=[];
  for(const level of [0,1] as const){
   if((cut&&level>cut.level)||(!legacy&&progress<(level?1:.35)))continue;
   const [x,y]=part.joins[level];
   const oldPair=cut&&!cut.modern&&cut.level===level;
   for(const side of [-1,1] as const){
    const childKey=key+":"+((oldPair?0:cut&&!cut.modern?2:2*level)+Number(side===1));
    const wake=state.wake[childKey]??(oldPair?1:0);
    const growing=(state.progress[childKey]??(oldPair?cut.readings:0))>0;
    const p=local([x+side*2,y+side*2]);
    // The inner stems have a bare lower leaf scar in the source
    // illustration. Their last fan is above both selectable cuts.
    const leaf=part.leaves.findIndex((l,i)=>l.tier===level&&i%2===Number(side===1));
    const site=state.florets[childKey];
    nodes.push({floret:site?.bloom??0,floretInduction:site?.induction??0,id:key+"#"+level+"/"+side,leafId:leaf<0?null:key+"@"+leaf,childKey,p,side,level,wake,
     status:lost.has(childKey)?"removed":growing?"growing":wake>0?"waking":"dormant"});
   }
  }
  const bloom=state.blooms[key]??0,induction=state.induction[key]??(bloom?1:0);
  // fill stores the quality-weighted amount already formed. Old v1
  // flowers have no history and are credited at their existing fill.
  const quality=bloom?(state.fill[key]??bloom)/bloom:0;
  const weak=depth>0&&progress>0&&!cut&&age>=4&&progress<Math.min(age*.45,3);
  result.push({nodes,induction,quality,weak,maturity:bloom,progress,bloom,leaves,removed,severed,canCut:space&&ready&&!cut,key,index,name,j,angle,scale,points,joins,extent:local(part.tip),tip:cut?points[cut.level]:local(part.tip),ready,cut});
 }
 parts.forEach((p,i)=>append(String(i),i,p.name,p.base,0,lastReading,0));
 for(const b of result){
  for(const {level,p,childKey:key,side,status} of b.nodes){
   if(status==="removed"||status==="dormant")continue;
   const legacy=!!b.cut&&!b.cut.modern&&b.cut.level===level;
   const direction=Math.atan2(parts[b.index].points[level][0]-parts[b.index].joins[level][0],
     parts[b.index].joins[level][1]-parts[b.index].points[level][1]);
   append(key,side===1?2:1,b.name+(side===1?" › D":" › G")+(level?"↑":"↓"),p,
     b.angle+direction*(b.key.includes(":") ? .16 : .60)+side*.13,
     state.ages[key]??(legacy?b.cut!.readings:0),key.split(":").length-1,legacy);
  }
 }
 return result;
}
export function cutImpact(b:Branch,level:number){
 if(!b.canCut||(level!==0&&level!==1))return 0;
 return b.leaves.filter(l=>parts[b.index].leaves[l.index].tier>level).length;
}
export function defoliate(state:Study,id:string):Study {
 if(state.stage!==3)return state;
 if(!baseLeaves(state).some(l=>l.id===id)&&!branches(state).some(b=>b.ready&&b.leaves.some(l=>l.id===id)))return state;
 return {...state,removed:[...state.removed,id],wound:Math.min(1,state.wound+.035)};
}
export function orient(state:Study,key:string,angle:number):Study {
 if(state.stage!==3||!Number.isFinite(angle)||Math.abs(angle)>maxAngle||
    (state.angles[key]??0)===angle||!branches(state).some(b=>b.key===key&&b.ready))return state;
 const angles={...state.angles};
 if(angle===0)delete angles[key];
 else angles[key]=angle;
 return {...state,angles};
}
function impact(list:Branch[]){
 return {branches:list.length,leaves:list.reduce((n,b)=>n+b.leaves.length,0),flowers:list.reduce((n,b)=>n+Number(b.bloom>0)+b.nodes.filter(x=>x.floret>0).length,0)};
}
function under(key:string,roots:string[]){
 return roots.some(root=>key===root||key.startsWith(root+":"));
}
export function thinImpact(state:Study,key:string){
 return impact(key.includes(":")?branches(state).filter(b=>under(b.key,[key])):[]);
}
export function sectionImpact(state:Study,key:string,level:number){
 const list=branches(state),b=list.find(x=>x.key===key);
 if(!b?.canCut||(level!==0&&level!==1))return impact([]);
 const roots=b.nodes.filter(n=>n.level>level).map(n=>n.childKey);
 const loss=impact(list.filter(x=>under(x.key,roots)));
 return {...loss,leaves:loss.leaves+cutImpact(b,level),flowers:loss.flowers+Number(b.bloom>0)+b.nodes.filter(n=>n.level>level&&n.floret>0).length};
}
function prune(state:Study,roots:string[],wound:number):Study {
 const keep=(key:string)=>!under(key,roots);
 const trim=<T>(map:Record<string,T>)=>Object.fromEntries(Object.entries(map).filter(([key])=>keep(key)));
 return {...state,wound:Math.min(1,state.wound+wound),cuts:trim(state.cuts),angles:trim(state.angles),
   progress:trim(state.progress),ages:trim(state.ages),wake:trim(state.wake),blooms:trim(state.blooms),
   florets:trim(state.florets),induction:trim(state.induction),fill:trim(state.fill),thinned:state.thinned.filter(keep),
   removed:state.removed.filter(id=>keep(id.split("@")[0]))};
}
export function thin(state:Study,key:string):Study {
 if(state.stage!==3||!key.includes(":")||!branches(state).some(b=>b.key===key))return state;
 const next=prune(state,[key],.12);
 next.thinned.push(key);
 return next;
}
export function section(state:Study,key:string,level:number):Study {
 const b=branches(state).find(s=>s.key===key);
 if(state.stage!==3||!b?.canCut||(level!==0&&level!==1))return state;
 const parent=state.cuts[key.slice(0,key.lastIndexOf(":"))];
 const cut:Cut={level,readings:0,modern:true};
 if(key.includes(":"))cut.frozen=state.ages[key]??parent.readings;
 const next=prune(state,b.nodes.filter(n=>n.level>level).map(n=>n.childKey),.16);
 next.cuts[key]=cut;
 delete next.blooms[key];delete next.induction[key];delete next.fill[key];
 return next;
}
// Horizontal travel per vertical drawing unit, shared with the beam overlay.
export function lampSlope(lamp:Lamp){
 return lamp==="left"?.62:lamp==="right"?-.62:0;
}
export function illuminate(state:Study,lamp:Lamp):Study {
 if(state.stage!==3||state.lamp===lamp||!lamps.includes(lamp))return state;
 return {...state,lamp};
}
export function flower(state:Study,flowering:boolean):Study {
 if(state.stage!==3||state.flowering===flowering||typeof flowering!=="boolean")return state;
 return {...state,flowering};
}

type Obstacle={id:string; poly:Point[]; open?:boolean};
const maxBranches=4+2*maxCuts;
// Parallel light from several directions, projected onto narrow vertical strips.
// Keep the nearest two distinct silhouettes to ignore the receiver itself.
// This bounds work even when many overlapping branches share a single strip.
function lightMap(shapes:Obstacle[],slope:number){
 type Hit={y:number;id:string};
 const columns=new Map<number,Hit[]>();
 function record(x:number,y:number,id:string){
  const pair=columns.get(x);
  if(!pair){columns.set(x,[{y,id}]);return;}
  if(pair[0].id===id){pair[0].y=Math.min(y,pair[0].y);return;}
  if(y<pair[0].y){pair[1]=pair[0];pair[0]={y,id};}
  else if(!pair[1]||y<pair[1].y)pair[1]={y,id};
 }
 for(const {id,poly,open} of shapes){
  let [x,y]=poly[open?0:poly.length-1];
  for(const [u,v] of poly){
   const start=Math.floor((x+slope*y)/2),end=Math.floor((u+slope*v)/2);
   const length=Math.abs(end-start);
   for(let i=0;i<=length;i++){
    record(start+Math.sign(end-start)*i,length?y+(v-y)*i/length:Math.min(y,v),id);
   }
   x=u;y=v;
  }
 }
 return ([x,y]:Point,id:string)=>{
  const pair=columns.get(Math.floor((x+slope*y)/2));
  const nearest=pair?.[0].id===id?pair[1]:pair?.[0];
  return !nearest||nearest.y>=y-1;
 };
}
function area(poly:Point[]){
 let sum=0;
 for(let i=0;i<poly.length;i++){
  const [x,y]=poly[i],[u,v]=poly[(i+1)%poly.length];
  sum+=x*v-y*u;
 }
 return Math.abs(sum)/2;
}
const unitArea=area(trunkLeaves[0].mask);
// These are illustration and game units only. A dark lamp contributes nothing.
// Five samples approximate direct light plus a small diffuse share in shade.
// The capture score weights the remaining blade silhouettes by their area.
export function exposure(state:Study,vigor=1){
 const axes=branches(state,{},true);
 const blades=baseLeaves(state).map(({id,p,mask})=>({id,p,poly:mask}));
 const stems:Obstacle[]=[];
 for(const b of axes){
  if(!b.scale)continue;
  const part=parts[b.index],cs=Math.cos(b.angle),sn=Math.sin(b.angle);
  for(const {index,id,p} of b.leaves){
   const poly=part.leaves[index].mask.map(([x,y]):Point=>{
    const dx=x-part.base[0],dy=y-part.base[1];
    return [b.j[0]+b.scale*(cs*dx-sn*dy),b.j[1]+b.scale*(sn*dx+cs*dy)];
   });
   blades.push({id,p,poly});
  }
  stems.push({id:b.key,open:true,poly:[b.j,...b.points.slice(0,b.cut?.level??2),b.tip]});
 }
 const shapes=[...blades,...stems];
 // At y=0 the projected source intercept is x+slope*y. A lamp on the
 // left sends the beam down and right. Its falloff across the scene is
 // independent of which silhouettes actually intersect the beam.
 const offset=-lampSlope(state.lamp);
 const rays=[-.48,-.22,0,.22,.48].map(slope=>lightMap(shapes,slope+offset));
 function lightAt(p:Point,id:string){
  const distance=state.lamp==="left"?p[0]:720-p[0];
  const field=state.lamp==="off"?0:state.lamp==="center"?1:Math.max(0,Math.min(1,(600-distance)/360));
  const direct=field===0?0:rays.filter(ray=>ray(p,id)).length/rays.length;
  return {field,direct,light:field*(.25+.75*direct)};
 }
 const leaves=blades.map(({id,p,poly})=>({id,p,...lightAt(p,id),surface:area(poly)/unitArea}));
 const capture=leaves.reduce((sum,l)=>sum+l.surface*l.light,0);
 // The first intact apex inhibits its axils. A sustained bend can release
 // the upper pair, even without a cut. Further elongation is autonomous.
 const tips=axes.filter(b=>!b.cut).map(({key,tip:p,progress,bloom,induction,quality,weak,maturity,scale})=>({
  key,p,progress,bloom,induction,quality,weak,maturity,scale,...lightAt(p,key),
 }));
 const apexLight=new Map(tips.map(t=>[t.key,t.light]));
 let slots=maxBranches-axes.length-state.thinned.length;
 const nodes=axes.flatMap(b=>b.nodes.map(n=>{
  const light=lightAt(n.p,b.key);
  // Local tie radians in this atlas only. Inherited rotation changes
  // illumination but is not a second tie on every descendant.
  const bend=Math.max(0,Math.min(1,(Math.abs(state.angles[b.key]??0)-.38)/.58));
  const release=b.cut?Number(n.level===b.cut.level):n.level===1&&b.ready?bend*.8:0;
  let drive=0;
  if(n.status==="waking"&&n.wake<1)drive=Math.max(.15,release);
  // Transition progressively closes the window for long vegetative
  // axes.
  // An axil already wearing florets cannot switch into an elongated
  // shoot when the lamp moves or the flowering phase is paused.
  const available=b.bloom>0||n.floretInduction>0?0:state.flowering?1-state.transition:1;
  if(n.status==="dormant"&&release*available>0&&light.light>0&&slots>0){
   drive=release*available;slots--;
  }
  // Upper sites share the terminal cluster's light while it exists.
  // After a high cut each retained floret relies on its own axil.
  const floralSite=n.level===1&&n.status==="dormant"&&!drive&&
    (n.floretInduction>0||(!b.cut&&b.progress===lastReading));
  const floretLight=.25*light.light+.75*(apexLight.get(b.key)??light.light);
  return {...n,...light,drive,floralSite,floretLight,scale:b.scale,parent:b.key};
 }));
 const waking=new Set(nodes.filter(n=>n.wake<1&&n.status==="waking").map(n=>n.childKey));
 const demand=nodes.filter(n=>n.drive>0).length+tips.filter(t=>!waking.has(t.key)&&
   (t.progress<lastReading||(state.flowering&&t.bloom<1))).length;
 // Game units only. Injury temporarily throttles leaf supply. Work on
 // initiation, length, floral induction and filling is mutually exclusive
 // per site and is charged against the same finite whole-plant capture.
 const health=1-.55*state.wound;
 const supply=health*capture*(Number.isFinite(vigor)?Math.max(0,Math.min(1,vigor)):0);
 const budget=12*supply;
 const floretDemand=state.flowering?.1*nodes.filter(n=>n.floralSite&&n.floret<1).length:0;
 const factor=Math.min(1,supply/.8,budget/Math.max(1,demand+floretDemand));
 const allocation=tips.map(t=>{
  const gain=waking.has(t.key)?0:t.light*factor;
  const length=Math.min(lastReading-t.progress,gain);
  const floral=state.flowering&&t.progress===lastReading?gain:0;
  const induce=Math.min(1-t.induction,floral);
  const fill=t.induction===1?Math.min(1-t.bloom,floral/4):0;
  return {length,induce,fill};
 });
 const starts=nodes.map(n=>Math.min(1-n.wake,n.drive*n.light*factor));
 const lateral=nodes.map(n=>{
  const gain=n.floralSite&&state.flowering?n.floretLight*factor:0;
  const induce=Math.min(1-n.floretInduction,gain);
  const fill=n.floretInduction===1?Math.min(1-n.floret,gain/4):0;
  return {induce,fill};
 });
 const spent=starts.reduce((a,v)=>a+v,0)+allocation.reduce((a,v)=>a+v.length+v.induce+4*v.fill,0)
   +.1*lateral.reduce((a,v)=>a+v.induce+4*v.fill,0);
 // Partition each axis's capacity between the terminal and up to two
 // small axillary clusters. A cut does not reassign the lost capacity.
 const share=new Map<string,number>();
 const sites:{capacity:number;bloom:number;quality:number}[]=[];
 for(const n of nodes){
  if(!n.floralSite)continue;
  share.set(n.parent,(share.get(n.parent)??0)+.1);
  sites.push({capacity:n.scale*.1,bloom:n.floret,quality:n.floret?state.florets[n.childKey].fill/n.floret:0});
 }
 for(const t of tips)sites.push({capacity:t.scale*(1-(share.get(t.key)??0)),bloom:t.bloom,quality:t.quality});
 const capacity=sites.reduce((a,t)=>a+t.capacity,0);
 const mass=sites.reduce((a,t)=>a+t.bloom*t.capacity,0);
 const quality=mass?sites.reduce((a,t)=>a+t.quality*t.bloom*t.capacity,0)/mass:0;
 const mean=capacity?mass/capacity:0;
 const variance=capacity?sites.reduce((a,t)=>a+t.capacity*(t.bloom-mean)**2,0)/capacity:0;
 const uniformity=mass?Math.max(0,1-2*Math.sqrt(variance)):0;
 return {tips,leaves,nodes,capture,factor,demand,floretDemand,budget,spent,health,quality,uniformity,mass,allocation,starts,lateral};
}
export function advance(state:Study,vigor=1):Study {
 if(state.stage<3)return {...state,stage:state.stage+1};
 const {tips,nodes,allocation,starts,health,factor,lateral}=exposure(state,vigor);
 const florets={...state.florets};
 const progress={...state.progress},blooms={...state.blooms},cuts={...state.cuts};
 const induction={...state.induction},fill={...state.fill},wake={...state.wake},ages={...state.ages};
 const wound=Math.max(0,state.wound-.09*factor);
 // A phase marker, not extra biomass. Retain the furthest floral
 // development even if the player subsequently removes that apex.
 let transition=state.transition;
 let changed=wound!==state.wound;
 nodes.forEach((n,i)=>{
  const {induce,fill:packed}=lateral[i];
  if(induce||packed){
   const bloom=Math.min(1,n.floret+packed);
   const induction=Math.min(1,n.floretInduction+induce);
   const fill=Math.min(bloom,(florets[n.childKey]?.fill??0)+packed*(.45+.55*n.floretLight*health));
   florets[n.childKey]={induction,bloom,fill};
   transition=Math.max(transition,.5*(induction+bloom));
   changed=true;
  }
  if(!starts[i])return;
  wake[n.childKey]=Math.min(1,n.wake+starts[i]);
  ages[n.childKey]??=0;
  progress[n.childKey]??=0;
  changed=true;
 });
 tips.forEach((t,i)=>{
  const {length,induce,fill:packed}=allocation[i];
  if(t.progress<lastReading)progress[t.key]=Math.min(lastReading,t.progress+length);
  if(induce)induction[t.key]=Math.min(1,t.induction+induce);
  if(packed){
   blooms[t.key]=Math.min(1,t.bloom+packed);
   // Accumulate structure as tissue forms. Moving the lamp cannot
   // retroactively improve existing flowers.
   fill[t.key]=Math.min(blooms[t.key],(state.fill[t.key]??t.bloom)+packed*(.45+.55*t.light*health));
  }
  if(induce||packed)transition=Math.max(transition,.5*(induction[t.key]??1)+.5*(blooms[t.key]??0));
  if(length||induce||packed)changed=true;
 });
 for(const key of Object.keys(ages)){
  if(ages[key]<lastReading){ages[key]++;changed=true;}
 }
 for(const [key,c] of Object.entries(cuts)){
  if(c.readings<lastReading){
   cuts[key]={...c,readings:c.readings+1};
   changed=true;
  }
 }
 return changed?{...state,florets,progress,blooms,cuts,ages,wake,induction,fill,wound,transition}:state;
}
// Rebuild from validated scalars, never deserialize transforms or markup.
export function recover(raw:string|null,onInvalid?:()=>void):Study {
 if(raw===null)return initialStudy();
 try {
  const {version,stage,cuts,angles,removed=[],lamp="center",flowering=false,progress={},blooms={},
    ages={},wake={},induction={},fill={},thinned=[],wound=0,transition,florets}=JSON.parse(raw);
  if(version!==1||![0,1,2,3].includes(stage)||!record(cuts)||!record(angles))throw Error();
  if(Object.keys(cuts).length>maxCuts||Object.keys(angles).length>maxBranches||
     !Array.isArray(removed)||removed.length>4*maxBranches+trunkLeaves.length||
     !Array.isArray(thinned)||thinned.length>maxBranches||new Set(thinned).size!==thinned.length)throw Error();
  if(!lamps.includes(lamp)||typeof flowering!=="boolean"||
    typeof wound!=="number"||!Number.isFinite(wound)||wound<0||wound>1)throw Error();
  if(transition!==undefined&&(typeof transition!=="number"||!Number.isFinite(transition)||transition<0||transition>1))throw Error();
  const valid:Study={...initialStudy(),stage,lamp,flowering,wound,transition:transition??0};
  function path(key:string){
   return key.length<=2*maxBranches+1&&/^[0-3](:[0-3])*$/.test(key);
  }
  for(const id of thinned){
   if(typeof id!=="string"||!path(id)||!id.includes(":"))throw Error();
   valid.thinned.push(id);
  }
  for(const [key,c] of Object.entries(cuts)){
   if(!path(key)||!record(c)||!(c.level===0||c.level===1)||(c.modern!==undefined&&c.modern!==true)
     ||typeof c.readings!=="number"||!Number.isInteger(c.readings)||c.readings<0||c.readings>lastReading)throw Error();
   const cut:Cut={level:c.level,readings:c.readings};
   if(c.modern)cut.modern=true;
   if(key.includes(":")){
    if(typeof c.frozen!=="number"||!Number.isInteger(c.frozen)||c.frozen<4||c.frozen>lastReading)throw Error();
    cut.frozen=c.frozen;
   }
   valid.cuts[key]=cut;
  }
  function numbers(map:unknown,target:Record<string,number>,max=1){
   if(!record(map)||Object.keys(map).length>maxBranches)throw Error();
   for(const [key,x] of Object.entries(map)){
    if(!path(key)||typeof x!=="number"||!Number.isFinite(x)||x<0||x>max)throw Error();
    target[key]=x;
   }
  }
  numbers(progress,valid.progress,lastReading);numbers(ages,valid.ages,lastReading);
  numbers(wake,valid.wake);numbers(induction,valid.induction);
  numbers(fill,valid.fill);numbers(blooms,valid.blooms);
  const all=branches(valid,{},true);
  if(all.length+thinned.length>maxBranches)throw Error();
  const live=new Map(all.map(b=>[b.key,b]));
  const lost=new Set(all.flatMap(b=>b.nodes.filter(n=>n.status==="removed").map(n=>n.childKey)));
  if(lost.size!==thinned.length)throw Error();
  for(const map of [valid.cuts,valid.ages,valid.wake,valid.progress,valid.induction,valid.blooms,valid.fill]){
   for(const key of Object.keys(map))if(!live.has(key))throw Error();
  }
  for(const b of all){
   const {key,cut,progress,bloom,induction}=b;
   if(key.includes(":")){
    const parentKey=key.slice(0,key.lastIndexOf(":"));
    const parent=valid.cuts[parentKey];
    const legacy=parent&&!parent.modern;
    const age=legacy?parent.readings:valid.ages[key];
    if(legacy){
     if(key in valid.ages||key in valid.wake)throw Error();
    }else{
     // One whole reading precedes elongation. An uncapped parent
     // needed four readings of its own before any tie or cut.
     const parentAge=valid.ages[parentKey];
     if((age<lastReading&&progress>age-1)||(parentAge<lastReading&&age>parentAge-4))throw Error();
     if(!Number.isInteger(age)||age<1||!(valid.wake[key]>0)||!(key in valid.progress)||
       (valid.wake[key]<1&&progress>0)||(parent&&age>parent.readings&&Number(key.slice(-1))<2))throw Error();
    }
    if(progress>(cut?.frozen??age)||(cut&&progress<1))throw Error();
    if(cut&&age!==Math.min(lastReading,cut.frozen!+cut.readings))throw Error();
   }else if(key in valid.progress||key in valid.ages||key in valid.wake)throw Error();
   if((key in valid.induction||key in valid.blooms||key in valid.fill)&&
      (cut||progress!==lastReading||!induction))throw Error();
   if(key in valid.blooms&&(!bloom||induction!==1))throw Error();
   if(key in valid.fill&&(!valid.fill[key]||valid.fill[key]>bloom))throw Error();
   if(transition===undefined)valid.transition=Math.max(valid.transition,.5*(induction+bloom));
   else if(.5*(induction+bloom)>transition)throw Error();
  }
  if(florets!==undefined&&(!record(florets)||Object.keys(florets).length>2*maxBranches))throw Error();
  // Split an old terminal-only signal among its existing sites without
  // changing either its aggregate amount or its historical quality.
  if(florets===undefined)for(const b of all){
   if(!b.bloom)continue;
   for(const n of b.nodes)if(n.level===1&&n.status==="dormant"){
    valid.florets[n.childKey]={induction:1,bloom:b.bloom,fill:b.quality*b.bloom};
   }
  }
  const possibleSites=new Set(all.flatMap(b=>b.progress===lastReading?b.nodes
   .filter(n=>n.level===1&&n.status==="dormant").map(n=>n.childKey):[]));
  for(const [key,site] of Object.entries(florets??{})){
   if(!possibleSites.has(key)||!record(site))throw Error();
   const {induction,bloom,fill}=site;
   if(typeof induction!=="number"||typeof bloom!=="number"||typeof fill!=="number"||
      !(induction>0&&induction<=1&&bloom>=0&&bloom<=1&&fill>=0&&fill<=bloom)||
      (bloom>0&&(induction!==1||!fill))||.5*(induction+bloom)>valid.transition)throw Error();
   valid.florets[key]={induction,bloom,fill};
  }
  const ready=all.filter(b=>b.ready);
  const eligible=new Set(ready.map(b=>b.key));
  // A fan may have been stripped before its stem was shortened.
  const possible=new Set(ready.flatMap(b=>parts[b.index].leaves.map((_,i)=>b.key+"@"+i)));
  for(const leaf of trunkLeaves)possible.add(leaf.id);
  for(const id of removed){
   if(typeof id!=="string"||!possible.delete(id))throw Error();
   valid.removed.push(id);
  }
  for(const [key,a] of Object.entries(angles)){
   if(!eligible.has(key)||typeof a!=="number"||!Number.isFinite(a)||Math.abs(a)>maxAngle)throw Error();
   valid.angles[key]=a;
  }
  return valid;
 } catch {onInvalid?.();return initialStudy();}
}
function record(v:unknown):v is Record<string,unknown>{
 return !!v&&typeof v==="object"&&!Array.isArray(v);
}

// Session only. Immutable states share untouched cuts and orientations.
// Pose navigation and transient drag previews do not enter the journal.
export function createHistory(){
 const past:Study[]=[],future:Study[]=[];
 function move(from:Study[],to:Study[],state:Study){
  const next=from.pop();
  if(!next)return state;
  to.push(state);
  return {...next,stage:3};
 }
 return {
  get canUndo(){return past.length>0;},
  get canRedo(){return future.length>0;},
  clear(){past.length=future.length=0;},
  record(before:Study,after:Study){
   if(before.wake!==after.wake||before.induction!==after.induction||before.wound!==after.wound||before.cuts!==after.cuts||before.angles!==after.angles||before.removed!==after.removed||
      before.lamp!==after.lamp||before.flowering!==after.flowering||before.blooms!==after.blooms||before.progress!==after.progress){
    past.push(before);
    if(past.length>32)past.shift();
    future.length=0;
   }
   return after;
  },
  undo(state:Study){return move(past,future,state);},
  redo(state:Study){return move(future,past,state);},
 };
}
