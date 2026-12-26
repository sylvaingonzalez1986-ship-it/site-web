"use client";
import Image from "next/image";
import { ArrowRight, Check, Package, Store, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { KqCommerceSnapshot } from "@/lib/kanab-quest-commerce";
import { KQ_MERCH_PRODUCTS, type KqMerchProductCode } from "@/lib/kanab-quest-merch";
import { getKqOnlinePackaging } from "@/lib/kanab-quest-online";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { confirmedNewShopReceipts, getKqLiveShopEvidence, type KqLiveShopEvidence } from "@/lib/kq-shop-live-evidence";
import type { KqShopActivityReceipt } from "@/lib/kanab-quest-shop-activity";
import { KqShopPackage } from "./KqShopLabelArtwork";
import { useKqLanguage } from "./KqLanguage";
import { useKqSceneMotion } from "./useKqSceneMotion";
import styles from "./KqLivingShop.module.css";

const format=(n:number)=>n.toLocaleString("fr-FR");
function MerchArt({code}:{code:KqMerchProductCode}){
  const n=KQ_MERCH_PRODUCTS.findIndex(row=>row.code===code);
  return <span aria-hidden="true" className={styles.merchArt} style={{backgroundPosition:`${(n%3)*50}% ${Math.floor(n/3)*100}%`}}/>;
}
function Parcel({sale,packagingImage}:{sale:KqShopActivityReceipt;packagingImage?:string}){
  return <div className={styles.saleParcel} aria-hidden="true">
    <svg viewBox="0 0 96 76" fill="none" stroke="#173d35" strokeWidth="2.5" strokeLinejoin="round">
      <path d="M7 25 43 8 89 23 55 42Z" fill="#eac78d"/>
      <path d="M7 25 55 42V70L7 53Z" fill="#b57f49"/>
      <path d="M55 42 89 23V52L55 70Z" fill="#dca86a"/>
      <path d="M31 14 74 31 63 37 19 20Z" fill="#f3dc9d"/>
      <path d="M19 30 31 34V51L19 47Z" fill="#f8eaca"/>
      <path d="M20 39 29 42M20 44 29 47" />
      <path d="M62 50 80 40V48L62 58Z" fill="#286656"/>
      <path d="M66 51 70 52 77 44" stroke="#fff4d8"/>
    </svg>
    {sale.kind==="merch"?<MerchArt code={sale.code}/>:packagingImage?<span className={styles.salePackIcon}><Image src={packagingImage} alt="" width={40} height={40}/></span>:null}
    <b>×{format(sale.quantity)}</b>
  </div>;
}
export function KqShopSaleScene({data}:{data:KqCommerceSnapshot}){
  const {lang}=useKqLanguage();
  const en=lang==="en",money=(cents:number)=>en?new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"}).format(cents/100):formatKqCash(cents);
  const evidence=getKqLiveShopEvidence(data);
  const previous=useRef<KqLiveShopEvidence|null>(null);
  const seen=useRef(new Set<string>());
  const [fresh,setFresh]=useState<{id:string;count:number}|null>(null);
  const {ref,status}=useKqSceneMotion<HTMLDivElement>();
  // Stable signature: the live clock can rerender the surrounding UI without
  // restarting a confirmed sale's finite animation.
  const signature=JSON.stringify([evidence.scope,evidence.time,evidence.revision,evidence.flowerOrders,evidence.merchUnits,evidence.receipts.map(r=>r.id)]);
  useEffect(()=>{
    if(previous.current&&previous.current.scope!==evidence.scope){seen.current.clear();setFresh(null);}
    const next=confirmedNewShopReceipts(previous.current,evidence).filter(sale=>!seen.current.has(sale.id));
    previous.current=evidence;
    for(const sale of evidence.receipts)seen.current.add(sale.id);
    // Recent receipts are bounded and counters/receipt times prevent replay.
    // Retain a bounded set across refreshes, never persist or touch save data.
    if(seen.current.size>512)seen.current=new Set([...seen.current].slice(-256));
    if(next.length){
      setFresh({id:next[0].id,count:next.length});
    }
    // evidence is described by the immutable snapshot signature.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[signature]);
  useEffect(()=>{
    if(!fresh)return;
    const timeout=window.setTimeout(()=>setFresh(null),1550);
    return ()=>window.clearTimeout(timeout);
  },[fresh]);
  const sale=(fresh&&evidence.receipts.find(r=>r.id===fresh.id))||evidence.receipts[0];
  const source=sale?.kind==="flower"?data.online?.recentSales?.find(r=>"flower:"+r.id===sale.id):undefined;
  const sourceListing=source?data.online?.listings?.find(l=>l.id===source.listingId):undefined;
  const packagingImage=sourceListing?getKqOnlinePackaging(sourceListing.packagingCode)?.image:undefined;
  const animated=!!sale&&fresh?.id===sale.id;
  const date=sale?new Date(sale.soldAt).toLocaleString(en?"en-IE":"fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):"";
  if(!data.online)return null;
  const units=sale?(en?(sale.kind==="flower"?(sale.quantity===1?"pack":"packs"):(sale.quantity===1?"item":"items")):sale.quantity===1?(sale.kind==="flower"?"paquet":"article"):sale.unitLabel):"";
  return <div ref={ref} className={styles.receipt} data-shop-sale-scene data-motion-state={status} data-fresh={animated||undefined} data-receipt-id={sale?.id??""}>
    <header className={styles.saleHeader}><strong>{animated?(en?"New sale":"Nouvelle vente"):(en?"Latest sale":"Dernière vente")}</strong>{sale?<span>{date}</span>:null}</header>
    {sale?<><div className={styles.saleStage} aria-hidden="true">
      <div className={styles.customer}><Image src="/contest/avatars/chanvrier-v6/head-crop.webp" alt="" width={68} height={68}/><span><Check size={16}/></span></div>
      <ArrowRight className={styles.arrow} size={19}/><Parcel sale={sale} packagingImage={packagingImage}/><ArrowRight className={styles.arrow} size={19}/>
      <div className={styles.saleMoney}><Wallet size={28}/><strong>{sale.netPayoutCents===null?"—":money(sale.netPayoutCents)}</strong></div>
    </div><div className={styles.saleCaption}><span><b>{sale.name}</b> · {format(sale.quantity)} {units}{sale.formatGrams? `${en?" · ":" de "}${sale.formatGrams} g`:""}</span><small>{sale.netPayoutCents===null?(en?"Payout unavailable":"Versement indisponible"):`${money(sale.netPayoutCents)} ${en?"credited":"versés"}`}{animated&&fresh.count>1?` · ${fresh.count} ${en?"new receipts":"reçus nouveaux"}`:""}</small></div>
    <p className={styles.sr} role="status">{animated?`${en?"Confirmed sale":"Vente confirmée"} : ${sale.name}, ${sale.quantity} ${units}, ${sale.netPayoutCents===null?(en?"payout unavailable":"versement indisponible"):money(sale.netPayoutCents)+(en?" credited":" versés")}`:""}</p></>:<p className={styles.empty}>{evidence.receiptsComplete?(en?"No recent sales recorded.":"Aucune vente récente enregistrée."):(en?"Recent history unavailable.":"Historique récent indisponible.")}</p>}
  </div>;
}
export function KqLivingShop({data,onSelect,onMerch,onSales}:{data:KqCommerceSnapshot;onSelect:(id:string)=>void;onMerch:()=>void;onSales:()=>void}){
  const {lang}=useKqLanguage();
  const en=lang==="en",money=(cents:number)=>en?new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"}).format(cents/100):formatKqCash(cents);
  if(!data.online)return null;
  const e=getKqLiveShopEvidence(data);
  const flowers=e.flowers.slice(0,3),merch=e.merchandise.slice(0,Math.max(1,3-flowers.length));
  const more=e.flowers.length+e.merchandise.length-flowers.length-merch.length;
  return <section className={styles.shop} aria-label={en?"Living shop":"Boutique vivante"} data-living-shop data-shop-open={e.open} data-shop-stock-flowers={e.flowerStock??"unknown"} data-shop-stock-merch={e.merchStock??"unknown"}>
    <header className={styles.shopHeader}><h2><Store size={19} aria-hidden="true"/>{en?"The shop":"La boutique"}</h2><span data-open={e.open}>{e.open?(en?"Open":"Ouverte"):(en?"Closed":"Fermée")}</span></header>
    <div className={styles.showroom}>
      <Image className={styles.banner} src={data.online.studio?.style==="craft"?"/placard/boutique/vitrine/atelier.webp":"/placard/boutique/vitrine/rivage.webp"} width={1152} height={230} alt="" sizes="(max-width: 720px) 100vw, 720px"/>
      <div className={styles.shopCounts}><span><Package size={16}/><b>{e.flowerStock===null?"—":format(e.flowerStock)}</b> {en?"packs":"paquets"}</span><span><b>{e.merchStock===null?"—":format(e.merchStock)}</b> {en?"items":"articles"}</span></div>
      {flowers.length+merch.length>0?<ul className={styles.shelf} aria-label={en?"Products available now":"Produits réellement disponibles"}>{flowers.map(listing=>{
        const material=getKqOnlinePackaging(listing.packagingCode)?.family;
        return <li key={"flower:"+listing.id}><button type="button" onClick={()=>onSelect(listing.id)} data-living-listing={listing.id}><span className={styles.product}>{material?<KqShopPackage material={material} grams={listing.formatGrams} variety={listing.name} label={listing.label}/>:<Package size={36}/>}<b>×{format(listing.remainingPackets)}</b></span><strong>{listing.name}</strong><small>{money(listing.packetPriceCents)}</small></button></li>;
      })}{merch.map(row=><li key={"merch:"+row.code}><button type="button" data-living-merch={row.code} onClick={onMerch}><span className={styles.product}><MerchArt code={row.code}/><b>×{row.quantity===null?"—":format(row.quantity)}</b></span><strong>{row.product.name}</strong><small>{row.priceCents===null?"—":money(row.priceCents)}</small></button></li>)}</ul>:<div className={styles.emptyShelf}><Package size={29} aria-hidden="true"/><strong>{!e.open?(en?"Sales paused · stock kept":"Ventes en pause · stock conservé"):(e.flowerStock===null||e.merchStock===null)?(en?"Check stock":"Stock à vérifier"):(en?"Empty shelves":"Rayons vides")}</strong></div>}
      <button type="button" className={styles.stockLink} onClick={onSales}>{more===1?(en?"View the other product":"Voir l’autre référence"):more>1?(en?`View ${more} other products`:`Voir les ${more} autres références`):(en?"My listings":"Mon stock en vente")} <ArrowRight size={16}/></button>
    </div>
    <KqShopSaleScene data={data}/>
  </section>;
}
