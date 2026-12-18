// Isolated illustration model. Coordinates are registration marks in atlas.png.
// Each path component after the original stem is a side, never a list index.
export type Point = [number, number];
type Cut = { level: number; readings: number; frozen?: number };
const lamps=["center","left","right","off"] as const;
type Lamp=typeof lamps[number];
export type Study = {
 lamp:Lamp; flowering:boolean; progress:Record<string,number>; blooms:Record<string,number>;
 stage: number; cuts: Record<string,Cut>; angles: Record<string,number>; removed:string[] };
export function initialStudy(): Study { return {lamp:"center",flowering:false,progress:{},blooms:{},stage:0,cuts:{},angles:{},removed:[]}; }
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
export type Branch = {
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
 const stripped=new Set(state.removed),space=Object.keys(state.cuts).length<maxCuts;
 function append(key:string,index:number,name:string,j:Point,rotation:number,age:number,depth:number) {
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
   else leaves.push({id,index:i,p:local(leaf.p),name:leaf.name});
  });
  result.push({progress,bloom:state.blooms[key]??0,leaves,removed,severed,canCut:space&&ready&&!cut,key,index,name,j,angle,scale,points,joins,extent:local(part.tip),tip:cut?points[cut.level]:local(part.tip),ready,cut});
 }
 parts.forEach((p,i)=>append(String(i),i,p.name,p.base,0,lastReading,0));
 for(const b of result){
  if(!b.cut)continue;
  const level=b.cut.level,join=b.joins[level];
  const direction=Math.atan2(parts[b.index].points[level][0]-parts[b.index].joins[level][0],
    parts[b.index].joins[level][1]-parts[b.index].points[level][1]);
  for(const side of [0,1]){
   const key=b.key+":"+side;
   append(key,1+side,b.name+(side?" › D":" › G"),join,b.angle+direction*(b.key.includes(":") ? .16 : .60)+(side ? .13 : -.13),
     b.cut.readings,key.split(":").length-1);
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
 return {...state,removed:[...state.removed,id]};
}
export function orient(state:Study,key:string,angle:number):Study {
 if(state.stage!==3||!Number.isFinite(angle)||Math.abs(angle)>maxAngle||
    (state.angles[key]??0)===angle||!branches(state).some(b=>b.key===key&&b.ready))return state;
 const angles={...state.angles};
 if(angle===0)delete angles[key];
 else angles[key]=angle;
 return {...state,angles};
}
export function section(state:Study,key:string,level:number):Study {
 const b=branches(state).find(s=>s.key===key);
 if(state.stage!==3||!b?.canCut||(level!==0&&level!==1))return state;
 const parent=key.includes(":")?state.cuts[key.slice(0,key.lastIndexOf(":"))]:undefined;
 const cut:Cut={level,readings:0};
 if(parent)cut.frozen=parent.readings;
 const blooms={...state.blooms};
 delete blooms[key];
 return {...state,blooms,cuts:{...state.cuts,[key]:cut}};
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

type Obstacle={id:string; poly:Point[]};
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
 for(const {id,poly} of shapes){
  let [x,y]=poly[poly.length-1];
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
export function exposure(state:Study){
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
  stems.push({id:b.key,poly:[b.j,...b.points.slice(0,b.cut?.level??2),b.tip]});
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
 const tips=axes.filter(b=>!b.cut).map(({key,tip:p,progress,bloom})=>({
  key,p,progress,bloom,...lightAt(p,key),
 }));
 // One shared game budget per reading. Only growing or flowering sites
 // draw on it. A crowded plant cannot spend more by creating extra tips.
 const demand=tips.filter(t=>t.progress<lastReading||(state.flowering&&t.bloom<1)).length;
 const budget=12*capture;
 const factor=Math.min(1,capture/.8,budget/Math.max(1,demand));
 return {tips,leaves,capture,factor,demand,budget};
}
export function advance(state:Study):Study {
 if(state.stage<3)return {...state,stage:state.stage+1};
 const {tips,factor}=exposure(state);
 const progress={...state.progress},blooms={...state.blooms},cuts={...state.cuts};
 let changed=false;
 for(const t of tips){
  const gain=t.light*factor;
  if(t.progress<lastReading){
   // Store zero too: a dark shoot must not inherit the parent's new age.
   progress[t.key]=Math.min(lastReading,t.progress+gain);
   if(progress[t.key]!==t.progress)changed=true;
  }else if(state.flowering&&gain>0&&t.bloom<1){
   blooms[t.key]=Math.min(1,t.bloom+gain/4);
   changed=true;
  }
 }
 for(const [key,c] of Object.entries(cuts)){
  if(c.readings<lastReading){
   cuts[key]={...c,readings:c.readings+1};
   changed=true;
  }
 }
 return changed?{...state,progress,blooms,cuts}:state;
}
// Rebuild from validated scalars, never deserialize transforms or markup.
export function recover(raw:string|null,onInvalid?:()=>void):Study {
 if(raw===null)return initialStudy();
 try {
  const {version,stage,cuts,angles,removed=[],lamp="center",flowering=false,progress={},blooms={}}=JSON.parse(raw);
  if(version!==1||![0,1,2,3].includes(stage)||!record(cuts)||!record(angles))throw Error();
  const maxBranches=4+2*maxCuts;
  if(Object.keys(cuts).length>maxCuts||Object.keys(angles).length>maxBranches||
     !Array.isArray(removed)||removed.length>4*maxBranches+trunkLeaves.length)throw Error();
  if(!lamps.includes(lamp)||typeof flowering!=="boolean"||!record(progress)||!record(blooms)||
    Object.keys(progress).length>maxBranches||Object.keys(blooms).length>maxBranches)throw Error();
  const valid:Study={...initialStudy(),stage,lamp,flowering};
  for(const [key,c] of Object.entries(cuts)){
   if(key.length>2*maxCuts+1||!/^[0-3](:[01])*$/.test(key)||!record(c)||!(c.level===0||c.level===1)
     ||typeof c.readings!=="number"||!Number.isInteger(c.readings)||c.readings<0||c.readings>lastReading)throw Error();
   const cut:Cut={level:c.level,readings:c.readings};
   if(key.includes(":")){
    const parent=cuts[key.slice(0,key.lastIndexOf(":"))];
    if(!record(parent)||typeof parent.readings!=="number"||typeof c.frozen!=="number"||!Number.isInteger(c.frozen)||c.frozen<4||c.frozen>parent.readings)throw Error();
    // Every advance ages both until each counter saturates.
    if(parent.readings!==Math.min(lastReading,c.frozen+c.readings))throw Error();
    cut.frozen=c.frozen;
   }
   valid.cuts[key]=cut;
  }
  for(const [key,value] of Object.entries(progress)){
   const parent=valid.cuts[key.slice(0,key.lastIndexOf(":"))];
   if(!key.includes(":")||!parent||!/^[0-3](:[01])+$/.test(key)||typeof value!=="number"||
     !Number.isFinite(value)||value<0||value>(valid.cuts[key]?.frozen??parent.readings)||
     (valid.cuts[key]&&value<1))throw Error();
   valid.progress[key]=value;
  }
  const ready=branches(valid).filter(b=>b.ready);
  const mature=new Set(ready.filter(b=>!b.cut&&b.progress===lastReading).map(b=>b.key));
  for(const [key,value] of Object.entries(blooms)){
   if(!mature.has(key)||typeof value!=="number"||!Number.isFinite(value)||value<=0||value>1)throw Error();
   valid.blooms[key]=value;
  }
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
   if(before.cuts!==after.cuts||before.angles!==after.angles||before.removed!==after.removed||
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
