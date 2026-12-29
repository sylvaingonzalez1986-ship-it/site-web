"use client";
import Image from "next/image";
import Link from "@/components/navigation/NavigationLink";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/data/products";
import { PRODUCT_CULTURE_LABELS } from "@/data/products";
import type { Producer } from "@/types/store";
import { getShopCardPrice } from "@/lib/shop-price-sort";
import { shopProductHref } from "@/lib/shop-origin";
import styles from "./MarketShelf.module.css";
import { getMarketShelfMotionStep, drawMarketShelfMotionFrame, isMarketShelfPaused, subscribeMarketShelfPause } from "./market-shelf-motion";

const price=(product:Product)=>{
  const amount=getShopCardPrice(product);
  if(amount===null)return "Voir les formats";
  const formatted=new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(amount);
  if(product.variantOptions?.length)return `Dès ${formatted}`;
  return product.weightGrams&&product.weightGrams!==1? `${formatted} / ${product.weightGrams} g`:`${formatted} / g`;
};
type Props={ products:Product[]; producers:Producer[]; producer:Producer|null; onShowProducer:(id:string)=>void };
export function MarketShelf({products,producers,producer,onShowProducer}:Props){
  const [picked,setPicked]=useState(products[0]?.id);
  const [animated,setAnimated]=useState(false);
  const [greeting,setGreeting]=useState(false);
  const canvas=useRef<HTMLCanvasElement>(null), scene=useRef<HTMLDivElement>(null), rail=useRef<HTMLDivElement>(null);
  const helloTimer=useRef<number|undefined>(undefined);
  useEffect(()=>{
    const target=canvas.current, box=scene.current;
    if(!target||!box)return;
    const context=target.getContext("2d",{alpha:false});if(!context)return;
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible=true,active=true,ready=false,timer:number|undefined,index=0;
    const atlas=new window.Image();
    const stop=()=>{if(timer!==undefined)window.clearTimeout(timer);timer=undefined;};
    const tick=()=>{
      if(!active||!ready||!visible||document.hidden||isMarketShelfPaused())return;
      const step=getMarketShelfMotionStep(media.matches,index);
      drawMarketShelfMotionFrame(context,atlas,step);
      setAnimated(true);
      index=step.next;
      timer=window.setTimeout(tick,step.duration);
    };
    const sync=()=>{stop();if(!active)return;if(isMarketShelfPaused()){setAnimated(false);return}if(visible&&!document.hidden&&ready)tick();};
    const onPreferenceChange=()=>{index=0;sync();};
    atlas.onload=()=>{ready=atlas.naturalWidth===2880&&atlas.naturalHeight===1440;sync()};
    atlas.onerror=()=>{ready=false;stop();setAnimated(false)};
    atlas.src="/marche/etal-animation.webp";
    const observer=typeof IntersectionObserver!=="undefined"?new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??false;sync()}):null;
    observer?.observe(box);document.addEventListener("visibilitychange",sync);
    const unsubscribe=subscribeMarketShelfPause(sync);
    if(typeof media.addEventListener==="function")media.addEventListener("change",onPreferenceChange);
    else media.addListener(onPreferenceChange);
    return()=>{active=false;stop();unsubscribe();atlas.onload=null;atlas.onerror=null;observer?.disconnect();document.removeEventListener("visibilitychange",sync);if(typeof media.removeEventListener==="function")media.removeEventListener("change",onPreferenceChange);else media.removeListener(onPreferenceChange)};
  },[]);
  useEffect(()=>()=>{if(helloTimer.current!==undefined)window.clearTimeout(helloTimer.current)},[]);
  const product=products.find(p=>p.id===picked)??products[0];
  if(!product)return null;
  const farm=producers.find(p=>p.id===product.producerId);
  const select=(index:number)=>{
    const item=products[(index+products.length)%products.length];if(!item)return;
    setPicked(item.id);const node=rail.current?.querySelector<HTMLButtonElement>(`[data-shelf-index="${products.indexOf(item)}"]`);
    node?.scrollIntoView({block:"nearest",inline:"nearest",behavior:"auto"});
  };
  const href=shopProductHref(`/boutique/fleurs-cbd/${encodeURIComponent(product.id)}`,{surface:"market",selection:"all",entry:product.id});
  return <section className={styles.shelf} aria-label="Étal du moment" data-market-weekly-shelf>
    <div ref={scene} className={styles.scene}>
      <Image className={styles.art} src="/marche/etal-breton.webp" alt="" fill sizes="(max-width: 700px) 100vw, 65vw" unoptimized style={{visibility:animated?"hidden":"visible"}} />
      <canvas ref={canvas} hidden={!animated} width={720} height={240} className={styles.canvas} aria-hidden="true"/>
      <div className={styles.sceneCopy}><h2>L’ÉTAL<br/>DU MOMENT.</h2><p>Les récoltes de nos fermes.</p></div>
      <button type="button" className={styles.mascotHit} aria-label="Saluer le personnage du marché" onClick={()=>{window.clearTimeout(helloTimer.current);setGreeting(true);helloTimer.current=window.setTimeout(()=>setGreeting(false),2300)}}/>
      {greeting&&<span className={styles.greeting} role="status">Bienvenue au marché !</span>}
    </div>
    <div className={styles.feature} data-ui-commerce="paper" data-ui-shape="panel">
      <div key={product.id} className={styles.featureCopy}><span className={styles.kicker}>Sélection de la semaine</span><h3>{product.name}</h3><p>{farm?.name??"Les Chanvriers Bretons"}<br/>{product.cultureMode?PRODUCT_CULTURE_LABELS[product.cultureMode]:""} · En stock</p><strong className={styles.price}>{price(product)}</strong><Link href={href} data-ui-commerce="primary" data-ui-shape="control" className="btn-cartoon btn-primary block mt-2 text-center">Voir la fiche</Link></div>
      <div className={styles.featurePhoto}><Image src={product.images?.[0]??product.image} alt={product.name} fill sizes="(max-width:700px) 130px, 200px" /></div>
    </div>
    <div className={styles.railHeading}><h2>À L’ÉTAL</h2>{products.length>1&&<div className={styles.railControls}><button type="button" data-ui-shape="control" aria-label="Référence précédente" className="btn-cartoon btn-secondary" onClick={()=>select(products.indexOf(product)-1)}>‹</button><button type="button" data-ui-shape="control" aria-label="Référence suivante" className="btn-cartoon btn-secondary" onClick={()=>select(products.indexOf(product)+1)}>›</button></div>}</div>
    <div ref={rail} className={styles.rail} aria-label="Références de l’étal">{products.map((p,index)=><button type="button" key={p.id} data-shelf-index={index} aria-pressed={p.id===product.id} data-ui-shape="panel" className={styles.railItem} onClick={()=>setPicked(p.id)}><div className={styles.railPhoto}><Image src={p.images?.[0]??p.image} alt="" fill sizes="120px" /></div><strong>{p.name}</strong><span>{price(p)}</span></button>)}</div>
    {producer&&<aside className={styles.farm}><div className={styles.farmPhoto}><Image src={producer.image} alt="" fill sizes="80px"/></div><div><span className={styles.kicker}>Producteur à l’honneur</span><h3>{producer.name}</h3><p>{producer.department||producer.region||producer.location}</p><button type="button" data-ui-shape="control" className="btn-cartoon btn-primary" onClick={()=>onShowProducer(producer.id)}>Portrait de la ferme</button></div></aside>}
  </section>;
}
