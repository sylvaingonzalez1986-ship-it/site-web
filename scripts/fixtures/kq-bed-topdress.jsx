import React from "react";
import {createRoot} from "react-dom/client";
import {KqLivingBedControls} from "@/components/placard/KqLivingBedControls";
import "@/components/placard/kq-estran.css";

const bench={writes:[]};
window.kqTopdress=bench;
const k="topdress-ui-v1";
const at="2026-12-17T14:00:00Z";
const actionAt="2026-12-17T15:00:00Z";
const mulch={code:"straw",since:"2026-12-16T12:00:00Z",until:"2026-12-27T12:00:00Z",active:true};
const option=(n,p,k,priceCents)=>({nutrients:{n,p,k},priceCents,days:10,slow:6,matter:2,food:1,collectMinutes:null});
const all={
 straw:option(2,2,9,450),"terralba-comfrey":option(5,4,8,825),"terralba-nettle":option(7,2,6,590),
 "kitchen-compost":option(8,6,7,650)
};
const baseFetch=window.fetch.bind(window);
window.fetch=(url,options={})=>{
 if(!String(url).includes("/warehouse/medium"))return baseFetch(url,options);
 let record=JSON.parse(localStorage.getItem(k)||"null");
 if(options.method==="POST"){
  const cmd=JSON.parse(options.body);bench.writes.push(cmd);
  if(cmd.action!=="bed-topdress"||cmd.material!=="terralba-comfrey"||cmd.origin!=="stock"||cmd.expectedCents!==0||cmd.expectedMinutes!==30||record)
   return Promise.resolve(Response.json({error:"Le devis ou l’état du bac a changé."},{status:409}));
  record={code:cmd.material,since:actionAt,layer:{decomposedPercent:0,remaining:{n:5,p:4,k:8},released:{n:0,p:0,k:0}}};
  localStorage.setItem(k,JSON.stringify(record));
 }
 const habitat={active:true,pressure:"none",samples:3,water:66,airIndex:51,airNow:false};
 const body={
  zones:[{id:"north",name:"Bac Nord",area:2,running:true}],cashCents:20000,inventory:{},rules:{ingredients:{}},
  livingSoil:{requiredZoneIds:["north"],mlPerM2:250000,compostFree:0,mycorrhizaAvailable:true,topdressAvailable:true,mulchDuringCulture:true,
   mulchOptions:all,mulchStock:{"terralba-comfrey":record?0:2},mulchWorkMinutes:record?90:120,beds:{north:{
    area:2,volumeMl:500000,revision:record?4:3,cycles:0,covered:true,springtails:false,reserve:2,careDue:false,feedReadyAt:null,
    mulch,topdress:record,timeline:{events:[]},colonies:{habitat,worms:{points:0,status:"absent",capacity:4},springtails:{points:0,status:"absent",capacity:4}},
   }}}
 };
 return Promise.resolve(Response.json(body,{headers:{Date:new Date(at).toUTCString(),"X-Kq-Medium-Account":"topdress-fixture"}}));
};
const reading=(demand,taken)=>({at,demand,taken,availableBefore:taken,remaining:0,credited:0,surfaceTaken:0,status:"short",deficiencyActive:false,shortStreak:1});
const cycle={version:1,profileVersion:2,plantedAt:"2026-12-15T12:00:00Z",stage:"growth",events:[
 {kind:"growth",id:"growth",opensAt:at,closesAt:"2026-12-20T12:00:00Z",status:"available",
  rootNitrogen:reading(6,3),rootPK:{p:reading(6,0),k:reading(8,0)},rootMg:reading(3,0)}
]};
createRoot(document.querySelector("#root")).render(<main data-kq-skin="estran"><KqLivingBedControls zoneId="north"
 careInsideCutaway cultureCycle={cycle} cultureServerNow={Date.parse(at)} cultureStage="Croissance" disabled={false}
 preparations={{state:{cashCents:20000,items:["CARE-TERRALBA-LC1","CARE-TERRALBA-RI1"].map(code=>({
   kind:"consumable",code,availableQuantity:0,reservedQuantity:0,packPriceCents:690,chargesPerPack:code.endsWith("LC1")?10:1,
 }))},busy:false,uncertain:false,act:()=>{throw new Error("Achat non sollicité");}}}
 onOpenHealth={()=>{bench.examine=true;}} onPaid={()=>{}} onOpenNutrition={code=>{bench.liquid=code;}}/></main>);
