import {useContext,useId} from "react";
import {ChevronRight,Search} from "lucide-react";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import {KqFaunaSummaryContext} from "./KqBedLifeMenu";
import menu from "./KqBedLifeMenu.module.css";
import {getKqFaunaOverview,type KqFaunaFamily} from "@/lib/kq-bed-fauna-overview";
import type {KqBedColonies} from "@/lib/kq-medium-recipes";
import css from "./KqBedFaunaOverview.module.css";

const families={worms:"Vers de terre",springtails:"Collemboles",woodlice:"Cloportes",fungi:"Mycélium"} as const;
const signs={tracked:"●",introduced:"◷",unknown:"?",absent:"−",extinct:"×",vacated:"↗"} as const;

export function KqBedFaunaOverview({colonies,selected,change,disabled,controls,springtailPrice}:{
 springtailPrice?:number;
 colonies:KqBedColonies;selected:KqFaunaFamily|null;change:(family:KqFaunaFamily)=>void;disabled:boolean;controls:string;
}){
 const overview=getKqFaunaOverview(colonies),id=useId();
 const summary=useContext(KqFaunaSummaryContext);
 if(summary){
  const {bed,onObserve}=summary;
  const props=(family:KqFaunaFamily)=>({
   "data-fauna-family":family,"data-fauna-state":overview[family].state,
   "aria-expanded":selected===family,"aria-controls":controls,disabled,
   onClick:()=>change(family),
  });
  const worms=Object.values(colonies.habitat?.wormLife??{}).flatMap(group=>group?.animals??[]).filter(w=>w.health>0);
  const adults=worms.filter(w=>w.stage==="adult").length, young=worms.length-adults;
  const ages=[adults&&adults+" adulte"+(adults===1?"":"s"),young&&young+" jeune"+(young===1?"":"s")].filter(Boolean).join(" et ");
  const position=worms.every(w=>w.layer===worms[0].layer)
    ?["En surface","Au milieu","Au fond"][worms[0]?.layer]:"Plusieurs couches";
  const tracked=worms.length>0&&overview.worms.state==="tracked";
  const absent=(family:KqFaunaFamily)=>overview[family].state==="absent";
  return <section className={menu.overview} aria-label="Les habitants du bac" data-fauna-overview data-expanded={selected||undefined}>
   <div className={menu.headline}><h3>Faune du sol</h3><span>Bac de {bed.area.toLocaleString("fr-FR")} m²</span></div>
   <button type="button" className={menu.worms} {...props("worms")}>
    <i className={menu.sprite} data-art="worms" aria-hidden="true"/>
    <span><b>{tracked?worms.length+" ver"+(worms.length>1?"s":"")+" de terre":"Vers de terre"}</b>
     <small>{tracked?ages:overview.worms.info}</small>
     {tracked&&<em>{position}</em>}
    </span>
    <ChevronRight size={18} aria-hidden="true"/>
   </button>
   {onObserve&&tracked&&<button type="button" className={menu.observe} data-life-observe disabled={disabled} onClick={onObserve}>
     <Search size={18} aria-hidden="true"/>Observer {worms.length===1?"le ver":"les vers"}
   </button>}
   <div className={menu.rule}>{absent("springtails")&&absent("woodlice")&&absent("fungi")?"À introduire":"Autres habitants"}</div>
   {(["springtails","woodlice","fungi"] as const).map(family=>{
    const row=overview[family];
    const available=!bed.careDue&&row.state==="absent";
    const hint=family==="springtails"?"Recyclent les débris":family==="woodlice"?"Broient les feuilles":"Décompose la litière";
    const value=family==="springtails"&&available&&bed.covered&&springtailPrice!=null?formatKqCash(springtailPrice):
     family==="woodlice"&&available&&colonies.decomposers?.canIntroduce?"30 min":row.info;
    const alive=family!=="fungi"&&row.state==="tracked"
     ?colonies.habitat?.arthropodLife?.[family]?.animals.filter(a=>a.health>0).length:undefined;
    return <button type="button" key={family} className={menu.row} {...props(family)}>
      <i className={menu.sprite} data-art={family} aria-hidden="true"/>
      <span><b>{families[family]}</b><small>{alive!==undefined?`${alive}/m² · ≈ ${alive*bed.area} dans le bac`:hint}</small></span>
      <strong>{value}</strong><ChevronRight size={18} aria-hidden="true"/>
    </button>;
   })}
  </section>;
 }
 return <ul className={css.overview} aria-label="Les habitants du bac" data-fauna-overview>
  {(Object.keys(families) as KqFaunaFamily[]).map(family=>{
   const row=overview[family],index="index" in row?row.index:null;
   const guilds=family==="worms"?overview.worms.marks:null;
   const fungi=family==="fungi"?overview.fungi.layers:null;
   return <li key={family}>
    <button type="button" className={css.family} data-fauna-family={family} data-fauna-state={row.state}
      aria-label={[families[family],row.info,index?`Indice ${index.value} sur ${index.max}`:null,guilds?.map(m=>m.name+" : "+m.label).join(", ")].filter(Boolean).join(" · ")}
      aria-expanded={selected===family} aria-controls={controls} disabled={disabled}
      onClick={()=>change(family)}>
     <span className={css.specimen} data-art={family} aria-hidden="true">
      {family==="worms"&&<svg viewBox="0 0 56 56" focusable="false">
       <defs><linearGradient id={id} x1="0" x2="0.85" y1="0" y2="1"><stop stopColor="#ffba91"/><stop offset=".52" stopColor="#cf795a"/><stop offset="1" stopColor="#7b392d"/></linearGradient></defs>
       <path d="M10 40 C4 25 21 9 34 14 C50 20 25 27 27 36 C29 45 45 42 48 32" fill="none" stroke="#432a22" strokeWidth="9" strokeLinecap="round"/>
       <path d="M10 40 C4 25 21 9 34 14 C50 20 25 27 27 36 C29 45 45 42 48 32" fill="none" stroke={`url(#${id})`} strokeWidth="7" strokeLinecap="round"/>
       <path d="M11 36l-3 1m5-7-4-1m7-5-3-2m9-1-2-4m8 2-1-5m8 7 3-4m-5 10 4 2m-10 2 4 3m0 7 3-3m5 5-1-4m8 0-3-3" stroke="#69372a" strokeOpacity=".75" strokeWidth="1.25" fill="none"/>
      </svg>}
     </span>
     <span className={css.copy}><strong>{families[family]}</strong>
      <span className={css.state}><i aria-hidden="true">{signs[row.state]}</i>{row.info}</span>
      {guilds&&<span className={css.guilds}>{guilds.map(m=><span key={m.name} data-mark={m.state} aria-label={m.name+" : "+m.label} title={m.name+" : "+m.label}>{signs[m.state]}</span>)}</span>}
      {index&&<><span className={css.indexLabel}>{index.value}/{index.max} indice</span><meter aria-label="Indice de jeu" min={0} max={index.max} value={Math.min(index.value,index.max)}/></>}
      {fungi&&<span className={css.fungi} aria-label="Mycélium par couche">{fungi.map((n,i)=><meter key={i} min={0} max={24} value={n} aria-label={["Surface","Milieu","Fond"][i]}/>)}</span>}
     </span>
    </button>
   </li>;
  })}
 </ul>;
}
