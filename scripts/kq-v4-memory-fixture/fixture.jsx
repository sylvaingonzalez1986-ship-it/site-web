import React from "react";
import {createRoot} from "react-dom/client";
import {KqLivingBedControls} from "@/components/placard/KqLivingBedControls";
import "@/components/placard/kq-estran.css";
import readings from "./readings.json";
const key=new URLSearchParams(location.search).get("state")||"reprise";
const bed=readings[key]??readings.reprise;
const active=key==="reprise"||key==="semis";
const actionDate=bed.timeline.checkpoint?.at??"2026-12-24T00:00:00Z";
const compare=new URLSearchParams(location.search).has("comparison");
// UI-only witness for navigation through the real Mon bac entry: these
// marker dates/counts are synthetic. Never used as engine evidence.
const testMarkers=Array.from({length:6},(_,i)=>({kind:i%2?"close":"sow",at:new Date(Date.UTC(2026,0,i+1)).toISOString(),runId:"ui-"+Math.floor(i/2),water:40+i,worms:i}));
const archive=compare?testMarkers:bed.timeline.events.filter(e=>e.kind==="sow"||e.kind==="close");
const snapshot={zones:[{id:"bac",name:"Bac témoin",area:bed.area,running:active}],cashCents:20000,inventory:{},rules:{ingredients:{}},
 livingSoil:{requiredZoneIds:["bac"],mlPerM2:250000,compostFree:0,beds:{bac:{...bed,...(compare?{cycles:3}:{}),...(new URLSearchParams(location.search).has("legacy")?{}:{cycleMemory:archive})}}}};
const original=window.fetch.bind(window);
window.kqReceiptWrites=0;
window.fetch=(url,options={})=>{
 if(!String(url).includes("/warehouse/medium"))return original(url,options);
 if(options.method==="POST"){window.kqReceiptWrites++;return Promise.resolve(Response.json({error:"Essai en lecture seule"},{status:403}));}
 return Promise.resolve(Response.json(snapshot,{headers:{Date:new Date(actionDate).toUTCString(),"X-Kq-Medium-Account":"memory-fixture"}}));
};
createRoot(document.querySelector("#root")).render(<main data-kq-skin="estran"><h1>Mon bac · Recette privée</h1><p>{compare?"Relevés synthétiques de contrôle de l’entrée graphique.":"Relevés du moteur isolé, sans connexion à une partie."}</p>
 <KqLivingBedControls zoneId="bac" cultureStage={active?"Croissance":undefined} cultureServerNow={Date.parse(actionDate)} disabled={false}
 careInsideCutaway onPaid={()=>{}} onOpenWater={()=>{}}/></main>);
