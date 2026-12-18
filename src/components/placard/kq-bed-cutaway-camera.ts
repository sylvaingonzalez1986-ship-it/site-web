import {KQ_BED_SEAM,KQ_BED_SKY} from "./kq-bed-canopy";
export const KQ_CUTAWAY_WIDTH=1000,KQ_CUTAWAY_BOTTOM=520;
export type KqCutawayCamera={x:number;y:number;zoom:number};
export type KqCutawayView="whole"|"canopy"|"surface"|"soil";
type Size={width:number;height:number};
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));
export const kqCutawayScale=(s:Size)=>Math.min(s.width/KQ_CUTAWAY_WIDTH,s.height/KQ_CUTAWAY_BOTTOM);
export function kqCutawayMinimum(s:Size,hasCanopy:boolean){
 return hasCanopy?Math.min(1,s.height/(KQ_CUTAWAY_BOTTOM-KQ_BED_SKY)/kqCutawayScale(s)):1;
}
export function kqCutawayBounds(cam:KqCutawayCamera,s:Size,hasCanopy:boolean):KqCutawayCamera{
 const scale=kqCutawayScale(s)*cam.zoom;
 if(!(scale>0))return cam;
 const top=hasCanopy?KQ_BED_SKY:0,bottom=KQ_CUTAWAY_BOTTOM;
 const x=Math.min(s.width/(2*scale),500);
 // Soft vertical margins keep the canopy and the soil selectable behind
 // safe-area chrome without ending the drag at a bar-covered edge.
 const y=Math.min(s.height/(2*scale)*.70,180);
 return {...cam,x:clamp(cam.x,x,1000-x),y:clamp(cam.y,top+y,bottom-y)};
}
export function kqCutawayPreset(slot:KqCutawayView,s:Size,hasCanopy:boolean,tipY?:number):KqCutawayCamera {
 if(!hasCanopy)return {x:500,y:260,zoom:1};
 if(slot==="whole")return {x:500,y:(KQ_BED_SKY+KQ_CUTAWAY_BOTTOM)/2,zoom:kqCutawayMinimum(s,true)};
 const base=kqCutawayScale(s),portrait=s.height>=s.width;
 const juvenile=tipY!==undefined&&tipY>75;
 const zoom=slot==="canopy"?Math.min(s.width/(juvenile?142:375),s.height/(juvenile?185:425))/base:
   slot==="soil"?1:portrait?clamp(s.height/(base*640),1.37,3.8):1;
 const y=slot==="canopy"?(tipY===undefined?-106:(tipY+KQ_BED_SEAM)/2):slot==="soil"?260:KQ_BED_SEAM+28;
 return kqCutawayBounds({x:500,y,zoom:Math.max(kqCutawayMinimum(s,true),zoom)},s,true);
}

/** Leave room for touch targets and the compact footer in the visual trial. */
export function kqCutawayTrainingPreset(s:Size,tipY?:number):KqCutawayCamera{
 const canopy=kqCutawayPreset("canopy",s,true,tipY);
 return kqCutawayBounds({...canopy,y:canopy.y+(s.height>s.width?29:19),zoom:Math.max(kqCutawayMinimum(s,true),canopy.zoom*.83)},s,true);
}
