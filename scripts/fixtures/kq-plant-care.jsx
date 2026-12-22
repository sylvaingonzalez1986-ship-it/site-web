import React from "react";
import {createRoot} from "react-dom/client";
import {KqLivingBedControls} from "@/components/placard/KqLivingBedControls";
import "@/components/placard/kq-estran.css";
const start=Date.UTC(2026,11,17,6);
const at=h=>new Date(start+h*3600000).toISOString();
const cycle={version:1,plantedAt:at(-24),stage:"growth",events:["installation","growth","flowering","maturation","harvest"].map((kind,i)=>({kind,opensAt:at([-10,0,18,24,30][i]),closesAt:at([-1,17,23,29,33][i]),status:"available"}))};
if(new URL(location.href).searchParams.has("legacy"))cycle.legacyStartedAt=at(-24);
if(new URL(location.href).searchParams.has("deficient")){
 cycle.rootNitrogenVersion=1;
 cycle.events[1].rootNitrogen={at:at(0),demand:7,availableBefore:0,credited:0,taken:0,remaining:0,shortStreak:2,deficiencyActive:true,status:"deficient"};
}
createRoot(document.querySelector("#root")).render(<main data-kq-skin="estran">
 <KqLivingBedControls zoneId="bac-essai" pbiRunId="11111111-2222-4333-8444-555555555555" disabled={false}
  cultureCycle={cycle} cultureServerNow={Date.parse(at(Number(new URL(location.href).searchParams.get("hour"))))} onPaid={()=>{}}/>
</main>);
