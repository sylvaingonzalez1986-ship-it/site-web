import React from "react";
import {createRoot} from "react-dom/client";
import {KqLivingBedControls} from "@/components/placard/KqLivingBedControls";
import "@/components/placard/kq-estran.css";

const args=new URLSearchParams(location.search);
const fauna=args.has("faune"),connected=args.has("sauvegarde");
const bench={index:fauna&&args.has("refuge")?2:args.has("final")?1:0,post:0,refresh:()=>{},refreshSame:()=>{}};
window.kqNutrients=bench;
const scenario=window.kqNutrientWitness.find(x=>x.mode===(fauna?"comfrey-woodlice":"comfrey-root-only"));
const firstFauna=scenario.history[0];
const first=fauna?{
 ...firstFauna,stage:"installation",released:scenario.deposited?.layer??{decomposedPercent:0,released:{n:0,p:0,k:0}},
 habitat:undefined,n:{...firstFauna.n,at:scenario.deposited?.at??new Date(Date.parse(firstFauna.n.at)-86400000).toISOString()},
}:null;
const witness=fauna?[first,...scenario.history]:scenario.history.slice(1);
const time=index=>Date.parse(witness[index].n.at)+60_000;
const crop=new Date(time(0)-15*86400000).toISOString();
const baseFetch=window.fetch.bind(window);
const pathHasHabitat=url=>String(url).includes("habitat=1");
window.fetch=(url,options={})=>{
 if(!String(url).includes("/warehouse/medium"))return baseFetch(url,options);
 if(options.method&&options.method!=="GET")bench.post++;
 const h=witness[bench.index];
 if(connected){
  const payload=structuredClone(h.routeSnapshot);
  if(!payload)throw Error("La recette connectée attend le corps de la vraie route GET.");
  if(!pathHasHabitat(url))delete payload.livingSoil.beds.bac.cultureObservation;
  return Promise.resolve(Response.json(payload,{headers:{Date:new Date(time(bench.index)).toUTCString(),"X-Kq-Medium-Account":"route-test-save"}}));
 }
 return Promise.resolve(Response.json({
  zones:[{id:"fixture",name:"Bac témoin",area:1,running:true}],cashCents:19000,inventory:{},rules:{ingredients:{}},
  livingSoil:{...(fauna?{mulchOptions:{leaves:{priceCents:500,collectMinutes:30,days:10,slow:15,matter:3,food:4}}}:{}),requiredZoneIds:["fixture"],mlPerM2:250000,compostFree:0,beds:{fixture:{
   area:1,volumeMl:250000,revision:1,cycles:0,covered:true,springtails:false,reserve:2,careDue:false,feedReadyAt:null,
   timeline:{events:[]},mulch:{code:"terralba-comfrey",since:crop,until:new Date(time(1)+86400000).toISOString(),active:true},
   mulchNutrients:{layer:h.released,returned:h.released.released},nitrogen:h.account,
   ...(h.habitat?{colonies:{observation:{woodlice:"tracked"},
    worms:{points:0,status:"absent",capacity:4},springtails:{points:0,status:"absent",capacity:4},
    woodlice:{points:2,status:"steady",capacity:4},habitat:h.habitat}}:{})
  }}}
 },{headers:{Date:new Date(time(bench.index)).toUTCString(),"X-Kq-Medium-Account":"route-test"}}));
};
function Fixture(){
 const [index,setIndex]=React.useState(bench.index),[revision,setRevision]=React.useState(0);
 React.useLayoutEffect(()=>{
  bench.refresh=()=>{
   bench.index=1;
   if(connected){document.dispatchEvent(new Event("visibilitychange"));return;}
   setIndex(1);setRevision(n=>n+1);
  };
  bench.refreshSame=()=>{if(connected)document.dispatchEvent(new Event("visibilitychange"));else setRevision(n=>n+1);};
  return ()=>{bench.refresh=()=>{};bench.refreshSame=()=>{};};
 },[]);
 const h=witness[index];
 const expectedStages=["installation","growth","flowering","maturation","harvest"];
 const cycle={version:1,profileVersion:2,plantedAt:crop,stage:h.stage,rootNitrogenVersion:1,
  events:expectedStages.map((kind,i)=>({kind,id:kind,opensAt:new Date(Date.parse(crop)+i*4*86400000).toISOString(),
   closesAt:new Date(Date.parse(crop)+(i+1)*4*86400000).toISOString(),status:"available",
   ...(kind===h.stage?{rootNitrogen:h.n}: {})}))};
 const propCycle=connected?witness[0].routeSnapshot.livingSoil.beds.bac.cultureObservation.cycle:cycle;
 return <main data-kq-skin="estran"><KqLivingBedControls careInsideCutaway cultureCycle={propCycle} cultureServerNow={time(index)}
  refreshRevision={revision} cultureStage="Floraison" zoneId={connected?"bac":"fixture"} onPaid={()=>{}} disabled={false}/></main>;
}
createRoot(document.querySelector("#root")).render(<Fixture/>);
