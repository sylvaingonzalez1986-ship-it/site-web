"use client";

import {createContext,useState,type ReactNode} from "react";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import css from "./KqBedLifeMenu.module.css";

// Keep the three resident families independent; microbes are part of the soil.
const tabs={fauna:"Auxiliaires",companions:"Plantes compagnes",auxiliaries:"PBI"};
type Tab=keyof typeof tabs;
type Summary={bed:KqLivingBed;onObserve?:()=>void};
export const KqFaunaSummaryContext=createContext<Summary|null>(null);

type Props=Summary&{
 locked:boolean;initialTab?:Tab;fauna:ReactNode;microbes:ReactNode;auxiliaries:ReactNode;companions?:ReactNode;extras:ReactNode;
};

export function KqBedLifeMenu({bed,locked,onObserve,fauna,extras,microbes,auxiliaries,companions,initialTab="fauna"}:Props){
 const [page,setPage]=useState<Tab>(initialTab);
 const [soil,setSoil]=useState<"animals"|"microbes">("animals");
 const soilActive=page==="fauna";
 return <div className={css.menu} data-life-view={soilActive&&soil==="microbes"?"microbes":page}>
  <nav data-kq-palette="choices" aria-label="Habitants du bac">
   {(Object.keys(tabs) as Tab[]).map(id=><button type="button" key={id} disabled={locked}
     data-life-tab={id} aria-pressed={page===id} onClick={()=>{setPage(id);if(id==="fauna")setSoil("animals");}}>{tabs[id]}</button>)}
  </nav>
  <div className={css.content}>
   {soilActive&&<div className={css.soilNav} role="group" data-kq-palette="choices" aria-label="Vie du sol">
    <button type="button" disabled={locked} aria-pressed={soil==="animals"} onClick={()=>setSoil("animals")}>Faune du sol</button>
    <button type="button" data-life-tab="microbes" disabled={locked} aria-pressed={soil==="microbes"} onClick={()=>setSoil("microbes")}>Microbes</button>
   </div>}
   {soilActive&&soil==="animals"&&<KqFaunaSummaryContext.Provider value={{bed,onObserve}}>{fauna}</KqFaunaSummaryContext.Provider>}
   {soilActive&&soil==="microbes"&&microbes}
   {page==="companions"&&(companions??<p>Aucune plantation disponible sur ce relevé.</p>)}
   {page==="auxiliaries"&&<div className={css.pbi}>{auxiliaries}</div>}
   {soilActive&&<div className={css.extras}>{extras}</div>}
  </div>
 </div>;
}
