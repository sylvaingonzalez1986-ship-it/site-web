"use client";
import { useMemo, useState } from "react";
import type { Product } from "@/data/products";
import type { Producer } from "@/types/store";
import { getProductRotationDay } from "@/lib/product-rotation";
import { getMarketShelfProducts, isMarketShelfCandidate, normalizeMarketShelf, MARKET_SHELF_SLOTS, type MarketShelfConfig } from "@/lib/market-shelf";
import { dedupeProducts } from "@/lib/product-dedup";
import { isProductInStock } from "@/lib/product-stock";

type Props={value?:MarketShelfConfig; products:Product[]; producers:Producer[]; ownProducer:Producer; onChange:(config:MarketShelfConfig)=>void};
export function AdminMarketShelf({value,products,producers,ownProducer,onChange}:Props){
  const config=normalizeMarketShelf(value);
  const [day]=useState(()=>getProductRotationDay(new Date()));
  const [query,setQuery]=useState("");
  const pool=useMemo(()=>dedupeProducts(products).filter(isMarketShelfCandidate),[products]);
  const selected=new Set(config.productIds);
  const preview=getMarketShelfProducts(products,config,day);
  const next=getMarketShelfProducts(products,config,day+7);
  const source=[ownProducer,...producers.filter(p=>p.id!==ownProducer.id)];
  const set=(change:Partial<MarketShelfConfig>)=>onChange(normalizeMarketShelf({...config,...change}));
  const move=(id:string,delta:number)=>{
    const ids=[...config.productIds];const index=ids.indexOf(id),to=index+delta;
    if(index<0||to<0||to>=ids.length)return;
    [ids[index],ids[to]]=[ids[to],ids[index]];set({productIds:ids});
  };
  return <section className="cartoon-panel mt-6 bg-white p-4" aria-labelledby="market-shelf-admin-title" data-admin-market-shelf>
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 id="market-shelf-admin-title" className="font-display text-3xl text-ink">L’étal du moment</h3><label className="flex min-h-11 items-center gap-2 font-semibold"><input type="checkbox" checked={config.enabled} onChange={e=>set({enabled:e.currentTarget.checked})}/> Afficher l’étal</label></div>
    <p className="mt-1 text-sm text-charcoal">Une seule sélection pour l’accueil et le Marché : jusqu’à {MARKET_SHELF_SLOTS} fleurs disponibles. La rotation change le lundi à minuit (Paris). La grille du catalogue et les badges Nouveauté restent indépendants.</p>
    <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Mode de sélection"><button type="button" className="btn-cartoon btn-secondary min-h-11" aria-pressed={config.mode==="weekly"} onClick={()=>set({mode:"weekly"})}>Rotation hebdomadaire</button><button type="button" className="btn-cartoon btn-secondary min-h-11" aria-pressed={config.mode==="manual"} onClick={()=>set({mode:"manual"})}>Ma sélection fixe</button></div>
    <div className="mt-4 grid gap-2 sm:grid-cols-2" aria-live="polite">
      {[["Cette semaine",preview],["Semaine prochaine",next]].map(([label,rows])=><div key={label as string} className="border border-[#087b70] bg-cream p-3"><p className="font-bold text-ink">{label as string}</p>{(rows as Product[]).length===0?<p className="text-sm">Aucun produit disponible</p>:<ol className="mt-1 list-decimal pl-5 text-sm">{(rows as Product[]).map(row=><li key={row.id}>{row.name}</li>)}</ol>}</div>)}
    </div>
    <p className="mt-4 text-sm">{config.mode==="weekly"?"Coche les références autorisées à tourner. Si aucune n’est cochée, toutes les fleurs disponibles participent.":"L’ordre ci-dessous détermine les quatre références affichées. Sans sélection, l’étal ne présente aucun produit."} Les ruptures et retraits sont automatiquement écartés.</p>
    <div className="mt-3 flex flex-wrap items-center gap-2"><label className="grow">
      <span className="block text-xs font-semibold uppercase">Chercher une référence</span><input type="search" className="h-11 w-full border-2 border-[#1a1a1a] px-2" value={query} onChange={e=>setQuery(e.currentTarget.value)} placeholder="Nom du produit"/>
    </label><button type="button" className="btn-cartoon btn-secondary min-h-11" onClick={()=>set({productIds:[]})}>{config.mode==="weekly"?"Toutes disponibles":"Vider la sélection"}</button></div>
    {config.productIds.length>0&&<ol className="mt-2 grid gap-1" aria-label="Ordre de sélection">{config.productIds.map((id,i)=>{const item=pool.find(p=>p.id===id);return <li key={id} className="flex flex-wrap items-center gap-1 border-b bg-cream px-2 py-1"><span className="min-w-0 flex-1 text-sm">{i+1}. {item?.name??"Référence supprimée"}</span><button type="button" className="min-h-11 min-w-11 border" disabled={i===0} aria-label={`Monter ${item?.name??id}`} onClick={()=>move(id,-1)}>↑</button><button type="button" className="min-h-11 min-w-11 border" disabled={i===config.productIds.length-1} aria-label={`Descendre ${item?.name??id}`} onClick={()=>move(id,1)}>↓</button><button type="button" className="min-h-11 min-w-11 border" aria-label={`Retirer ${item?.name??id}`} onClick={()=>set({productIds:config.productIds.filter(x=>x!==id)})}>×</button></li>})}</ol>}
    <div className="mt-3 grid max-h-80 gap-1 overflow-y-auto" aria-label="Références disponibles">{pool.filter(p=>p.name.toLocaleLowerCase("fr").includes(query.toLocaleLowerCase("fr"))).map(p=><label key={p.id} className="flex min-h-11 items-center gap-2 border-b py-1 text-sm"><input type="checkbox" checked={selected.has(p.id)} onChange={e=>set({productIds:e.currentTarget.checked?[...config.productIds,p.id]:config.productIds.filter(id=>id!==p.id)})}/><span className="min-w-0 flex-1">{p.name}</span><span className="text-xs">{isProductInStock(p)?"En stock":"Rupture"}</span></label>)}</div>
    <label className="mt-4 block text-sm font-bold">Producteur à l’honneur<select className="mt-1 min-h-11 w-full border-2 border-[#1a1a1a] bg-white px-2" value={config.producerId??""} onChange={e=>set({producerId:e.currentTarget.value||null})}><option value="">Automatique, selon les références choisies</option>{source.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <p className="mt-3 text-xs text-charcoal">Brouillon : utilise « Sauvegarder » dans l’Admin pour appliquer tes changements. Aucun prix, stock ou lot n’est modifié par ce réglage.</p>
  </section>;
}
