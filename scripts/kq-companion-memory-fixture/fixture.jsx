import {useState} from "react";
import {createRoot} from "react-dom/client";
import {KqBedCompanions} from "@/components/placard/KqBedCompanions";
import board from "@/components/placard/KqWarehousePilotage.module.css";
import "./fixture.css";

const living={id:"living",species:"thyme",container:"bed",position:1,stage:"flowering",biomass:60,water:70,cover:50,roots:20,flowers:2,plantedAt:"2026-07-01"};
const expired={...living,id:"expired",species:"basil",position:0,stage:"senescent",biomass:12};
const pot={...expired,id:"pot",species:"alyssum",position:2,container:"pot",biomass:6};
const seed={area:1,volumeMl:250000,revision:7,cycles:4,covered:true,springtails:false,careDue:false,feedReadyAt:null,reserve:2,
 companions:[expired,living,pot],companionLitter:{fresh:0,processed:2,nitrogenCredited:0}};
function Fixture(){
 const [bed,setBed]=useState(seed),[pending,setPending]=useState(null),[events,setEvents]=useState([]);
 const choose=(cmd,label,result)=>setPending({cmd,label,result});
 function confirm(){
  if(!pending)return;
  const {cmd}=pending;
  if(cmd.action==="bed-companion-remove"){
   setBed(old=>({...old,revision:old.revision+1,companions:old.companions.filter(p=>p.id!==cmd.companionId)}));
  }
  setEvents(old=>[...old,cmd]);setPending(null);
 }
 const confirmation=pending&&<div data-bed-confirmation><p>{pending.label}</p><div>
  <button type="button" onClick={()=>setPending(null)}>Annuler</button><button type="button" onClick={confirm} data-primary>Confirmer fictivement</button>
 </div><span className="fixture-only">Aucune requête envoyée</span></div>;
 return <main className={board.board}><h1>Habitants · compagnes</h1><p className="fixture-only">Données de jeu fictives · aucune action réelle</p>
  <KqBedCompanions bed={bed} zoneId="bac" options={{potCents:300,prices:{basil:500,thyme:400,alyssum:200,"white-clover":100}}} cash={900} disabled={!!pending}
    choose={choose} confirmation={confirmation} pendingId={pending?.cmd.companionId}/>
  <div data-fixture-state={JSON.stringify({bed,pending,events,cash:900})} hidden/>
 </main>;
}
createRoot(document.getElementById("root")).render(<Fixture/>);
