import type {KqCareSector} from "./kanab-quest-care-spatial";

export type KqPbiPlacement={medium:"soil"|"canopy";x:number;y:number};
export type KqPbiOrigin=KqPbiPlacement&{at:string};
export function kqPbiMedium(code:string){return code==="CARE-STRATIOLAELAPS"?"soil":"canopy";}
export function isKqPbiPlacement(p:unknown):p is KqPbiPlacement{
 if(!p||typeof p!=="object"||Array.isArray(p))return false;
 const {medium,x,y}=p as KqPbiPlacement;
 return Number.isInteger(x)&&Number.isInteger(y)
  &&(medium==="soil"?x>=60&&x<=940&&y>=132&&y<=510:medium==="canopy"&&x>=205&&x<=795&&y>=-390&&y<=116);
}
/** The cutaway is a view of the front row, not a way to target hidden sectors. */
export function kqPbiPlacementSector(sectors:readonly KqCareSector[],zoneId:string,placement:KqPbiPlacement){
 const front=sectors.filter(s=>s.zoneId===zoneId&&s.y===0).sort((a,b)=>a.x-b.x);
 return front[Math.min(front.length-1,Math.floor(placement.x/1000*front.length))];
}
