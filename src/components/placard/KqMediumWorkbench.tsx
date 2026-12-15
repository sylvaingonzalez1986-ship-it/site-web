"use client";
import { KqGameLoading } from "./KqGameLoading";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClientRequestKey } from "@/lib/client-request-key";
import { formatKqMediumIngredientQuantity, getKqMediumPackQuantity, KQ_MEDIUM_ACCOUNT, KQ_MEDIUM_ROUTE, type KqMediumCommand, type KqMediumSnapshot } from "@/lib/kq-medium-recipes";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import {KqRepotControls} from "./KqRepotControls";
import {KqPotControls} from "./KqPotControls";
import {KqOllaControls} from "./KqOllaControls";
import {getKqPotSelection} from "@/lib/kq-pot-selection";
import shelf from "./KqWarehouseShop.module.css";
import {KqMediumBudget} from "./KqMediumBudget";
import board from "./KqWarehousePilotage.module.css";
import styles from "./KqTcoWorkbench.module.css";

const ollaArt: Record<number,string> = {4322:"bottle",4335:"triangle",175:"lutton"};
const litres=(ml:number)=>`${(ml/1000).toLocaleString("fr-FR")} L`;
export function KqMediumWorkbench({ equipment, onPaid, targetZoneId }: { equipment?: "pots" | "water"; onPaid?: (cashCents: number) => void; targetZoneId?: string }) {
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const [snapshot,setSnapshot]=useState<KqMediumSnapshot|null>(null),[error,setError]=useState(""),[status,setStatus]=useState("");
 const [recipe,setRecipe]=useState("retenteur"),[lot,setLot]=useState(""),[zone,setZone]=useState("");
 const [lotCount,setLotCount]=useState(1);
 const [confirm,setConfirm]=useState<{cmd:KqMediumCommand; label:string; result:string}|null>(null);
 const account=useRef<string|null>(null), working=useRef(false);
 const pending=useRef<{fingerprint:string;requestKey:string}|null>(null);

 const paid=useRef(onPaid);
 useEffect(()=>{paid.current=onPaid;},[onPaid]);
 const read=useCallback(async(command?:KqMediumCommand)=>{
  if(working.current)return false;
  working.current=true;setBusy(true);setError("");
  try{
   const headers:Record<string,string>={};
   let body:string|undefined;
   if(command){
    if(!account.current)throw new Error("Actualise l’atelier avant de confirmer.");
    const fingerprint=JSON.stringify(command);
    if(pending.current?.fingerprint!==fingerprint)pending.current={fingerprint,requestKey:createClientRequestKey()};
    headers[KQ_MEDIUM_ACCOUNT]=account.current;headers["Content-Type"]="application/json";
    body=JSON.stringify({...command,requestKey:pending.current.requestKey});
   }
   const response=await fetch(KQ_MEDIUM_ROUTE,{method:command?"POST":"GET",headers,body,cache:"no-store"});
   const key=response.headers.get(KQ_MEDIUM_ACCOUNT), value=await response.json();
   if(account.current&&key&&account.current!==key){
    account.current=null;pending.current=null;setSnapshot(null);
    throw new Error("Le compte a changé. Recharge l’atelier.");
   }
   if(!response.ok){
    if(response.status<500)pending.current=null;
    throw new Error(value.error??"Atelier momentanément indisponible.");
   }
   account.current=key; setSnapshot(value); if(command){ pending.current=null; if(Number.isFinite(value.cashCents)) paid.current?.(value.cashCents); }
   return true;
  }catch(e){setError(e instanceof Error?e.message:"Atelier momentanément indisponible.");return false;}
  finally{working.current=false;setBusy(false);}
 },[]);
 useEffect(()=>{if(open||equipment)void read();},[open,read,equipment]);

 const pickedRecipe=snapshot?.rules.recipes[recipe];
 const eligible=snapshot?.zones.filter(z=>!z.running&&!snapshot?.livingSoil?.beds[z.id]&&(!targetZoneId||z.id===targetZoneId))??[];
 const target=eligible.find(z=>z.id===zone)??eligible[0];
 const required=(target&&snapshot?.pots?.zones[target.id]?.requiredMl)??(target?.area??0)*(snapshot?.rules.mlPerM2??0);
 const lots=snapshot?.lots.filter(x=>x.freeMl>=required||x.id===target?.lotId)??[];
 const selected=lots.find(x=>x.id===lot)??lots.find(x=>x.id===target?.lotId)??lots[0];
 const batches=Math.min(lotCount,snapshot?.rules.maxBatches??1);
 const hasIngredients=!!pickedRecipe&&Object.entries(pickedRecipe.inputs).every(([code,ml])=>(snapshot?.inventory[code]??0)>=ml*batches);

 const purchaseTray=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(equipment && confirm){
   purchaseTray.current?.scrollIntoView({block:"nearest"});
   purchaseTray.current?.focus({preventScroll:true});
 }},[equipment,confirm]);
 if(equipment) {
  const confirmCard=confirm&&<div className={styles.confirm} style={{gridColumn:"1 / -1"}} ref={purchaseTray} tabIndex={-1} role="group" aria-label="Confirmation du matériel">
    <p>{confirm.label}</p>
    <div className={shelf.productActions}><button type="button" disabled={busy} onClick={async()=>{if(await read(confirm.cmd)){setStatus(confirm.result);setConfirm(null);}}}>Confirmer</button>
    <button type="button" disabled={busy} onClick={()=>setConfirm(null)}>Annuler</button></div>
  </div>;
  const art=(item:string)=><div className={shelf.productArt}><img className={shelf.productImage} src={`/materiel-terralba/${item}.webp`} alt="" width={320} height={320} loading="lazy" /></div>;
  const pots=snapshot?.pots ? getKqPotSelection(snapshot.pots) : [];
  return <>
   {confirmCard}
   {error&&<p style={{gridColumn:"1 / -1"}} role="alert">{error}</p>}{status&&<p style={{gridColumn:"1 / -1"}} role="status">{status}</p>}
   {!snapshot&&!error&&<div style={{gridColumn:"1 / -1"}}><KqGameLoading>Lecture du matériel…</KqGameLoading></div>}
   {snapshot&&equipment==="pots"&&pots.length>0&&<div style={{gridColumn:"1 / -1",order:1}}><KqPotControls view={snapshot} busy={busy} confirm={setConfirm} targetZoneId={targetZoneId}/></div>}
   {snapshot&&equipment==="pots"&&snapshot.repot&&<div style={{gridColumn:"1 / -1",order:1}}><KqRepotControls view={snapshot} busy={busy} confirm={setConfirm}/></div>}
   {snapshot&&equipment==="water"&&snapshot.olla&&Object.entries(snapshot.olla.models).filter(([_,item])=>ollaArt[item.sourceVariant]).map(([code,item])=><article className={shelf.product} data-warehouse-shop-product={code} key={code}>
    {art(ollaArt[item.sourceVariant])}
    <div className={shelf.productHeading}><h4>{item.name} · {litres(item.capacityMl)}</h4><p className={shelf.price}><strong>{formatKqCash(item.priceCents)}</strong><span> / réserve</span></p></div>
    <p className={shelf.usage}>Jusqu’à {item.zoneMaxM2} m² en jeu, sans réseau.</p>
    {snapshot.olla?.owned[code] ? <KqOllaControls fixedModel={code} snapshot={snapshot.olla} cash={snapshot.cashCents} busy={busy} confirm={setConfirm}/> :
      <div className={shelf.productActions}><button type="button" disabled={busy||snapshot.cashCents<item.priceCents} onClick={()=>setConfirm({cmd:{action:"buy-olla",model:code,expectedCents:item.priceCents},label:`Acheter ${item.name} pour ${formatKqCash(item.priceCents)} de jeu ?`,result:"Olla disponible dans ton matériel."})}>Acheter</button></div>}
   </article>)}
   {snapshot&&equipment==="water"&&snapshot.olla?.owned["wepot-15"]&&<div style={{gridColumn:"1 / -1",order:1}}><KqOllaControls legacyOnly snapshot={snapshot.olla} cash={snapshot.cashCents} busy={busy} confirm={setConfirm}/></div>}
  </>;
 }
 return <details className={styles.workbench} open={open} onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary className={board.control}>{targetZoneId ? "Mélange de l’ancienne zone" : "Mélanges des anciennes zones"}</summary>
  {open&&<div className={styles.inner}>
   {error&&<p role="alert">{error}</p>}{status&&<p role="status">{status}</p>}
   {!snapshot&&!error&&<KqGameLoading>Lecture du stock et des zones…</KqGameLoading>}
   {snapshot&&<>
    <p>Fabrique un lot, puis réserve-le pour le prochain semis. Rien ne change pour les cultures en cours.</p>
    <details>
      <summary>Ingrédients et achats</summary>
      {snapshot.rules.seedKit&&<div className={styles.card}>
        <strong>{snapshot.rules.seedKit.name}</strong>
        <p>10 L de terreau · 2 L de lombricompost · 2 L de perlite et vermiculite · 100 mL de mélasse.</p>
        <button type="button" className={board.control} data-medium-kit="" disabled={busy||snapshot.cashCents<snapshot.rules.seedKit.priceCents}
          onClick={()=>{const expectedCents=snapshot.rules.seedKit!.priceCents;setConfirm({cmd:{action:"buy-seed-kit",expectedCents},
            label:`Acheter le kit pour ${formatKqCash(expectedCents)} de jeu ? Les quatre ingrédients seront ajoutés à ton stock.`,result:"Les quatre ingrédients du kit sont en stock."});}}>
          Acheter · {formatKqCash(snapshot.rules.seedKit.priceCents)}
        </button>
        {(snapshot.inventory["KIT-STRUCTURE"]??0)>0&&<p>Perlite et vermiculite : {litres(snapshot.inventory["KIT-STRUCTURE"])} en stock.</p>}
        {(["KIT-COMPOST","KIT-MOLASSES"] as const).map(code=>{
          const remaining=snapshot.inventory[code]??0;
          if(!remaining)return null;
          const name=snapshot.rules.kitComponents?.[code]??code;
          const display=code==="KIT-MOLASSES"?`${remaining} mL`:litres(remaining);
          return <div key={code}><p>{name} : {display} en stock.</p>
            <button type="button" className={board.control} disabled={busy} onClick={()=>setConfirm({cmd:{action:"transfer-kit",code},
              label:code==="KIT-COMPOST"?"Transférer 2 L de compost (1 kg) vers la cuve ? Ce compost ne sera plus disponible pour les semis.":"Transférer 100 mL de mélasse vers la cuve ?",
              result:"Ingrédient disponible dans l’atelier TCO."})}>Transférer {code==="KIT-COMPOST"?"du compost":"de la mélasse"} au TCO</button></div>;
        })}
      </div>}
      {Object.entries(snapshot.rules.ingredients).map(([code,item])=><div key={code} className={styles.card}>
        <strong>{item.name} · {formatKqMediumIngredientQuantity(getKqMediumPackQuantity(item),item)} par sac</strong>
        <p>Stock : {formatKqMediumIngredientQuantity(snapshot.inventory[code]??0,item)}.</p>
        <button type="button" className={board.control} data-medium-buy={code} disabled={busy||snapshot.cashCents<item.priceCents}
          onClick={()=>setConfirm({cmd:{action:"buy",code,expectedCents:item.priceCents},label:`Acheter ${formatKqMediumIngredientQuantity(getKqMediumPackQuantity(item),item)} pour ${formatKqCash(item.priceCents)} de jeu ?`,result:"Ingrédient ajouté au stock."})}>
          Acheter · {formatKqCash(item.priceCents)}
        </button>
      </div>)}
    </details>
    <div className={styles.card}>
      <label>Mélange à fabriquer<select value={recipe} onChange={event=>setRecipe(event.target.value)}>{Object.entries(snapshot.rules.recipes).map(([code,value])=>
        <option key={code} value={code}>{value.name}</option>)}</select></label>
      {pickedRecipe&&<>
        <label>Nombre de lots<select value={batches} onChange={event=>setLotCount(Number(event.currentTarget.value))}>
          {Array.from({length:snapshot.rules.maxBatches},(_,index)=><option key={index+1} value={index+1}>{index+1}</option>)}
        </select></label>
        <p>{recipe==="semis-kit" ? "Rétention intermédiaire en jeu. Le terreau sert de base, le lombricompost est l’amendement et le mélange minéral donne la structure. La mélasse reste à part pour le TCO." : recipe.startsWith("biochar-") ? `Le mélange au biochar ralentit la perte d’humidité en jeu (${pickedRecipe.dryRatePercent===75?"rétention renforcée":"rétention légère"}). Évite de le choisir si la zone reste déjà trop humide.` : pickedRecipe.dryRatePercent<100 ? "Retient l’eau plus longtemps. Utile si la zone sèche trop vite, moins intéressant si elle reste déjà trop humide." : "Séchage au rythme habituel, sans modificateur de rétention."}</p>
        <p>Produit {litres(pickedRecipe.outputMl*batches)}. Consomme {Object.entries(pickedRecipe.inputs).map(([code,ml])=>`${formatKqMediumIngredientQuantity(ml*batches,snapshot.rules.ingredients[code])} de ${(snapshot.rules.ingredients[code]?.name??snapshot.rules.kitComponents?.[code]??code).toLowerCase()}`).join(" et ")} en jeu.</p>
        {recipe.startsWith("biochar-")&&<small>Quantités et effets simulés, pas une recette réelle. Pas de bonus direct au rendement.</small>}
        <button className={board.control} type="button" data-medium-blend="" disabled={busy||!hasIngredients}
          onClick={()=>setConfirm({cmd:{action:"blend",recipe,batches,expectedRecipeRevision:snapshot.rules.revision},label:`Préparer ${litres(pickedRecipe.outputMl*batches)} de « ${pickedRecipe.name} » avec les ingrédients indiqués ?`,result:"Le lot est prêt à être réservé."})}>Fabriquer le lot</button>
        {!hasIngredients&&<small>Il manque des ingrédients en stock.</small>}
      </>}
    </div>
    <KqMediumBudget snapshot={snapshot} batches={batches}/>
    {snapshot.lots.length>0&&<div className={styles.card}>
      <h3>Prochain semis</h3>
      {target?<>
        <label>Zone<select value={target.id} onChange={event=>setZone(event.target.value)}>
          {eligible.map(z=><option key={z.id} value={z.id}>{z.name} · {z.area} m²</option>)}</select></label>
        {selected ? <label>Lot<select value={selected.id} onChange={event=>setLot(event.target.value)}>
          {lots.map(value=><option key={value.id} value={value.id}>{value.name} · {litres(value.freeMl)} libres</option>)}</select></label>
          :<p>Aucun lot libre ne couvre ces {target.area} m².</p>}
        <p>Volume nécessaire : {litres(required)}.{target.lotId&&` Déjà réservé : ${litres(target.assignedMl??0)}.`}</p>
        {selected&&selected.id!==target.lotId&&<button type="button" className={board.control} data-medium-reserve="" disabled={busy}
          onClick={()=>setConfirm({cmd:{action:"reserve",zoneId:target.id,lotId:selected.id,expectedArea:target.area},label:`Réserver ${litres(required)} de « ${selected.name} » pour ${target.name} ? Le lot sera consommé au semis.`,result:"Volume réservé pour le prochain semis."})}>Réserver pour le semis</button>}
        {target.lotId&&<button type="button" className={board.control} disabled={busy}
          onClick={()=>setConfirm({cmd:{action:"cancel",zoneId:target.id,lotId:target.lotId!},label:"Libérer le volume réservé et le rendre au stock disponible ?",result:"Réservation annulée ; lot disponible."})}>Libérer la réservation</button>}
      </>:<p>Aucune zone libre. Le lot reste en stock.</p>}
    </div>}
    {snapshot.zones.some(z=>z.activeRatePercent!==null)&&<details><summary>Mélanges déjà en culture</summary><ul>
      {snapshot.zones.filter(z=>z.activeRatePercent!==null).map(z=><li key={z.id}>{z.name} · {z.activeRatePercent===100?"substrat de base":z.activeRatePercent===90?"substrat de semis":z.activeRatePercent===85?"biochar · rétention légère":z.activeRatePercent===75?"biochar · rétention renforcée":"substrat rétenteur"}</li>)}</ul></details>}
   </>}
   {confirm&&<div className={styles.confirm} role="group" aria-label="Confirmation du mélange">
    <p>{confirm.label}</p>
    <button className={board.control} data-medium-confirm="" type="button" disabled={busy} onClick={async()=>{if(await read(confirm.cmd)){setStatus(confirm.result);setConfirm(null);}}}>Confirmer</button>
    <button className={board.control} type="button" disabled={busy} onClick={()=>setConfirm(null)}>Annuler</button>
   </div>}
   <button className={board.control} type="button" disabled={busy} onClick={()=>void read()}>Actualiser les mélanges</button>
  </div>}
 </details>;
}
