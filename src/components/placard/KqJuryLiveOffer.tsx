"use client";
import { useEffect, useState } from "react";
import { useKqLanguage } from "./KqLanguage";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import type { KqJuryOfferPreview } from "@/lib/kq-jury-offer-preview";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import styles from "./KqIndividualJuryScene.module.css";

type Status = {key:string; state:"loading"|"error"|"empty"|"ready"; preview?:KqJuryOfferPreview};
const fmt = new Intl.NumberFormat("fr-FR",{maximumFractionDigits:1});

export function KqJuryLiveOffer({flowerId,units}:{flowerId:string;units:number|null}) {
  const api=useKqTutorialApi();
  const {lang}=useKqLanguage();
  const en=lang==="en";
  const [attempt,setAttempt]=useState(0);
  const key=flowerId+":"+units+":"+attempt;
  const [status,setStatus]=useState<Status>({key:"",state:"loading"});
  useEffect(()=>{
    if(api.isTutorial || units===null || units<=0)return;
    const controller=new AbortController();
    void (async()=>{
      try{
        const response=await api.request("/api/arena/placard/jury-offers?flowerId="+encodeURIComponent(flowerId),{cache:"no-store",signal:controller.signal});
        const data=await response.json() as {preview?:KqJuryOfferPreview|null};
        if(!response.ok)throw Error("Offres indisponibles");
        if(controller.signal.aborted)return;
        if(!data.preview || data.preview.flowerId!==flowerId || data.preview.units!==units || (data.preview.offer && !(Date.parse(data.preview.offer.expiresAt)>Date.now()))) {
          setStatus({key,state:"empty"});return;
        }
        setStatus({key,state:data.preview.offer?"ready":"empty",preview:data.preview});
      }catch{if(!controller.signal.aborted)setStatus({key,state:"error"});}
    })();
    return()=>controller.abort();
  },[api,key,flowerId,units]);
  useEffect(()=>{
    const expires=status.key===key&&status.state==="ready"?Date.parse(status.preview?.offer?.expiresAt??""):NaN;
    if(!Number.isFinite(expires))return;
    const timer=window.setTimeout(()=>setStatus(previous=>previous.key===key?{key,state:"empty"}:previous),Math.max(0,expires-Date.now()));
    return()=>window.clearTimeout(timer);
  },[key,status]);
  if(api.isTutorial || units===null || units<=0)return null;
  const current=status.key===key?status.state:"loading";
  const offer=current==="ready"?status.preview?.offer:null;
  return <section className={styles.liveOffer} data-jury-live-offer={flowerId} data-state={current} aria-live="polite">
    <strong>{en?"Estimated offer":"Offre estimée"}</strong>
    {offer?<><b data-jury-offer-amount>{formatKqCash(offer.payoutCents)} <small>{en?"game currency":"monnaie du jeu"}</small></b><span>{offer.route} · {offer.policy}</span><span>{fmt.format(offer.inputGrams)} g {en?"covered":"concernés"}{offer.remainderGrams>0? ` · ${fmt.format(offer.remainderGrams)} g ${en?"remaining":"restants"}`:""}</span><span>{en?"Demand":"Demande"} : {fmt.format(offer.demand)} / 100 · {en?"estimate, not guaranteed":"estimation non garantie"}</span></>
      : <span>{current==="loading"?(en?"Checking offers…":"Lecture des offres…"):current==="error"?(en?"Could not refresh offers.":"Impossible d’actualiser les offres."):(en?"No confirmed offer for the current quantity.":"Aucune offre confirmée pour la quantité actuelle.")}</span>}
    {(current==="error" || current==="empty") && <button type="button" className={styles.offerRetry} onClick={()=>setAttempt(a=>a+1)}>{en?"Refresh offers":"Actualiser les offres"}</button>}
  </section>;
}
