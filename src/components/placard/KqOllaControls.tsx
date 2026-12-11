"use client";
import {useState} from "react";
import {isKqOllaListed,type KqMediumCommand,type KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import board from "./KqWarehousePilotage.module.css";
import styles from "./KqTcoWorkbench.module.css";

const litres=(ml:number)=>`${(ml/1000).toLocaleString("fr-FR")} L`;
export function KqOllaControls({snapshot,cash,busy,confirm,fixedModel,legacyOnly}:{snapshot:NonNullable<KqMediumSnapshot["olla"]>;cash:number;busy:boolean;fixedModel?:string;legacyOnly?:boolean;
 confirm:(x:{cmd:KqMediumCommand;label:string;result:string})=>void}){
 const [zoneId,chooseZone]=useState("");
 const zone=snapshot.zones.find(z=>z.id===zoneId)??snapshot.zones[0];
 const models=Object.entries(snapshot.models).filter(([id])=>fixedModel ? id===fixedModel : legacyOnly ? id==="wepot-15" && !!snapshot.owned[id] : isKqOllaListed(id, !!snapshot.owned[id]));
 if (!models.length) return null;
 return <details>
  <summary>{fixedModel ? "Choisir la zone" : legacyOnly ? "Anciennes ollas en réserve" : "Arrosage passif · Ollas"}</summary>
  <p>Remplis une réserve pour une zone. Elle diffuse lentement et ne remplace pas un arrosage urgent.</p>
  {zone?<><label>Zone à irriguer<select value={zone.id} onChange={event=>chooseZone(event.target.value)}>{snapshot.zones.map(z=>
    <option value={z.id} key={z.id}>{z.id} · {z.area} m² · humidité {z.water} %</option>)}</select></label>
    {zone.waterMl>0?<p>Réserve en service : {litres(zone.waterMl)} environ.</p>:zone.water>=Math.min(zone.target,65)?<p>Cette zone est déjà assez humide.</p>:null}
  </>:<p>Aucune culture active accessible.</p>}
  {models.map(([id,item])=>{
   const owned=snapshot.owned[id];
   const available=!!owned&&(!owned.busyUntil||Date.parse(owned.busyUntil)<=Date.parse(snapshot.serverNow));
   const canFill=available&&zone&&zone.area<=item.zoneMaxM2&&zone.waterMl===0&&zone.water<Math.min(zone.target,65);
   return <div key={id} className={styles.card}>
    {!fixedModel && <strong>{item.name} · {litres(item.capacityMl)}</strong>}
    <p>Jusqu’à {item.zoneMaxM2} m² · Diffusion sur {item.gameSeconds/86400} jours de jeu.</p>
    {!owned?<button type="button" className={board.control} data-olla-buy={id} disabled={busy||cash<item.priceCents}
     onClick={()=>confirm({cmd:{action:"buy-olla",model:id,expectedCents:item.priceCents},label:`Acheter ${item.name} pour ${formatKqCash(item.priceCents)} de jeu ?`,result:"Olla disponible dans ton matériel."})}>Acheter · {formatKqCash(item.priceCents)}</button>:
     <button type="button" className={board.control} data-olla-fill={id} disabled={busy||!canFill}
     onClick={()=>{if(zone)confirm({cmd:{action:"fill-olla",model:id,zoneId:zone.id},label:`Installer et remplir pour ${zone.id} : ${litres(Math.min(item.capacityMl,zone.area*(item.fillLimitMlPerM2??1000)))} d’eau et 30 min de travail en jeu ?`,result:"Réserve remplie. La diffusion commence."});}}>{available?"Installer et remplir":"En service"}</button>}
   </div>;
  })}
  <small>Surfaces et durées réglées pour le jeu. Aucun bonus de rendement automatique.</small>
 </details>;
}
