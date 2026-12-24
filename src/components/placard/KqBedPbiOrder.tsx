"use client";
import Image from "next/image";
import {useState} from "react";
import {getKqCareProductArtwork} from "@/lib/kanab-quest-care-artwork";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import {KQ_BED_PBI_SPECIES,type KqBedPbiCode} from "@/lib/kq-bed-pbi-reading";
import {getKqLivingInterventionDelay} from "@/lib/kanab-quest-incident-delays";
import {kqPbiPerCharge} from "@/lib/kq-pbi-population";
import {formatKqCareDelivery,hasKqCareDelivery,KQ_CARE_DELIVERY_HOURS} from "@/lib/kq-care-delivery";
import type {useWarehousePreparations} from "./useWarehousePreparations";
import css from "./KqBedEcosystem.module.css";

type Register=ReturnType<typeof useWarehousePreparations>;
const doses=(n:number)=>n+" dose"+(n>1?"s":"");

export function KqBedPbiOrder({register,code,stock,area,disabled,onReturn,onPlace}:{
 register:Register;code:KqBedPbiCode|"WAREHOUSE-PBI";stock:number;area:number;
 disabled?:boolean;onReturn:()=>void;onPlace?:()=>void;
}){
 const item=register.state?.items.find(i=>i.code===code);
 const offer=item?.kind==="consumable"?item:null;
 const units=offer?.chargesPerPack??0,price=offer?.packPriceCents??0;
 const quoted=Number.isSafeInteger(units)&&units>0&&Number.isSafeInteger(price)&&price>0;
 const missing=Math.max(0,area-stock);
 const suggested=quoted?Math.min(100,Math.max(1,Math.ceil(missing/units))):1;
 const [lots,setLots]=useState<string>();
 const [sent,setSent]=useState(false);
 const count=Number(lots??suggested),valid=Number.isInteger(count)&&count>=1&&count<=100;
 const total=valid&&quoted?count*price:0,affordable=!!total&&(register.state?.cashCents??0)>=total;
 const delayed=hasKqCareDelivery(code),art=getKqCareProductArtwork(code);
 const receipt=sent&&register.lastPackPurchase?.code===code?register.lastPackPurchase:null;
 const blocked=!!disabled||register.busy||register.uncertain||!!register.error;
 const prevention=code==="WAREHOUSE-PBI";
 const delay=prevention?undefined:getKqLivingInterventionDelay(code);
 return <section className={css.pbiOrder} data-bed-pbi-order={code} aria-label="Commande pour le bac">
  <header>
   {art&&<Image src={art.src} alt="" width={76} height={72} sizes="76px" draggable={false}/>}
   <div><strong>{prevention?"Plaques jaunes":KQ_BED_PBI_SPECIES[code].label}</strong>
    <small>{quoted?doses(units)+" par lot · "+formatKqCash(price):"Tarif à vérifier"}</small>
    <small>{delayed?KQ_CARE_DELIVERY_HOURS+" h de jeu":"Immédiat"} · {doses(stock)} disponible{stock>1?"s":""}</small>
   </div>
  </header>
  {delay&&<small data-bed-pbi-delay>Bilan {delay} jour{delay>1?"s":""} de jeu après le lâcher. La commande seule ne déclenche aucun soin.</small>}
  {offer?.deliveryAt&&<small>Livraison prévue le {formatKqCareDelivery(offer.deliveryAt)}.</small>}
  {offer?.liveUseBy&&<small>Premier lot à utiliser avant le {formatKqCareDelivery(offer.liveUseBy)}.</small>}
  {register.error||register.uncertain||(!quoted&&!register.busy)?<>
   <small role="alert">{register.error||"Vérifie le stock et le tarif."}</small>
   <button type="button" disabled={register.busy||disabled} onClick={register.refresh}>{register.uncertain?"Vérifier la même commande":"Relire le stock"}</button>
  </>:receipt?<p role="status">{delayed?"Commande enregistrée":"Stock mis à jour"} · {doses(receipt.charges)}.</p>:<>
   {!prevention&&<small>{area} m² · {area*kqPbiPerCharge(code)} auxiliaire{area*kqPbiPerCharge(code)>1?"s":""}{missing>0?" · "+doses(missing)+" à compléter":" · stock suffisant"}</small>}
   <div className={css.pbiOrderControls}>
    <label>Lots <input type="number" inputMode="numeric" min={1} max={100} step={1} value={lots??suggested}
     disabled={blocked} onChange={event=>setLots(event.currentTarget.value)}/></label>
    <button type="button" data-bed-pbi-buy={code} disabled={blocked||!affordable} onClick={()=>{
     if(!affordable||blocked)return;
     setSent(true);
     register.act({action:"purchasePack",code,quantity:count,expectedCents:total});
    }}>{register.busy?"Vérification…":!valid?"1 à 100 lots":!quoted?"Tarif à vérifier":(delayed?"Commander":"Acheter")+" · "+formatKqCash(total)}</button>
   </div>
   {total>0&&(!affordable||count>1)&&<small>{affordable?doses(count*units)+" au total":"Trésorerie insuffisante."}</small>}
  </>}
  <div className={css.pbiOrderControls}>
   {onPlace&&stock>0&&<button type="button" data-bed-pbi-use-stock disabled={blocked} onClick={onPlace}>Placer dans le bac</button>}
   <button type="button" disabled={register.busy} onClick={onReturn}>Retour</button>
  </div>
 </section>;
}
