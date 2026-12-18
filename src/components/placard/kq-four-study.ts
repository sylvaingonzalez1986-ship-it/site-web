// Isolated illustration model. Coordinates are registration marks in atlas.png.
// Each path component after the original stem is a side, never a list index.
export type Point = [number, number];
type Cut = { level: number; readings: number; frozen?: number };
export type Study = { stage: number; cuts: Record<string,Cut>; angles: Record<string,number> };
export function initialStudy(): Study { return {stage:0,cuts:{},angles:{}}; }
export const lastReading = 7;
export const maxAngle = Math.PI / 3;
export const parts: {name:string; base:Point; tip:Point; points:Point[]; joins:Point[]; mask:Point[]}[] = [
 {name:"Extérieure gauche",base:[260,345],tip:[139,199],points:[[184,284],[153,239]],joins:[[229,327],[169,263]],
  mask:[[0,140],[177,140],[191,217],[216,217],[232,280],[293,303],[293,345],[0,345]]},
 {name:"Intérieure gauche",base:[346,330],tip:[269,120],points:[[316,268],[292,205]],joins:[[325,290],[308,246]],
  mask:[[177,65],[356,65],[350,321],[350,330],[293,330],[293,303],[232,280],[216,217],[191,217],[177,140]]},
 {name:"Intérieure droite",base:[371,330],tip:[453,104],points:[[405,267],[430,205]],joins:[[395,290],[418,245]],
  mask:[[360,65],[529,65],[525,202],[501,241],[491,290],[438,307],[438,330],[368,330],[368,321]]},
 {name:"Extérieure droite",base:[476,345],tip:[586,199],points:[[543,284],[569,237]],joins:[[499,326],[557,262]],
  mask:[[529,140],[720,140],[720,345],[438,345],[438,307],[491,290],[501,241],[525,202]]},
];
export type Branch = {
 key:string; index:number; name:string; j:Point; angle:number; scale:number;
 tip:Point; extent:Point; points:Point[]; joins:Point[]; ready:boolean; cut?:Cut;
};
const scales=[0,.10,.17,.24,.31,.39,.47,.54];
function growth(age:number) {
 const i=Math.floor(age);
 return scales[i]+((scales[i+1]??scales[i])-scales[i])*(age-i);
}
// Iterative traversal also supports long unbalanced families. Only the unfinished
// tips interpolate. A cut locks the parent to its own age, even if its twin grows.
export function branches(state:Study, ages:Record<string,number>={}):Branch[] {
 const result:Branch[]=[];
 function append(key:string,index:number,name:string,j:Point,rotation:number,age:number,depth:number) {
  const part=parts[index],cut=state.cuts[key];
  const scale=depth===0?1:growth(cut?.frozen??age)*Math.pow(.86,Math.min(5,depth-1));
  const angle=rotation+(state.angles[key]??0),cs=Math.cos(angle),sn=Math.sin(angle);
  const local=([x,y]:Point):Point=>{
   const dx=x-part.base[0],dy=y-part.base[1];
   return [j[0]+scale*(cs*dx-sn*dy),j[1]+scale*(sn*dx+cs*dy)];
  };
  const points=part.points.map(local),joins=part.joins.map(local);
  result.push({key,index,name,j,angle,scale,points,joins,extent:local(part.tip),tip:cut?points[cut.level]:local(part.tip),ready:age>=4||!!cut,cut});
 }
 parts.forEach((p,i)=>append(String(i),i,p.name,p.base,0,lastReading,0));
 for(const b of result){
  if(!b.cut?.readings)continue;
  const level=b.cut.level,join=b.joins[level];
  const direction=Math.atan2(parts[b.index].points[level][0]-parts[b.index].joins[level][0],
    parts[b.index].joins[level][1]-parts[b.index].points[level][1]);
  for(const side of [0,1]){
   const key=b.key+":"+side;
   append(key,1+side,b.name+(side?" › D":" › G"),join,b.angle+direction*(b.key.includes(":") ? .16 : .60)+(side ? .13 : -.13),
     ages[b.key]??b.cut.readings,key.split(":").length-1);
  }
 }
 return result;
}
export function section(state:Study,key:string,level:number):Study {
 const b=branches(state).find(s=>s.key===key);
 if(state.stage!==3||!b?.ready||b.cut||(level!==0&&level!==1))return state;
 const parent=key.includes(":")?state.cuts[key.slice(0,key.lastIndexOf(":"))]:undefined;
 const cut:Cut={level,readings:0};
 if(parent)cut.frozen=parent.readings;
 return {...state,cuts:{...state.cuts,[key]:cut}};
}
export function advance(state:Study):Study {
 if(state.stage<3)return {...state,stage:state.stage+1};
 const cuts={...state.cuts};
 for(const [key,c] of Object.entries(cuts)){
  if(c.readings<lastReading)cuts[key]={...c,readings:c.readings+1};
 }
 return {...state,cuts};
}
// Rebuild from validated scalars, never deserialize transforms or markup.
export function recover(raw:string|null):Study {
 if(!raw)return initialStudy();
 try {
  const {version,stage,cuts,angles}=JSON.parse(raw);
  if(version!==1||![0,1,2,3].includes(stage)||!record(cuts)||!record(angles))throw Error();
  const valid:Study={stage,cuts:{},angles:{}};
  for(const [key,c] of Object.entries(cuts)){
   if(!/^[0-3](:[01])*$/.test(key)||!record(c)||!(c.level===0||c.level===1)
     ||typeof c.readings!=="number"||!Number.isInteger(c.readings)||c.readings<0||c.readings>lastReading)throw Error();
   const cut:Cut={level:c.level,readings:c.readings};
   if(key.includes(":")){
    const parent=cuts[key.slice(0,key.lastIndexOf(":"))];
    if(!record(parent)||typeof parent.readings!=="number"||typeof c.frozen!=="number"||!Number.isInteger(c.frozen)||c.frozen<4||c.frozen>parent.readings)throw Error();
    cut.frozen=c.frozen;
   }
   valid.cuts[key]=cut;
  }
  const eligible=new Set(branches(valid).filter(b=>b.ready).map(b=>b.key));
  for(const [key,a] of Object.entries(angles)){
   if(!eligible.has(key)||typeof a!=="number"||!Number.isFinite(a)||Math.abs(a)>maxAngle)throw Error();
   valid.angles[key]=a;
  }
  return valid;
 } catch {return initialStudy();}
}
function record(v:unknown):v is Record<string,unknown>{
 return !!v&&typeof v==="object"&&!Array.isArray(v);
}
