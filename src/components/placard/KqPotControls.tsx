"use client";
import {useState} from "react";
import type {KqMediumCommand,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import {getKqPotSelection} from "@/lib/kq-pot-selection";
import board from "./KqWarehousePilotage.module.css";
import styles from "./KqTcoWorkbench.module.css";

const litres=(ml:number)=>`${(ml/1000).toLocaleString("fr-FR")} L`;
export function KqPotControls({view,busy,confirm,targetZoneId}:{view:KqMediumSnapshot;busy:boolean;targetZoneId?:string;
 confirm:(x:{cmd:KqMediumCommand;label:string;result:string})=>void}){
 const [picked,setPick]=useState("root-brown-38");
 const [zoneId,setZoneId]=useState("");
 const pots=view.pots;
 if(!pots)return null;
 const choices=getKqPotSelection(pots);
 const choice=choices.find(item=>item.code===picked)??choices.find(item=>item.code==="root-brown-38")??choices[0];
 if(!choice)return null;
 const {code:pick,model}=choice;
 const zones=view.zones.filter(z=>!z.running&&!view.livingSoil?.beds[z.id]);
 const zone=targetZoneId ? zones.find(z=>z.id===targetZoneId) : zones.find(z=>z.id===zoneId)??zones[0];
 const current=zone?pots.zones[zone.id]?.nextModel:null;
 const stock=pots.stock[pick];
 return <details>
  <summary>Anciens pots en réserve</summary>
  <p>Réserve les pots avant le substrat. Ils retournent au stock à la fin de la culture.</p>
  <label>Contenant<select value={pick} onChange={event=>setPick(event.target.value)}>{choices.map(({code,model})=>
   <option key={code} value={code}>{model.name} · {litres(model.mlPerPot)}</option>)}</select></label>
  <p>{model.dryRatePercent>100?"Sèche plus vite, demande moins de substrat.":model.dryRatePercent<100?"Sèche plus lentement, demande plus de substrat.":"Rythme de séchage habituel."} {model.sideOpening&&" Ouverture latérale pour simplifier le rempotage."} {stock?.free??0} libre(s) sur {stock?.total??0}.</p>
  {zone?<div className={styles.card}>
   {targetZoneId ? <p>Support : {zone.name} · {zone.area} m².</p> : <label>Prochain semis<select value={zone.id} onChange={event=>setZoneId(event.target.value)}>
    {zones.map(z=><option key={z.id} value={z.id}>{z.name} · {z.area} m²</option>)}</select></label>}
   {current&&pots.models[current]&&<p>Réservation : {pots.models[current].name}, {litres(pots.zones[zone.id].requiredMl)} de substrat.</p>}
   <p>{zone.area} pot(s) nécessaires pour ce choix · {litres(zone.area*model.mlPerPot)} de substrat si tu utilises un mélange.</p>
   {zone.lotId&&<p>Libère d’abord le mélange déjà réservé pour modifier les pots.</p>}
   {current!==pick&&<button type="button" className={board.control} data-pot-reserve="" disabled={busy||!!zone.lotId||(stock?.free??0)<zone.area}
    onClick={()=>confirm({cmd:{action:"reserve-pots",model:pick,zoneId:zone.id,expectedArea:zone.area},
     label:`Réserver ${zone.area} pot(s) pour ${zone.name} ? Aucun paiement au semis.`,result:"Pots réservés pour le prochain semis."})}>{targetZoneId ? "Poser ces pots pour le prochain semis" : "Réserver les pots"}</button>}
   {current&&<button type="button" className={board.control} disabled={busy||!!zone.lotId}
    onClick={()=>confirm({cmd:{action:"cancel-pots",model:current,zoneId:zone.id},label:"Libérer les pots de cette zone ?",result:"Pots libérés."})}>Libérer les pots</button>}
  </div>:<p>{targetZoneId ? "Ce support n’est pas disponible pour un nouveau semis. Les pots restent en stock." : "Aucune zone libre. Les pots restent en stock."}</p>}
 </details>;
}
