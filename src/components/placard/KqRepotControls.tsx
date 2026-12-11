"use client";
import {useState} from "react";
import type {KqMediumCommand,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import board from "./KqWarehousePilotage.module.css";
import styles from "./KqTcoWorkbench.module.css";
const litres=(ml:number)=>`${(ml/1000).toLocaleString("fr-FR")} L`;

export function KqRepotControls({view,busy,confirm}:{view:KqMediumSnapshot;busy:boolean;
 confirm:(x:{cmd:KqMediumCommand;label:string;result:string})=>void}){
 const [zoneId,setZoneId]=useState(""),[destCode,setDestCode]=useState(""),[lotId,setLotId]=useState("");
 const pots=view.pots, repot=view.repot;
 if(!pots||!repot)return null;
 const zone=repot.zones.find(k=>k.id===zoneId)??repot.zones[0];
 const from=zone&&pots.models[zone.sourceModel];
 const destinations=Object.entries(pots.models).filter(([key,p])=>zone&&from&&p.mlPerPot>from.mlPerPot&&(pots.stock[key]?.free??0)>=zone.quantity)
   .sort((a,b)=>a[1].mlPerPot-b[1].mlPerPot||a[1].name.localeCompare(b[1].name,"fr"));
 const dest=destinations.find(([key])=>key===destCode)??destinations[0];
 const needed=zone&&from&&dest?zone.quantity*(dest[1].mlPerPot-from.mlPerPot):0;
 const compatible=view.lots.filter(row=>zone&&repot.blendOptions[row.id]?.recipe===zone.seedRecipe&&
   repot.blendOptions[row.id]?.mediumRate===zone.mediumRate&&row.freeMl>=needed);
 const lot=compatible.find(k=>k.id===lotId)??compatible[0];
 return <details>
  <summary>Rempoter une culture</summary>
  {zone&&from?<div className={styles.card}>
    <label>Culture<select value={zone.id} onChange={event=>setZoneId(event.target.value)}>{repot.zones.map(z=>
      <option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
    <p>{from.name} · {litres(from.mlPerPot)} · {zone.quantity} pot(s) en place.</p>
    {dest?<><label>Nouveau contenant<select value={dest[0]} onChange={event=>setDestCode(event.target.value)}>
      {destinations.map(([code,p])=><option key={code} value={code}>{p.name} · {litres(p.mlPerPot)}</option>)}</select></label>
      <p>{litres(needed)} de substrat en plus · {zone.workHours.toLocaleString("fr-FR")} h de travail en jeu.
       {from.sideOpening?" Le Transplanter s’ouvre sur le côté.":""}</p>
      {lot?<><label>Lot de substrat<select value={lot.id} onChange={event=>setLotId(event.target.value)}>
        {compatible.map(x=><option key={x.id} value={x.id}>{x.name} · {litres(x.freeMl)} libres</option>)}</select></label>
       <button data-pot-repot="" type="button" className={board.control} disabled={busy}
        onClick={()=>confirm({cmd:{action:"repot",model:dest[0],zoneId:zone.id,expectedSource:zone.sourceModel,expectedArea:zone.quantity,lotId:lot.id},
          label:`Rempoter ${zone.name} dans ${dest[1].name} (${litres(needed)} de mélange et ${zone.workHours.toLocaleString("fr-FR")} h de travail) ?`,
          result:"Culture rempotée. Les anciens pots sont libres."})}>Rempoter</button></>:<p>Il manque un volume libre du même mélange que celui du semis.</p>}
    </>:<p>Achète des pots plus grands. Il en faut {zone.quantity} de libres.</p>}
  </div>:<p>Aucune culture en enracinement ou croissance avec des pots compatibles pour l’instant.</p>}
  {repot.history.length>0&&<p>Dernier rempotage : {repot.history[0].zoneId} · {litres(repot.history[0].addedMl)} de substrat ajouté.</p>}
 </details>;
}
