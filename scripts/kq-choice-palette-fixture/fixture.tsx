import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import "@/app/globals.css";
import "@/components/placard/kq-estran.css";
import "@/components/placard/kq-typography.css";
import {KqBedLifeMenu} from "@/components/placard/KqBedLifeMenu";
import {KqBedAirPanel} from "@/components/placard/KqBedAirPanel";
import {KqCultureCarousel,type KqCulturePanelId} from "@/components/placard/KqCultureCarousel";
import {KqStaffCarousel,type KqStaffPanelId} from "@/components/placard/KqStaffCarousel";
import {WarehouseModules,type KqWarehouseModule} from "@/components/placard/KqWarehousePilotage";
import {KqFarmRoomSwitch} from "@/components/placard/KqFarmRoomSwitch";
import {KqSchoolHome} from "@/components/placard/KqSchoolHome";
import {KqMarketHub} from "@/components/placard/KqMarketHub";
import {KqTutorialApiProvider,createKqTutorialApi} from "@/components/placard/KqTutorialApiContext";
import {createKqOperationsLesson,applyKqOperationsRequest} from "@/lib/kanab-quest-operations-lesson";
import {ArenaNavigation} from "@/components/contest/ArenaNavigation";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
const commerce=createKqOperationsLesson("market");
const api=createKqTutorialApi(async (input,init)=>{
 if(init?.method&&init.method!=="GET")return Response.json({error:"Écriture interdite"},{status:403});
 const url=new URL(String(input),location.origin);
 try{return Response.json(applyKqOperationsRequest(commerce,{path:url.pathname+url.search,method:"GET",body:{}}).payload);}
 catch{return Response.json({error:"Non prévu"},{status:404});}
});
api.isTutorial=false;
const bed={area:5,volumeMl:1250000,revision:1,cycles:1,covered:true,worms:true,springtails:true,reserve:2,careDue:false,feedReadyAt:null} as KqLivingBed;
const culture=[["play","Suivi"],["care","Soins"],["cards","Cartes"],["harvest","Récolte"],["journal","Journal"],["rules","Repères"],["charges","Charges"]] as const;
const staff=[["overview","Bilan"],["team","Équipe"],["planning","Planning"],["production","Production"],["candidates","Candidats"],["payroll","Paie"]] as const;
function App(){
 const [active,setActive]=useState<KqWarehouseModule>("production"),[cult,setCult]=useState<KqCulturePanelId>("play"),[person,setPerson]=useState<KqStaffPanelId>("overview"),[room,setRoom]=useState<"warehouse"|"drying"|"storage">("warehouse"),[locked,setLocked]=useState(false);
 const view=new URLSearchParams(location.search).get("view")||"palette";
 const copy=(label:string)=><p>{label} · données fictives de recette</p>;
 return <main className="fixture-main" data-kq-skin="estran" data-kq-signage="current">
 <h1>Recette privée · {view}</h1>
 {view==="palette"?<><div data-kq-palette="choices" style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:6}}>{Array.from({length:12},(_,i)=><button type="button" key={i} style={{padding:12,minHeight:50}} aria-pressed={i===0}>Choix {i+1}</button>)}</div><button data-disable-toggle onClick={()=>setLocked(v=>!v)}>Verrouiller</button></>:null}
 {view==="bac"?<><KqBedLifeMenu bed={bed} locked={locked} fauna={copy("Faune")} microbes={copy("Microbes")} companions={copy("Compagnes")} auxiliaries={copy("PBI")} extras={null}/><KqBedAirPanel bed={bed} onBack={()=>{}} onMix={()=>{}}/></>:null}
 {view==="culture"?<KqCultureCarousel panels={culture.map(([id,label])=>({id,label,content:copy(label)}))} activeId={cult} onChange={setCult}/>:null}
 {view==="personnel"?<KqStaffCarousel panels={staff.map(([id,label])=>({id,label,art:"help-accounts",content:copy(label)}))} activeId={person} onChange={setPerson} disabled={locked}/>:null}
 {view==="entrepot"?<><div onClick={e=>{const a=(e.target as HTMLElement).closest<HTMLAnchorElement>("[data-farm-room]");if(a){e.preventDefault();setRoom(a.dataset.farmRoom as typeof room);}}}><KqFarmRoomSwitch current={room}/></div><WarehouseModules id="fixture-rooms" active={active} disabled={locked} onOpen={setActive}/></>:null}
 {view==="commerce"?<KqTutorialApiProvider api={api}><KqMarketHub onOpenShop={()=>{}} embedded/></KqTutorialApiProvider>:null}
 {view==="ecole"?<KqSchoolHome onChoose={()=>{}}/>:null}
 {view==="arene"?<ArenaNavigation activeView="jouer"/>:null}
 </main>;
}
createRoot(document.getElementById("root")!).render(<App/>);
