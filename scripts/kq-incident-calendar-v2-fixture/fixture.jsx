import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {createKqIncidentCalendarV2} from "@/lib/kq-incident-calendar-v2";
import {createKqIncidentState,queueKqIncidentIntervention,getKqIncidentZoneImpact} from "@/lib/kanab-quest-incidents";
import {kqSettledIncidentRuns} from "@/lib/kanab-quest-incident-schedule";
import {publicKqIncidentRun} from "@/lib/kanab-quest-incident-run";
import {getKqCareProduct} from "@/lib/kanab-quest-care";
import {startKqGame} from "@/lib/kanab-quest-game";
import {createKqWarehouseStarter,getKqWarehouseQuote,getKqWarehouseRunSnapshot} from "@/lib/kanab-quest-warehouse";
import {KqLivingIncidentPanel} from "@/components/placard/KqLivingIncidentPanel";
import "@/components/placard/kq-estran.css";
const kinds=[
 {id:"quiet",name:"Cycle calme",when:p=>p.arrivals.length===0},
 {id:"light",name:"Signal léger",when:p=>p.arrivals.length===1&&p.arrivals[0].initialPressure===15&&["APHIDS","THRIPS"].includes(p.arrivals[0].cause)},
 {id:"marked",name:"Signal marqué",when:p=>p.arrivals.length===1&&p.arrivals[0].initialPressure===30&&["APHIDS","THRIPS"].includes(p.arrivals[0].cause)},
 {id:"two",name:"Cycle à deux fenêtres",when:p=>p.arrivals.length===2}
];
const base=createKqWarehouseStarter(),zones=[{...base.zones[0],id:"north",name:"Bac Nord",x:1,y:1,width:1,height:1}];
const layout=getKqWarehouseQuote({...base,zones}).nextState;
const match={MITES:"CARE-PHYTOSEIULUS",APHIDS:"CARE-COCCINELLA",THRIPS:"CARE-ORIUS",SCIARIDS:"CARE-STRATIOLAELAPS",MILDEW:"airflow"};
const choices={APHIDS:["CARE-APHIDIUS","CARE-CHRYSOPERLA","CARE-COCCINELLA"],THRIPS:["CARE-SWIRSKII","CARE-CHRYSOPERLA","CARE-ORIUS"]};
const cost=code=>getKqCareProduct(code)?.priceCents??0, money=v=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(v/100);
function runFor(kind){
 // Synthetic witness 38 is one of the recorded counter-examples to a one-size-fits-all response.
 const seed=kind.id==="two"?38:Array.from({length:2000},(_,i)=>i).find(i=>kind.when(createKqIncidentCalendarV2(i,1,60)));
 if(seed===undefined)throw Error("Scénario témoin absent");
 const calendarV2=createKqIncidentCalendarV2(seed,1,60),aphids=calendarV2.arrivals.find(a=>a.cause==="APHIDS");
 const simulation={...createKqIncidentState(1),seedKey:seed,extendedSchedule:true,soilSchedule:true,nutritionNeedsEvidence:true,calendarV2,
  ...(aphids?{basilArrival:{day:aphids.day,at:new Date(Date.UTC(2026,6,aphids.day)).toISOString()}}:{})};
 const state={...startKqGame(500,{warehouse:getKqWarehouseRunSnapshot(layout,0,"north"),careInvestigations:true}),incidentVersion:1,incidentSimulation:simulation};
 const run={id:"north",updatedAt:"fictif",plantedDay:1,state,simulation};
 return advance(run,calendarV2.arrivals[0]?.day??10);
}
function advance(run,day){
 if(day<=run.simulation.day)return run;
 const change=kqSettledIncidentRuns([run],Math.min(60,day))[0];
 if(!change)return run;
 return {...run,...change,state:{...run.state,incidentSimulation:change.simulation}};
}
function App(){
 const [kind,setKind]=useState(kinds[1]),[run,setRun]=useState(()=>runFor(kinds[1])),[paid,setPaid]=useState(0),[charges,setCharges]=useState(0);
 const view=publicKqIncidentRun(run.state).incidentView;
 const stats=getKqIncidentZoneImpact(run.simulation,"north");
 const reset=k=>{setKind(k);setRun(runFor(k));setPaid(0);setCharges(0);};
 const act=async(id,action)=>{
  const incident=run.simulation.incidents.find(i=>i.id===id);if(!incident)throw Error("Foyer indisponible");
  const next=queueKqIncidentIntervention(run.simulation,{id:action+":"+id+":"+run.simulation.day,incidentId:id,action});
  const saved={...run,simulation:next,state:{...run.state,incidentSimulation:next}};setRun(saved);return publicKqIncidentRun(saved.state);
 };
 const respond=(observation,cheap)=>{
  const actual=run.simulation.incidents.find(i=>i.id===observation.id);
  if(!actual||actual.pressure===0||observation.awaitingEffect||charges>=4)return;
  const code=cheap?[...(choices[actual.cause]??[match[actual.cause]])].sort((a,b)=>cost(a)-cost(b))[0]:match[actual.cause];
  const receipt="70000000-0000-4000-8000-"+String(charges+1).padStart(12,"0")+":"+actual.id;
  const next=queueKqIncidentIntervention(run.simulation,{id:receipt,incidentId:actual.id,action:code});
  if(next!==run.simulation){setRun({...run,simulation:next,state:{...run.state,incidentSimulation:next}});setPaid(v=>v+cost(code));setCharges(v=>v+1);}
 };
 return <div data-kq-skin="estran"><header className="scene-head"><small>RECETTE PRIVÉE · ÉTAPE 2</small><h1>Que ferais-tu ?</h1><p>Rejoue les situations fictives du vrai moteur. Chaque cas garde le même hasard. Pas d’accès à ta partie.</p></header>
  <div className="scenario" aria-label="Situations témoins">{kinds.map(k=><button key={k.id} aria-pressed={kind.id===k.id} data-situation={k.id} onClick={()=>reset(k)}>{k.name}</button>)}</div>
  <div className="time-controls"><button data-day="1" disabled={run.simulation.day>=60} onClick={()=>setRun(r=>advance(r,r.simulation.day+1))}>Avancer 1 jour</button><button data-day="5" disabled={run.simulation.day>=60} onClick={()=>setRun(r=>advance(r,r.simulation.day+5))}>+ 5 jours</button><button onClick={()=>reset(kind)}>Rejouer</button></div>
  <div id="summary"><div><small>Jour de jeu</small><strong data-sim-day>{run.simulation.day} / 60</strong></div><div><small>Perte irréversible</small><strong>{stats.yieldLoss} %</strong></div><div><small>Charges du témoin</small><strong data-sim-charges>{charges} / 4</strong></div><div><small>Valeur de stock utilisée</small><strong>{money(paid)} jeu</strong></div></div>
  <section className="incident-shell"><KqLivingIncidentPanel key={kind.id} view={view} canAct={run.simulation.day<60} busy={false} onAct={act} labelZone="Bac Nord" labelSector={s=>"Bac Nord · "+(s.x+1)+":"+(s.y+1)}
   renderTreatment={(observation,_target,blocked)=>{
    const actual=run.simulation.incidents.find(i=>i.id===observation.id);
    if(!actual||observation.stage==="controlled")return null;
    const c=[...(choices[actual.cause]??[match[actual.cause]])].sort((a,b)=>cost(a)-cost(b))[0],strong=match[actual.cause];
    const disabled=blocked||observation.awaitingEffect||charges>=4;
    return <><small>Témoin : diagnostic supposé correct. Choisis l’effort.</small><div className="options">
     <button data-response="cheap" disabled={disabled} onClick={()=>respond(observation,true)}>Réponse économe · {money(cost(c))}</button>
     <button data-response="strong" disabled={disabled} onClick={()=>respond(observation,false)}>Renfort · {money(cost(strong))}</button>
    </div></>;
   }}/></section><p className="private-note">Les choix génériques ne sont disponibles que dans cet essai d’équilibrage. Le jeu réel conserve ses observations, produits, coûts et réserves. Les résultats représentent exclusivement des points fictifs du jeu.</p>
 </div>;
}
createRoot(document.querySelector("#root")).render(<App/>);
