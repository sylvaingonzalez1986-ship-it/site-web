import {kqCutawayPreset,kqCutawayScale,kqCutawayMinimum,kqCutawayBounds} from "./kq-bed-cutaway-camera";
import {KQ_BED_SEAM} from "./kq-bed-canopy";

// Leave the upper strip free of plant tips on a phone. Keep a substantial
// portion of the root system visible and never zoom in on a shortened plant.
export function openingPlantFrame(s:{width:number;height:number},plantHeight:number){
 const surface=kqCutawayPreset("surface",s,true);
 if(!(plantHeight>0))return surface;
 const portrait=s.height>=s.width;
 const scale=kqCutawayScale(s);
 const pad=portrait?(s.width/s.height<.61?.13:.15):.19;
 const ceiling=KQ_BED_SEAM-plantHeight;
 const room=s.height*(.5-pad);
 const zoom=Math.max(kqCutawayMinimum(s,true),Math.min(surface.zoom,
  s.height*(portrait?.405:.39)/(plantHeight*scale),s.width*.79/(plantHeight*scale)));
 const y=Math.min(surface.y,ceiling+room/(scale*zoom));
 return kqCutawayBounds({...surface,y,zoom},s,true);
}
