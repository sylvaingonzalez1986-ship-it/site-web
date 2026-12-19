"use client";
import Image from "next/image";
import type {ReactNode} from "react";
import {ChevronRight} from "lucide-react";
import {getKqBedWaterPanel,getKqOllaVolume} from "@/lib/kq-bed-water-panel";
import {KQ_BED_WATER_LAYER_NAMES,formatKqBedWaterIndex} from "@/lib/kq-bed-water-reading";
import type {KqLivingBed,KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import type {KqWarehouseCareNeed} from "@/lib/kanab-quest-warehouse-care";
import css from "./KqBedWaterPanel.module.css";

type Props={
 bed:KqLivingBed; view:KqMediumSnapshot; zoneId:string; running:boolean;
 need?:KqWarehouseCareNeed; disabled:boolean; rest?:ReactNode;
 onWater?:()=>void; onLiquid?:()=>void; onOllas:()=>void; onFill:()=>void;
};
const fmt = new Intl.NumberFormat("fr-FR",{maximumFractionDigits:3});
const litres=(ml:number)=>fmt.format(ml/1000)+" L";
const pct=(n:number|null)=>n===null?"—":formatKqBedWaterIndex(n)+" %";

export function KqBedWaterPanel({bed,view,zoneId,running,need,disabled,rest,onWater,onLiquid,onOllas,onFill}:Props){
 const {water,target,profile,manual,caption,state}=getKqBedWaterPanel(zoneId,running,bed.colonies?.habitat,need);
 const catalog=view.zoneOllas?.[zoneId],jar=catalog?.installed;
 const old=view.olla?.zones.find(z=>z.id===zoneId);
 const legacy=old&&old.waterMl>0?old.waterMl:0;
 const stock=!!old&&Object.keys(view.olla?.owned??{}).length>0;
 const volume=jar?getKqOllaVolume(jar):null;
 const plural=!!jar&&jar.units>1;
 const inlet=plural?"les ollas":"l’olla";
 const urgent=state==="care"&&!!onWater;
 const area=need?.zoneId===zoneId?need.activeAreaM2??bed.area:bed.area;
 return <div className={css.page} data-bed-water-view={state}>
  <div className={css.moisture}>
   <div className={css.reading}>
    <span data-water-reading className={css.dial} style={{background:"conic-gradient(#147397 "+(water??0)+"%, #e8dbb8 0)"}}><b>{pct(water)}</b></span>
    <div><h3>Humidité du sol</h3><span data-dry={urgent||state==="excess"||undefined}>{caption}{target!=null&&<> · Cible {pct(target)}</>}</span></div>
   </div>
   {profile&&<div className={css.layers} aria-label="Humidité par profondeur">{profile.map((n,i)=>
    <div key={i}><span>{KQ_BED_WATER_LAYER_NAMES[i]}</span><b>{pct(Math.round(n))}</b><div className={css.track}><i style={{width:n+"%"}}/></div></div>)}</div>}
   {running&&onWater&&(manual?
    <button type="button" className={css.control} data-priority={urgent||undefined} disabled={disabled} onClick={onWater} data-sylvain-target="irrigation" data-water-manual>
     Arroser le sol{area>0?" · "+fmt.format(area)+" L":""} · 30 min
    </button>:
    <button type="button" className={css.control} data-water-follow disabled={disabled} onClick={onWater} data-sylvain-target="irrigation">
     {state==="pending"?"Suivre le soin":state==="unknown"?"Vérifier l’arrosage":"Suivi et programmation"}
    </button>)}
   {!running&&<div className={css.rest}>{rest}</div>}
  </div>
  {(jar||legacy>0||catalog?.offers.length||stock)?<div className={css.jar}>
   <div className={css.reserve}>
    <Image alt="" width={128} height={128} src="/materiel-bac/olla-argile.webp"/>
    <div>
     <h3>{jar?plural?"Réserve des ollas":"Réserve de l’olla":legacy?"Réserve en service":"Ollas en argile"}</h3>
     {jar&&volume?<><div className={css.amount} data-olla-level><strong>{litres(volume.stored)}</strong> sur {litres(volume.capacity)}</div>
      <div className={css.track}><i style={{width:100*volume.stored/volume.capacity+"%"}}/></div>
      <p>{!running?"Au repos jusqu’au semis":jar.x<200||jar.x>800?"Diffusion réduite en bordure":"Diffusion lente"}{plural?" · "+jar.units+" × "+jar.litres+" L":""}</p></>:
      <p>{jar?"Réserve indisponible":legacy?litres(legacy)+" · Diffusion lente":stock?"Modèle en stock":"Aucune olla installée"}</p>}
    </div>
   </div>
   {jar&&volume?(volume.missing===0?<div role="status" className={css.full}>Réserve pleine</div>:
     <button type="button" data-water-fill disabled={disabled} className={css.control} data-priority={!urgent||undefined} onClick={onFill}>Remplir {inlet} · {litres(volume.missing)} · 30 min</button>):
     !jar&&!legacy&&<button type="button" data-water-install className={css.control} data-priority={!urgent||undefined} disabled={disabled} onClick={onOllas}>{stock?"Voir les ollas":"Installer une olla"}</button>}
  </div>:null}
  {running&&onLiquid&&<button type="button" data-water-liquid className={css.liquid} onClick={onLiquid} disabled={disabled}>
   <Image alt="" width={72} height={72} src="/placard/inputs-v1/liquide-v1.webp"/>
   <span><b>Engrais liquides</b><small>Au pied de la plante</small></span><ChevronRight aria-hidden="true" size={22} strokeWidth={3}/>
  </button>}
 </div>;
}
