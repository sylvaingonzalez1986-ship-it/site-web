import Image from "next/image";
import type {KqMediumSnapshot,KqMediumCommand} from "@/lib/kq-medium-recipes";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import type {KqCutawayTools} from "./KqBedEcosystem";
import css from "./KqZoneShop.module.css";

const categories=[
 ["mulch","Paillage","inputs-v1/feuilles-v1"],
 ["reserve","Apports","inputs-v1/apport-surface-v1"],
 ["life","Habitants","inputs-v1/stratiolaelaps-v1"],
 ["companions","Compagnes","bed-companions/v1/basil-growing"],
 ["mix","Mélange","inputs-v1/perlite"]
] as const;
const volume=(ml:number)=>(ml/1000).toLocaleString("fr-FR")+" L";
export function KqZoneShop({zoneId,view,tools,order,disabled,detail}:{
 zoneId:string;view:KqMediumSnapshot;tools:KqCutawayTools;disabled:boolean;detail:boolean;
 order:(cmd:KqMediumCommand,label:string,result:string)=>void;
}){
 const bed=view.livingSoil!.beds[zoneId],catalog=view.zoneOllas?.[zoneId],jar=catalog?.installed;
 const zone=view.zones.find(z=>z.id===zoneId)!;
 const capacity=jar?jar.units*jar.litres*1000:0;
 const legacy=view.olla?.zones.find(z=>z.id===zoneId);
 const common={zoneId,expectedRevision:bed.revision};
 return <div className={css.shop} data-zone-shop>
  <div className={css.line}>{detail&&<button type="button" onClick={()=>tools.open("shop")}>‹ Retour</button>}
   <strong>{zone.name} · {bed.area} m²</strong><span>{formatKqCash(view.cashCents)}</span></div>
  {!detail?<div className={css.grid}>
   <button type="button" disabled={disabled} onClick={()=>tools.open("olla")}>
    <Image alt="" width={76} height={76} src="/materiel-bac/olla-argile.webp"/>
    {jar?"Ollas × "+jar.units:"Ollas"}</button>
   {categories.map(([panel,label,image])=>panel==="companions"&&!view.livingSoil?.companionOptions?null:
    <button key={panel} type="button" disabled={disabled} onClick={()=>tools.open(panel)}>
     <Image alt="" width={76} height={76} src={"/placard/"+image+".webp"}/>{label}</button>)}
  </div>:jar?<div className={css.gauge}>
   <strong>{jar.units} × {jar.litres} L · {volume(jar.remainingMl)} / {volume(capacity)}</strong>
   <meter aria-label="Réserve de la zone" value={jar.remainingMl} max={capacity}/>
   <small>{!zone.running?"Au repos jusqu’au semis":jar.x<200||jar.x>800?"Diffusion réduite en bordure":"Diffusion quand le sol sèche"}</small>
   <button type="button" disabled={disabled||jar.remainingMl>=capacity} onClick={()=>order({...common,action:"bed-olla-refill"},
    "Compléter la réserve de "+zone.name+" au niveau actuel ? 30 min de travail, 0 €.","Réserve complétée.")}>
    {jar.remainingMl>=capacity?"Réserve pleine":"Compléter "+volume(capacity-jar.remainingMl)+" · 30 min"}</button>
  </div>:<>
   {legacy&&legacy.waterMl>0?<p>Réserve en service · {volume(legacy.waterMl)}</p>:catalog?<div className={css.grid}>
    {catalog.offers.map(({litres,units,priceCents,coverage})=><button type="button" key={litres}
     disabled={disabled||priceCents>view.cashCents} onClick={()=>tools.locate(true,({x})=>
      order({...common,action:"bed-olla-install",litres,x,expectedCents:priceCents},
       zone.name+" · "+units+" × "+litres+" L · "+units*litres+" L au total. Pose à "+Math.round(x/10)+" % de la gauche"+
       (x<200||x>800?" (bordure, diffusion réduite)":"")+". Acheter pour "+formatKqCash(priceCents)+" ? Réserve vide.",
       "Ollas installées. Remplis la réserve pour démarrer."))}>
      <Image alt="" width={72} height={72} src="/materiel-bac/olla-argile.webp" style={{width:32+litres*2}}/>
      <b>{units} × {litres} L</b><small>{coverage.toLocaleString("fr-FR")} m² / olla</small>
      <span>{formatKqCash(priceCents)}</span></button>)}
   </div>:<p>Modèles indisponibles.</p>}
   {legacy&&view.olla&&Object.entries(view.olla.owned).map(([model,old])=>{
    const item=view.olla!.models[model];
    if(!item||bed.area>item.zoneMaxM2)return null;
    return <button type="button" key={model} disabled={disabled||legacy.waterMl>0||legacy.water>=Math.min(legacy.target,65)||!!old.busyUntil&&Date.parse(old.busyUntil)>Date.parse(view.olla!.serverNow)}
     onClick={()=>order({action:"fill-olla",zoneId,model},"Utiliser "+item.name+" ici ? 30 min, 0 €.","Réserve installée.")}>
      En stock · {item.name} · 30 min</button>;
   })}
  </>}
 </div>;
}
