"use client";
import {useState} from "react";
import {Shield} from "lucide-react";
import type {useWarehousePreparations} from "./useWarehousePreparations";
import css from "./KqBedEcosystem.module.css";

const code="WAREHOUSE-PBI";
export function KqBedPbiPrevention({register,runId,zoneId,disabled}:{
 register:ReturnType<typeof useWarehousePreparations>;runId:string;zoneId:string;disabled:boolean;
}){
 const [confirm,setConfirm]=useState(false);
 const run=register.state?.runs.find(r=>r.runId===runId&&r.zoneId===zoneId);
 const available=run?(run.available??run.reserved)[code]??0:null;
 const used=run?.consumed[code]??0;
 if(register.state&&!run&&!register.error)return null;
 const blocked=disabled||register.busy||register.uncertain||!!register.error||!available;
 return <div className={css.pbiPrevention} data-bed-pbi-prevention>
  <div><strong><Shield size={16} aria-hidden="true"/> Prévention</strong>
   <small>{available===null?"Stock à vérifier":available===0?"Hors stock pour cette zone":`${available} dose${available===1?"":"s"} en stock`}{used>0?` · ${used} utilisée${used===1?"":"s"}`:""}</small>
  </div>
  {!confirm&&<button type="button" disabled={blocked} data-pbi-prevention-review onClick={()=>setConfirm(true)}>Utiliser 1 dose</button>}
  {confirm&&<div className={css.pbiConfirm} role="group" aria-label="Confirmer la protection biologique">
   <small>1 dose du stock, 0 € d’achat. Réduit le risque de futurs foyers ; ne soigne pas un foyer installé.</small>
   <button type="button" data-pbi-prevention-confirm disabled={blocked} onClick={()=>{setConfirm(false);register.act({action:"use",runId,quantities:{[code]:1}});}}>Confirmer</button>
   <button type="button" onClick={()=>setConfirm(false)}>Annuler</button>
  </div>}
  {register.busy&&<small role="status">Vérification du stock…</small>}
  {register.error&&<div className={css.pbiConfirm}><small role="alert">{register.error}</small>
   <button type="button" disabled={register.busy} onClick={register.refresh}>{register.uncertain?"Vérifier la même opération":"Relire le stock"}</button></div>}
 </div>;
}
