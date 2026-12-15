"use client";
import { KqGameLoading } from "./KqGameLoading";
import {useEffect,useState} from "react";
import {KQ_MEDIUM_ROUTE,type KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import {getKqWarehouseProductArtwork} from "@/lib/kanab-quest-warehouse-product-artwork";
import board from "./KqWarehousePilotage.module.css";
const potArt: Record<string,string> = {"root-brown-38":"brown","root-blue-8":"navy","root-handled-16":"black","trans-black-3":"gronest"};
export function KqSupportPotPreview({zoneId,supportCode,supportName,onChoose,disabled}:{
 zoneId:string;supportCode:string;supportName:string;onChoose:()=>void;disabled:boolean;
}) {
 const [data,setData] = useState<KqMediumSnapshot|null>(null);
 const [failed,setFailed] = useState(false);
 const [retry,setRetry] = useState(0);
 useEffect(()=>{
  const controller = new AbortController();
  fetch(KQ_MEDIUM_ROUTE,{cache:"no-store",signal:controller.signal}).then(response=>{
    if(!response.ok) throw new Error("Lecture impossible");
    return response.json();
  }).then(value=>{if(!controller.signal.aborted){setData(value);setFailed(false);}})
    .catch(()=>{if(!controller.signal.aborted)setFailed(true);});
  return ()=>controller.abort();
 },[zoneId,retry]);
 const zone=data?.zones.find(z=>z.id===zoneId);
 const assignment=data?.pots?.zones[zoneId];
 const modelCode=zone?.running ? assignment?.runningModel : assignment?.nextModel;
 const pot=modelCode ? data?.pots?.models[modelCode] : undefined;
 const illustration=modelCode && potArt[modelCode];
 const support=getKqWarehouseProductArtwork(supportCode);
 const volume=((assignment?.requiredMl??0)/1000).toLocaleString("fr-FR");
 return <section aria-label="Pots sur ce support" data-support-pots={zoneId}>
   <h4>Pots sur ce support</h4>
   <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
    {support && <div aria-hidden="true" style={{width:110,height:76,position:"relative",flex:"0 0 110px",overflow:"hidden"}}>
     <img src={support.src} alt="" width={100} height={59} style={{position:"absolute",bottom:0,left:5,width:100,height:59,objectFit:"contain"}} />
     {illustration && <img src={`/materiel-terralba/${illustration}.webp`} alt="" width={43} height={43} style={{position:"absolute",top:4,left:35,width:43,height:43,objectFit:"contain"}} />}
    </div>}
    <div style={{minWidth:0,flex:"1 1 150px"}}>
      <strong>{supportName}</strong>
      {failed ? <p role="status">Impossible de vérifier les pots pour l’instant.</p> : !data ? <KqGameLoading>Lecture des pots…</KqGameLoading> : !zone ? <p>Cette zone n’est pas disponible pour le choix des pots.</p> : pot ?
        <p>{zone.running ? "En culture" : "Réservés pour le prochain semis"} : {zone.area} × {pot.name}{!zone.running&&assignment?.requiredMl ? ` · ${volume} L de substrat` : ""}.</p> :
        <p>{zone.running ? "Pas de pot identifié pour la culture en cours." : "Aucun pot choisi pour le prochain semis."}</p>}
    </div>
   </div>
   {failed ? <button type="button" className={board.control} onClick={()=>{setFailed(false);setRetry(v=>v+1);}}>Réessayer</button> :
    zone && !zone.running && <button type="button" className={board.control} disabled={disabled} onClick={onChoose}>{pot?"Modifier le choix des pots":"Choisir les pots pour ce support"}</button>}
 </section>;
}
