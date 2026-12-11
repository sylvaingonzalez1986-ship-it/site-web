"use client";
import {useState} from "react";
import {breakEvenWholeGrams,catalogPurchasePlan,standaloneUseCost} from "@/lib/kq-catalog-economy";
import {getKqMediumPackQuantity,type KqMediumSnapshot} from "@/lib/kq-medium-recipes";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import styles from "./KqTcoWorkbench.module.css";

export function KqMediumBudget({snapshot,batches}:{snapshot:KqMediumSnapshot;batches:number}){
 const [net,setNet]=useState("");
 const match=net.trim().replace(",",".").match(/^\d{1,4}(?:\.\d{1,2})?$/);
 const netCents=match?Math.round(Number(match[0])*100):0;
 const {seedKit,ingredients,recipes}=snapshot.rules;
 const singles=Object.fromEntries(Object.entries(ingredients).map(([code,pack])=>[code,{key:pack.name,cents:pack.priceCents,contents:{[code]:getKqMediumPackQuantity(pack)}}]));
 const shared=seedKit?{key:seedKit.name,cents:seedKit.priceCents,contents:seedKit.contents}:undefined;
 const kitOnly=Object.keys(seedKit?.contents??{}).filter(code=>!singles[code]);
 return <details>
  <summary>Comparer le budget et la rétention</summary>
  <p>Pour {batches} {batches===1?"lot":"lots"} de chaque recette. Les volumes produits peuvent différer.</p>
  <label>Prix de vente net envisagé (€/g, facultatif)<input type="text" inputMode="decimal" value={net}
    placeholder="Ex. 3,00" maxLength={7} onChange={event=>setNet(event.target.value)} aria-invalid={net!==""&&netCents===0}/></label>
  {net!==""&&netCents===0&&<p>Saisis un prix net positif, par exemple 3,00.</p>}
  {Object.entries(recipes).map(([code,recipe])=>{
   const demand=Object.fromEntries(Object.entries(recipe.inputs).map(([k,units])=>[k,units*batches]));
   const plan=catalogPurchasePlan(demand,snapshot.inventory,singles,shared,kitOnly);
   const cost=standaloneUseCost(demand,singles);
   const breakEven=plan&&breakEvenWholeGrams(plan.cashCents,netCents);
   const retention=recipe.dryRatePercent===100?"Rétention de base":recipe.dryRatePercent<=80?"Forte rétention":"Rétention intermédiaire";
   return <div key={code} className={styles.card}>
    <strong>{recipe.name} · {(recipe.outputMl*batches/1000).toLocaleString("fr-FR")} L</strong>
    <p>{retention} · {plan?<>Achats à prévoir : <strong>{formatKqCash(plan.cashCents)}</strong></>:"Achats : coût non déterminé"}
      {plan&&plan.cashCents>snapshot.cashCents?" · Trésorerie insuffisante":""}</p>
    {plan&&plan.items.length>0&&<p>{plan.items.map(x=>`${x.count} × ${x.key}`).join(" · ")}. Les restes sont conservés.</p>}
    {cost!==null?<p>Valeur des quantités utilisées : {formatKqCash(cost)} au tarif de remplacement.</p>:<p>Le prix du kit est commun à ses ingrédients ; pas de coût attribué arbitrairement au mélange.</p>}
    {breakEven!==null&&breakEven>0&&<p>Ces achats représentent la recette de <strong>{breakEven} g</strong> vendus à ton prix net.</p>}
   </div>;
  })}
  <small>Ce seuil ne comprend ni les autres frais de culture ni une promesse de rendement. La rétention décrit le comportement du jeu, pas un score écologique.</small>
 </details>;
}
