"use client";

import {createContext,useState,type ReactNode} from "react";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import css from "./KqBedLifeMenu.module.css";

const tabs={fauna:"Faune",microbes:"Microbes",auxiliaries:"Auxiliaires"};
type Tab=keyof typeof tabs;
type Summary={bed:KqLivingBed;onObserve?:()=>void};
export const KqFaunaSummaryContext=createContext<Summary|null>(null);

type Props=Summary&{
 locked:boolean;initialTab?:Tab;fauna:ReactNode;microbes:ReactNode;auxiliaries:ReactNode;extras:ReactNode;
};

export function KqBedLifeMenu({bed,locked,onObserve,fauna,extras,microbes,auxiliaries,initialTab="fauna"}:Props){
 const [page,setPage]=useState<Tab>(initialTab);
 return <div className={css.menu} data-life-view={page}>
  <nav aria-label="Habitants du bac">
   {(Object.keys(tabs) as Tab[]).map(id=><button type="button" key={id} disabled={locked}
     data-life-tab={id} aria-pressed={page===id} onClick={()=>setPage(id)}>{tabs[id]}</button>)}
  </nav>
  <div className={css.content}>
   {page==="fauna"&&<KqFaunaSummaryContext.Provider value={{bed,onObserve}}>{fauna}</KqFaunaSummaryContext.Provider>}
   {page==="microbes"&&microbes}
   {page==="auxiliaries"&&<div className={css.pbi}>{auxiliaries}</div>}
   {page!=="auxiliaries"&&<div className={css.extras}>{extras}</div>}
  </div>
 </div>;
}
