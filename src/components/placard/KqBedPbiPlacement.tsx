"use client";
import {useEffect,useRef,useState} from "react";
import {applyKqRemoteCare,createKqScopedRequest,getKqRemoteActiveRun,getKqRemoteCareShop} from "@/lib/kanab-quest-api";
import {getKqCareZoneStock,parseKqCareReserveSnapshot,type KqCareReserveSnapshot} from "@/lib/kanab-quest-care-reserve";
import {getKqCareSectors,type KqCareSector} from "@/lib/kanab-quest-care-spatial";
import {createClientRequestKey} from "@/lib/client-request-key";
import {KQ_BED_PBI_SPECIES,type KqBedPbiCode} from "@/lib/kq-bed-pbi-reading";
import {kqPbiMedium,kqPbiPlacementSector,type KqPbiPlacement} from "@/lib/kq-pbi-placement";
import {useKqTutorialApi} from "./KqTutorialApiContext";
import css from "./KqBedEcosystem.module.css";

export function KqBedPbiPlacement({runId,zoneId,begin,placing,onBusy,onClose,onApplied}:{
 runId:string;zoneId:string;begin:(medium:KqPbiPlacement["medium"],pick:(point:KqPbiPlacement)=>void)=>void;
 placing:boolean;onBusy:(busy:boolean)=>void;onClose:()=>void;onApplied:()=>void;
}){
 const api=useKqTutorialApi();
 const [reserve,setReserve]=useState<KqCareReserveSnapshot|null>(null),[sectors,setSectors]=useState<KqCareSector[]>([]);
 const [notice,setNotice]=useState(""),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false);
 const [draft,setDraft]=useState<{code:KqBedPbiCode;placement:KqPbiPlacement;target:KqCareSector;key:string}|null>(null);
 const [attempted,setAttempted]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{
  let valid=true;
  const req=createKqScopedRequest("player",api.request);
  Promise.all([getKqRemoteActiveRun(req,{runId}),getKqRemoteCareShop(req,runId,"availability")]).then(([r,s])=>{
   const run=r.activeRun,stock=parseKqCareReserveSnapshot(s);
   if(!run||run.runId!==runId||run.zoneId!==zoneId||run.state.incidentVersion!==1||!stock)
    throw new Error("Stock ou culture non confirmé. Aucun lâcher possible.");
   if(valid){setReserve(stock);setSectors(getKqCareSectors(run.state));}
  }).catch((e:unknown)=>{if(valid)setNotice(e instanceof Error?e.message:"Réserve indisponible.");});
  return ()=>{valid=false;};
 },[api.request,runId,zoneId,revision]);
 function select(code:KqBedPbiCode){
  setNotice("");setAttempted(false);
  begin(kqPbiMedium(code),placement=>{
   const target=kqPbiPlacementSector(sectors,zoneId,placement);
   if(!target){setNotice("Aucun secteur n’est accessible à ce point.");return;}
   setDraft({code,placement,target,key:createClientRequestKey()});
  });
 }
 async function confirm(){
  if(!draft||lock.current)return;
  lock.current=true;setBusy(true);onBusy(true);setAttempted(true);setNotice("");
  try{
   const result=await applyKqRemoteCare(runId,{productCode:draft.code,target:draft.target,placement:draft.placement,
    requestKey:draft.key},createKqScopedRequest("player",api.request));
   api.notify("kq:preparations-updated",{cashCents:result.cashCents});
   setNotice(result.replayed?"Lâcher déjà confirmé. Aucune dose supplémentaire.":"Lâcher confirmé. Une dose utilisée, aucun achat.");
   setDraft(null);setAttempted(false);setRevision(n=>n+1);onApplied();
  }catch(e){setNotice(e instanceof Error?e.message:"Vérifie le même lâcher.");}
  finally{lock.current=false;setBusy(false);onBusy(false);}
 }
 if(placing)return null;
 return <section className={css.note} data-bed-pbi-placement aria-label="Placer un auxiliaire">
  <div className={css.noteBody} tabIndex={0}>
   <strong>{draft?"Confirmer le lâcher":"Choisir un auxiliaire"}</strong>
   {draft?<p>{KQ_BED_PBI_SPECIES[draft.code].label} · {draft.placement.medium==="soil"?"dans le sol":"sur le feuillage"} · Case avant n°{draft.target.x+1} · 1 lâcher du stock · 0 € d’achat.</p>:
    reserve?<><small className={css.pbiHint}>Un lâcher cible un foyer compatible. Sans foyer, il ne déclenche pas la protection préventive.</small><div className={css.pbiProducts}>{(Object.keys(KQ_BED_PBI_SPECIES) as KqBedPbiCode[]).sort((a,b)=>getKqCareZoneStock(reserve,b,zoneId)-getKqCareZoneStock(reserve,a,zoneId)).map(code=>{
     const stock=getKqCareZoneStock(reserve,code,zoneId);
     return <button type="button" key={code} disabled={!stock||!sectors.length||busy} data-bed-pbi-product={code} onClick={()=>select(code)}><b>{KQ_BED_PBI_SPECIES[code].label}</b><small>{KQ_BED_PBI_SPECIES[code].role}</small><span>{stock?stock+" en stock":"Hors stock"}</span></button>;
    })}</div></>:!notice?<p>Lecture de la réserve…</p>:<button type="button" onClick={()=>{setNotice("");setRevision(n=>n+1);}}>Relire la réserve</button>}
   {notice&&<p role="status">{notice}</p>}
  </div>
  <div className={css.noteActions}>
   {draft&&<button type="button" data-bed-pbi-confirm disabled={busy} onClick={()=>void confirm()}>{busy?"Vérification…":attempted?"Vérifier le même lâcher":"Confirmer le lâcher"}</button>}
   {draft&&!attempted&&<button type="button" onClick={()=>setDraft(null)}>Annuler le choix</button>}
   <button type="button" disabled={busy} onClick={onClose}>Fermer</button>
  </div>
 </section>;
}
