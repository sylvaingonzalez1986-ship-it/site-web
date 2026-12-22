"use client";
import {useEffect,useRef,useState} from "react";
import {ShoppingBasket} from "lucide-react";
import {KqBedPbiOrder} from "./KqBedPbiOrder";
import type {useWarehousePreparations} from "./useWarehousePreparations";
import {applyKqRemoteCare,createKqScopedRequest,getKqRemoteActiveRun,getKqRemoteCareShop} from "@/lib/kanab-quest-api";
import {getKqCareZoneStock,parseKqCareReserveSnapshot,type KqCareReserveSnapshot} from "@/lib/kanab-quest-care-reserve";
import {getKqCareSectors,type KqCareSector} from "@/lib/kanab-quest-care-spatial";
import {createClientRequestKey} from "@/lib/client-request-key";
import {KQ_BED_PBI_SPECIES,type KqBedPbiCode} from "@/lib/kq-bed-pbi-reading";
import {kqPbiPerCharge} from "@/lib/kq-pbi-population";
import {formatKqCareDelivery} from "@/lib/kq-care-delivery";
import {kqPbiMedium,kqPbiPlacementSector,type KqPbiPlacement} from "@/lib/kq-pbi-placement";
import {useKqTutorialApi} from "./KqTutorialApiContext";
import css from "./KqBedEcosystem.module.css";

export function KqBedPbiPlacement({pbiRegister,runId,zoneId,begin,placing,onBusy,onClose,onApplied}:{
 pbiRegister?:ReturnType<typeof useWarehousePreparations>;
 runId:string;zoneId:string;begin:(medium:KqPbiPlacement["medium"],pick:(point:KqPbiPlacement)=>void)=>void;
 placing:boolean;onBusy:(busy:boolean)=>void;onClose:()=>void;onApplied:()=>void;
}){
 const api=useKqTutorialApi();
 const [reserve,setReserve]=useState<KqCareReserveSnapshot|null>(null),[sectors,setSectors]=useState<KqCareSector[]>([]);
 const [notice,setNotice]=useState(""),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false);
 const [draft,setDraft]=useState<{code:KqBedPbiCode;placement:KqPbiPlacement;target:KqCareSector;key:string;coverage:number}|null>(null);
 const [attempted,setAttempted]=useState(false),[zoneAllowed,setZoneAllowed]=useState(false);
 const [order,setOrder]=useState<KqBedPbiCode|null>(null);
 const lock=useRef(false);
 const title=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(!placing)title.current?.focus({preventScroll:true});},[placing,order,draft?.code]);
 useEffect(()=>{
  let valid=true;
  const req=createKqScopedRequest("player",api.request);
  Promise.all([getKqRemoteActiveRun(req,{runId}),getKqRemoteCareShop(req,runId,"availability")]).then(([r,s])=>{
   const run=r.activeRun,stock=parseKqCareReserveSnapshot(s);
   if(!run||run.runId!==runId||run.zoneId!==zoneId)
    throw new Error("La culture de ce bac n’est pas confirmée. Actualise le suivi.");
   if(run.state.incidentVersion!==1)
    throw new Error("Cette culture utilise un ancien suivi. Le lâcher vivant ne peut pas être enregistré.");
   if(!stock)throw new Error("Le stock des soins n’a pas pu être vérifié. Relis la réserve.");
   if(valid){
    setReserve(stock);setSectors(getKqCareSectors(run.state));
    setZoneAllowed(!!run.state.warehousePreparations?.[zoneId]&&!run.state.campaign);
   }
  }).catch((e:unknown)=>{if(valid){
   setReserve(null);setSectors([]);setZoneAllowed(false);setNotice(e instanceof Error?e.message:"Réserve indisponible.");
  }});
  return ()=>{valid=false;};
 },[api.request,runId,zoneId,revision,pbiRegister?.state]);
 function select(code:KqBedPbiCode){
  setNotice("");setAttempted(false);setOrder(null);
  begin(kqPbiMedium(code),placement=>{
   const target=kqPbiPlacementSector(sectors,zoneId,placement);
   if(!target){setNotice("Aucun secteur n’est accessible à ce point.");return;}
   setDraft({code,placement,target,key:createClientRequestKey(),coverage:1});
  });
 }
 const area=zoneAllowed?sectors.filter(s=>s.zoneId===zoneId).length:1;
 const register=zoneAllowed&&!api.isTutorial?pbiRegister:undefined;
 const available=reserve&&draft?getKqCareZoneStock(reserve,draft.code,zoneId):0;
 const orderStock=reserve&&order?getKqCareZoneStock(reserve,order,zoneId):0;
 const ordering=!!order&&!!register;
 const canRelease=!!reserve&&!busy&&!register?.busy&&!register?.uncertain&&sectors.length>0;
 function shop(code:KqBedPbiCode){
  setNotice("");setOrder(code);
 }

 const count=draft?kqPbiPerCharge(draft.code)*draft.coverage:0;
 async function confirm(){
  if(!draft||lock.current||(!attempted&&draft.coverage>available))return;
  lock.current=true;setBusy(true);onBusy(true);setAttempted(true);setNotice("");
  try{
   const result=await applyKqRemoteCare(runId,{productCode:draft.code,target:draft.target,placement:draft.placement,
    ...(draft.coverage>1?{expectedPbiCoverage:draft.coverage}:{}),requestKey:draft.key},createKqScopedRequest("player",api.request));
   setReserve(parseKqCareReserveSnapshot({...result,catalog:[]}));
   api.notify("kq:preparations-updated",{cashCents:result.cashCents});
   setNotice(result.replayed?"Lâcher déjà confirmé. Aucune dose supplémentaire.":`Lâcher confirmé · ${count} auxiliaire${count>1?"s":""} sur ${draft.coverage} m².`);
   setDraft(null);setAttempted(false);setRevision(n=>n+1);onApplied();
  }catch(e){setNotice(e instanceof Error?e.message:"Vérifie le même lâcher.");}
  finally{lock.current=false;setBusy(false);onBusy(false);}
 }
 if(placing)return null;
 return <section className={css.note} data-bed-pbi-placement aria-label="Placer un auxiliaire">
  <div className={css.noteBody} key={order??draft?.code??"list"} tabIndex={0}>
   {notice&&<p role="status">{notice}</p>}
   {(!draft||ordering)&&<h3 ref={title} tabIndex={-1} className={css.pbiTitle}>{ordering?"Commander pour ce bac":"Auxiliaires vivants"}</h3>}
   {order&&register?<KqBedPbiOrder register={register} code={order} area={area} stock={orderStock}
    onReturn={()=>setOrder(null)} onPlace={canRelease?()=>draft?setOrder(null):select(order):undefined}/>
   :draft?<div data-bed-pbi-quote>
    <h3 ref={title} tabIndex={-1} className={css.pbiTitle}>{KQ_BED_PBI_SPECIES[draft.code].label} · {draft.placement.medium==="soil"?"sol":"feuillage"}</h3>
    {area>1&&<label>
     <input type="checkbox" data-bed-pbi-whole checked={draft.coverage>1} disabled={busy||attempted||available<area}
      onChange={e=>setDraft({...draft,coverage:e.currentTarget.checked?area:1})}/>
     Toute la zone · {area} m²{available<area&&<small> · {area} doses requises</small>}
    </label>}
    <p aria-live="polite"><b>{count} auxiliaire{count>1?"s":""}</b> · {draft.coverage===1?`case n°${draft.target.x+1} · 1 m²`:`${kqPbiPerCharge(draft.code)}/m²`}<br/>
     {draft.coverage} dose{draft.coverage>1?"s":""} sur {available} · 0 € d’achat</p>
    {register&&available<area&&!attempted&&<button type="button" data-bed-pbi-restock onClick={()=>shop(draft.code)}>Compléter le stock</button>}
   </div>:
    reserve?<><small className={css.pbiHint}>Les doses disponibles se placent dans la coupe. Aucun achat ni lâcher sans confirmation.</small>
    {!register&&!api.isTutorial&&<p role="status">La commande n’est pas disponible depuis ce suivi. Tu peux utiliser les doses déjà disponibles dans ce bac.</p>}<div className={css.pbiProducts}>{(Object.keys(KQ_BED_PBI_SPECIES) as KqBedPbiCode[]).sort((a,b)=>getKqCareZoneStock(reserve,b,zoneId)-getKqCareZoneStock(reserve,a,zoneId)).map(code=>{
     const stock=getKqCareZoneStock(reserve,code,zoneId);
     const name=KQ_BED_PBI_SPECIES[code].label;
     const incoming=reserve.deliveries?.[code],medium=kqPbiMedium(code);
     return <div key={code} className={css.pbiProduct}>
      <button type="button" disabled={stock?!canRelease:!register||busy} data-bed-pbi-product={code} onClick={()=>stock?select(code):shop(code)}>
       <b>{name}</b><small>{medium==="soil"?"Sol":"Feuillage"} · {KQ_BED_PBI_SPECIES[code].role}</small>
       <span>{stock?stock+(stock>1?" doses":" dose")+" · Placer":incoming?"Voir la livraison":register?"Commander":"Hors stock"}</span>
       {incoming&&<small>Livraison : {formatKqCareDelivery(incoming)}</small>}
      </button>
      {register&&stock>0&&<button type="button" data-bed-pbi-shop={code} disabled={busy} aria-label={"Commander · "+name}
        onClick={()=>shop(code)}><ShoppingBasket size={19} aria-hidden="true"/></button>}
     </div>;
    })}</div></>:!notice?<p>Lecture de la réserve…</p>:<button type="button" onClick={()=>{setNotice("");setRevision(n=>n+1);}}>Relire la réserve</button>}
  </div>
  <div className={css.noteActions}>
   {draft&&!ordering&&<button type="button" data-bed-pbi-confirm disabled={!canRelease||(!attempted&&draft.coverage>available)} onClick={()=>void confirm()}>{busy?"Vérification…":attempted?"Vérifier le même lâcher":"Lâcher"}</button>}
   {draft&&!ordering&&!attempted&&<button type="button" onClick={()=>setDraft(null)}>Retour</button>}
   {!ordering&&<button type="button" disabled={busy} onClick={onClose}>Fermer</button>}
  </div>
 </section>;
}
