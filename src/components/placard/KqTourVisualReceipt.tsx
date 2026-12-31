"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, Clock3, X, ArrowRight, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { KqStaffTask } from "@/lib/kanab-quest-staff-types";
import { kqVisualTourSummary } from "@/lib/kq-tour-visual";
import { shopFrontSrc } from "./kq-shop-front";
import { useKqSceneMotion } from "./useKqSceneMotion";
import styles from "./KqTourMapTracker.module.css";

const shop = "/placard/channel-cbd-shop-sylvain-v2.webp";
export function KqTourVisualReceipt({ legs, tourId, onOpenContact }: {legs: readonly KqStaffTask[]; tourId: string; onOpenContact?: (id: string)=>void}) {
  const summary = kqVisualTourSummary(legs);
  const prior = useRef<{id:string; keys:Set<number>} | null>(null);
  const [fresh,setFresh] = useState<{id:string; keys:number[]} | null>(null);
  const signature = summary.visits.filter(v=>v.status==="success").map(v=>v.number).join(",");
  useEffect(()=>{
    const keys = new Set(signature ? signature.split(",").map(Number) : []);
    const previous = prior.current;
    prior.current = { id:tourId,keys };
    if(previous?.id===tourId){
      const added=[...keys].filter(key=>!previous.keys.has(key));
      if(added.length){
        setFresh({id:tourId,keys:added});
        const timer=window.setTimeout(()=>setFresh(null),950);
        return ()=>window.clearTimeout(timer);
      }
    }
  },[tourId,signature]);
  const {ref,status}=useKqSceneMotion<HTMLDivElement>();
  return <div ref={ref} className={styles.receipt} data-tour-visual-receipt data-motion-state={status}>
    <div className={styles.receiptHeadline}>
      <span className={styles.vanPortrait}><Image src="/placard/ui/prospection-tournee.webp" alt="" width={180} height={90} sizes="180px" /></span>
      <div><small>{summary.completed ? "Tournée terminée" : "Bilan provisoire"}</small><strong>{summary.contacts===undefined?"—":summary.contacts} <span>contact{summary.contacts===1?"":"s"}</span></strong><small>{summary.attempts===undefined?"Résultats en attente":summary.attempts+" rendez-vous traités"}</small></div>
    </div>
    {summary.visits.length ? <ol className={styles.visits} aria-label="Rendez-vous">{summary.visits.map(v=>{
      const settled=v.status==="success"||v.status==="miss";
      const success=v.status==="success";
      const front=shopFrontSrc(v.shopId);
      const caption=success?(v.shopName??"Réseau développé"):v.status==="miss"?"Pas de contrat":v.status==="awaiting"?"Résultat non détaillé":"Prévu";
      return <li key={v.number} data-contact-result={settled?(success?"success":"miss"):undefined} data-visit-status={v.status} data-fresh={fresh?.id===tourId&&fresh.keys.includes(v.number)||undefined}>
        <div className={styles.visitArt}>
          <Image src={front ?? shop} data-shop-front={front ? v.shopId : undefined} unoptimized={!!front} width={110} height={70} sizes="110px" alt=""/>
          <span data-result={v.status}>{success?<Check size={18}/>:v.status==="miss"?<X size={18}/>:<Clock3 size={18}/>}</span>
          {success&&<i aria-hidden="true"><Plus size={14}/></i>}
        </div>
        <div className={styles.visitCopy}><small>Rendez-vous {v.number} : </small><strong>{caption}</strong>
        {v.shopId && (onOpenContact?<button type="button" className={styles.contactLink} onClick={()=>onOpenContact(v.shopId!)}>Proposer un lot <ArrowRight size={15}/></button>:<Link className={styles.contactLink} prefetch={false} href={"/arene/placard?view=market&section=sales&contact="+encodeURIComponent(v.shopId)}>Proposer un lot <ArrowRight size={15}/></Link>)}</div>
      </li>;
    })}</ol>:null}
  </div>;
}
