import {useState} from "react";
import {createRoot} from "react-dom/client";
import {KqBedMulchPanel} from "@/components/placard/KqBedMulchPanel";
import {KqBedCompanions} from "@/components/placard/KqBedCompanions";
import {KqBedResourceReading} from "@/components/placard/KqBedResourceReading";
import board from "@/components/placard/KqWarehousePilotage.module.css";
import type {KqLivingBed,KqMediumSnapshot,KqMediumCommand} from "@/lib/kq-medium-recipes";
import "./fixture.css";

const v=(n:number)=>({n,p:n,k:n,mg:n});
const basic:KqLivingBed={
 area:1,volumeMl:250000,revision:7,cycles:2,covered:false,springtails:false,careDue:false,feedReadyAt:null,reserve:2,
 companions:[{id:"57957754-66af-4777-a2d3-da7b48dec8f8",species:"white-clover",container:"bed",position:0,stage:"flowering",biomass:60,cover:55,roots:50,flowers:2,water:70,plantedAt:"2026-07-01T00:00:00Z"}],
 resources:{version:1,legacy:false,projected:true,opening:v(10),inputs:v(2),available:v(4),slow:v(3),plant:v(2),
  companionUptake:v(1),exports:v(2),observed:{p:0,k:0},nextStep:0,mycoTakenP:0,savedN:0,surfaceTakenN:0,compostSteps:0},
 recyclingV3:{pending:v(1),released:v(1),nextAt:"2026-12-24T12:00:00Z",awaiting:false}
};
const common={days:10,slow:12,matter:2,food:2,nutrients:{n:6,p:3,k:4}};
const living:NonNullable<KqMediumSnapshot["livingSoil"]>={mlPerM2:250000,springtailPriceCents:450,compostFree:0,beds:{bac:basic},mulchMixAvailable:true,mulchWorkMinutes:720,
 mulchStock:{leaves:1,straw:0.25,chips:0},mulchOptions:{
 leaves:{...common,priceCents:500,collectMinutes:105},straw:{...common,priceCents:450,collectMinutes:90},chips:{...common,priceCents:650,collectMinutes:150}
 } as NonNullable<KqMediumSnapshot["livingSoil"]>["mulchOptions"]};
function Fixture(){
 const [active,setActive]=useState("mulch"),[last,setLast]=useState<{cmd:KqMediumCommand;label:string;result:string}|null>(null);
 const choose=(cmd:KqMediumCommand,label:string,result:string)=>setLast({cmd,label,result});
 return <main className={board.board}><h1>Mon bac V3 <small> · données fictives</small></h1>
 <nav aria-label="Panneaux de la recette">{[["mulch","Paillage"],["companions","Compagnes"],["resources","Nutrition"]].map(([key,title])=><button type="button" className={board.control} key={key} aria-pressed={key===active} onClick={()=>{setLast(null);setActive(key)}}>{title}</button>)}</nav>
 {active==="mulch"&&<KqBedMulchPanel embedded bed={basic} living={living} zoneId="bac" running={false} cash={10000} busy={false} choose={choose} refresh={()=>{}}/>}
 {active==="companions"&&<KqBedCompanions bed={basic} zoneId="bac" cash={10000} disabled={false} options={{potCents:300,prices:{"white-clover":100,basil:100}}} choose={choose}/>}
 {active==="resources"&&<KqBedResourceReading bed={basic} panel="reserve"/>}
 {last&&<section aria-label="Commande fictive de confirmation" data-command={JSON.stringify(last)}><h2>Confirmation</h2><p>{last.label}</p><p>Simulation locale : aucune requête envoyée.</p></section>}
 </main>;
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
