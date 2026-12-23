import type { Branch, Point, Study } from "./kq-four-study";

export type NodalFlower = { induction:number; bloom:number; fill:number };
export type NodalFlowerModel = { version:1; sites:Record<string,NodalFlower> };
export type NodalAttachment = {
 id:string; parent:string; point:Point; sample:Point; side:-1|1;
 tier:number; scale:number; angle:number; childKey?:string;
};
export const KQ_NODAL_SHARE=.1; // budget partition in fictional game units only
const empty={induction:0,bloom:0,fill:0};

// Explicit opt-in for the isolated game trial, never inferred from an old save.
export function withNodalFlowerModel(s:Study):Study {
 if(s.nodalFloral)return s;
 if(s.progress["2"]===undefined || s.flowering || Object.keys(s.blooms).length ||
    Object.keys(s.induction).length || Object.keys(s.florets).length)throw new Error("Nodal trial requires a fresh natural study");
 return {...s,nodalFloral:{version:1,sites:{}}};
}
export function nodalAttachments(b:Branch):NodalAttachment[] {
 if(!b.pose||!b.scale)return [];
 const pose=b.pose;
 return (pose.attachments??[]).flatMap(({tier,point,sides})=>{
  const level=tier===0?0:tier===pose.upper?1:undefined;
  return ([-1,1] as const).flatMap(side=>{
   const node=b.nodes.find(n=>n.level===level&&n.side===side);
   if(level!==undefined&&(!node||node.status==="removed"))return [];
   const offset=.38*pose.width*side;
   const p:Point=node?.p??sides?.[Number(side===1)]??[point[0]+Math.cos(pose.heading)*offset,point[1]+Math.sin(pose.heading)*offset];
   return [{id:b.key+"#"+tier+(side===1?"R":"L"),parent:b.key,point:p,sample:p,side,tier,
    scale:b.scale,angle:pose.heading+side*.55,childKey:node?.childKey}];
  });
 });
}
export function nodalValue(s:Study,id:string):NodalFlower {
 return s.nodalFloral?.sites[id]??empty;
}
export function retainNodalFlowers(s:Study,axes:Branch[]):Study {
 if(!s.nodalFloral)return s;
 const alive=new Set(axes.flatMap(nodalAttachments).map(n=>n.id));
 const sites=Object.fromEntries(Object.entries(s.nodalFloral.sites).filter(([id])=>alive.has(id)));
 return {...s,nodalFloral:{version:1,sites}};
}
export function isNodalFlowerModel(value:unknown):value is NodalFlowerModel {
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const v=value as Partial<NodalFlowerModel>;
 if(v.version!==1||Object.keys(v).length!==2||!v.sites||typeof v.sites!=="object"||Array.isArray(v.sites))return false;
 const entries=Object.entries(v.sites);
 return entries.length<=65536&&entries.every(([key,f])=>{
  if(key.length>768||!/^[0-3](?::[0-3])*#[0-3][LR]$/.test(key)||!f||typeof f!=="object"||Array.isArray(f)||Object.keys(f).length!==3)return false;
  const {induction,bloom,fill}=f;
  return [induction,bloom,fill].every(x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1)
   &&induction>0&&fill<=bloom&&(bloom===0||induction===1&&fill>0);
 });
}
