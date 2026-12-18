import React from "react";
import {createRoot} from "react-dom/client";
import {KqBedEcosystem} from "@/components/placard/KqBedEcosystem";
import {kqBedCanopyFrame,kqBedCanopyLayout} from "@/components/placard/kq-bed-canopy";
import {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";
import {kqCutawayTrainingPreset,kqCutawayScale} from "@/components/placard/kq-bed-cutaway-camera";
import {trainingArtPoint,trainingArtTop} from "@/components/placard/kq-bed-light-trial";
import {EMPTY_KQ_BED_TRAINING} from "@/components/placard/kq-bed-training";
import "@/components/placard/kq-estran.css";

const event={kind:"growth",opensAt:"2026-12-17T06:00:00Z",closesAt:"2026-12-17T23:59:59Z",status:"available"};
const cycle={version:1,plantedAt:"2026-12-16T08:00:00Z",stage:"growth",events:[event]};
const initialNow=Date.parse("2026-12-17T16:30:00Z");
let displayedNow=initialNow;
const bed={area:1,volumeMl:250000,revision:1,cycles:0,covered:true,reserve:2,careDue:false,feedReadyAt:null,
 mulch:{code:"straw",since:event.opensAt,until:event.closesAt,active:true},timeline:{events:[]}};
window.kqTrainingWitness={
  apexPoint(){return this.point("apex");},
  point(id){
   const el=document.querySelector('[data-bed-ecosystem] canvas[role=img]');
   const rect=el.getBoundingClientRect(),size={width:el.width,height:el.height};
   const v2=new URL(location.href).searchParams.has("v2");
   const layout=v2?kqBedCanopyLayout(kqBedCanopyFrame(kqBedVisualGrowth(true,cycle,displayedNow)),0,EMPTY_KQ_BED_TRAINING):null;
   const tip=layout?.tip??trainingArtPoint(id);
   const cam=kqCutawayTrainingPreset(size,layout?.tip.y??trainingArtTop), s=kqCutawayScale(size)*cam.zoom;
   return {x:rect.left+(size.width/2+(tip.x-cam.x)*s)*rect.width/size.width,
    y:rect.top+(size.height/2+(tip.y-cam.y)*s)*rect.height/size.height};
  }
};
function Trial(){
 const [serverNow,setNow]=React.useState(initialNow);
 React.useLayoutEffect(()=>{displayedNow=serverNow;},[serverNow]);
 return <main data-kq-skin="estran"><KqBedEcosystem bed={bed} zoneId="bac-essai"
  running cycle={cycle} serverNow={serverNow} observedAt={serverNow}
  onVisualTrainingObservation={()=>setNow(t=>Math.min(Date.parse("2026-12-17T23:10:00Z"),t+3*3600000))}
  visualTrainingTrial={!new URL(location.href).searchParams.has("control")}
  visualFreeCutTrial={new URL(location.href).searchParams.has("libre")}
  visualLightTrial={!new URL(location.href).searchParams.has("control")&&!new URL(location.href).searchParams.has("v2")&&!new URL(location.href).searchParams.has("libre")}/></main>;
}
createRoot(document.querySelector("#root")).render(<Trial/>);
