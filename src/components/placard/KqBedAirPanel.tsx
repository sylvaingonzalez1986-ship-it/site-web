"use client";

import {useEffect, useRef, useState} from "react";
import {ChevronRight, Sprout} from "lucide-react";
import {getKqBedAirPanel} from "@/lib/kq-bed-air-panel";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import {KqBedHabitatPanel} from "./KqBedHabitatPanel";
import css from "./KqBedAirPanel.module.css";

const sections = {summary:"Bilan", galleries:"Galeries", mix:"Mélange"};
type Page = keyof typeof sections | "water";
const depthNames = ["Surface","Milieu","Fond"];
const colors = {base:"#905530",structure:"#ce8727",compost:"#195c50",verm:"#548bad",biochar:"#273736"};
const fmt = new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
const points = (n:number|null, sign="") => n == null ? "—" : (n ? sign : "")+fmt.format(n)+(n>1?" pts":" pt");

function Dial({score,caption,warning}:{score:number|null;caption:string;warning:boolean}){
 const tone = score==null ? "#827c69" : warning ? "#b64521" : score<50 ? "#bc7616" : "#287742";
 return <div className={css.reading}>
  <span className={css.dial} style={{background:"conic-gradient("+tone+" "+(score??0)+"%, #e8dbb8 0)"}}>
   <b data-air-score>{score??"—"}<small>sur 100</small></b>
  </span>
  <div><h3>Air aux racines</h3><span data-warning={warning||undefined}>{caption}</span></div>
 </div>;
}

type Props = {
 bed:KqLivingBed;
 notice?:string;
 onBack:()=>void;
 onMix:()=>void;
 onWorms?:()=>void;
};
export function KqBedAirPanel({bed,notice,onBack,onMix,onWorms}:Props){
 const [page,setPage] = useState<Page>("summary");
 const [moisture,setMoisture] = useState(89);
 const body = useRef<HTMLDivElement>(null);
 const selectedTab = useRef<HTMLButtonElement>(null);
 const active = page==="water" ? "summary" : page;
 const h = bed.colonies?.habitat;
 const {score,base,water,loss,bonus,galleries,ingredients,scenarios} = getKqBedAirPanel(bed);
 const preview = scenarios.find(s=>s.water===moisture);
 const low = h?.airNow===true || (score!=null && score<30);
 const past = !!h && !h.active && h.restSamples==null;
 const status = score==null ? "Relevé indisponible" : past ? "Dernier relevé" : low ? "Manque d’air" :
  h?.pressure==="air" ? "En rétablissement" : loss ? "Aération réduite" : "Bonne aération";
 const guidance = score==null ? "Le bac attend un relevé d’aération." : past ? "Dernier bilan avant la prochaine culture." :
  low ? (base!=null && base<30 ? "Vérifie la structure du mélange." : "Laisse le sol sécher avant d’arroser.") :
  h?.dryNow ? "Vérifie l’eau du bac." : h?.pressure==="air" ? "Surveille les prochains relevés." : "Aucune intervention nécessaire";
 useEffect(()=>{
  if(body.current)body.current.scrollTop=0;
  (page==="water" ? body : selectedTab).current?.focus({preventScroll:true});
 },[page]);

 return <section className={css.panel} data-cutaway-action-panel data-cutaway-panel="air" aria-label="Aération">
  <header><h2>Aération</h2><button type="button" onClick={onBack} data-air-back><Sprout size={19} aria-hidden="true"/>Voir le bac</button></header>
  <nav data-kq-palette="choices" aria-label="Aération du bac">
   {(Object.keys(sections) as Array<keyof typeof sections>).map(key=>
    <button type="button" key={key} data-air-tab={key} ref={active===key?selectedTab:undefined}
     aria-current={active===key?"page":undefined} onClick={()=>setPage(key)}>{sections[key]}</button>)}
  </nav>
  <div ref={body} className={css.page} data-air-view={page} tabIndex={0} aria-label={page==="water"?"Effet de l’eau":sections[page]}>
   {notice&&<p role="status">{notice}</p>}
   {page==="summary"&&<>
    <Dial score={score} warning={low} caption={status+" · "+fmt.format(bed.area)+" m²"}/>
    <div className={css.rows}>
     <button type="button" onClick={()=>setPage("mix")} data-air-open="mix">
      <i className={css.soil}/><span>Mélange<small>Structure du sol</small></span><strong>{points(base)}</strong><ChevronRight aria-hidden="true"/>
     </button>
     <button type="button" onClick={()=>setPage("galleries")} data-air-open="galleries">
      <i className={css.worm}/><span>Galeries des vers<small>Passage de l’air</small></span><strong>{points(bonus,"+")}</strong><ChevronRight aria-hidden="true"/>
     </button>
     <button type="button" onClick={()=>setPage("water")} data-air-open="water">
      <i className={css.can}/><span>Eau du bac<small>{water==null?"Sans relevé":fmt.format(water)+" %"+(h?.dryNow?" · Sol sec":loss?" · Air réduit":loss===0?" · Sans excès":"")}</small></span>
      <strong>{points(loss,"−")}</strong><ChevronRight aria-hidden="true"/>
     </button>
    </div>
    <p className={css.hint} data-warning={low||h?.dryNow||undefined}>{guidance}</p>
   </>}
   {page==="galleries"&&<>
    <div className={css.species}><i className={css.worm}/><div><h3>Galeries des vers</h3>
     <strong>{bonus==null?"Bonus non relevé":points(bonus,"+")+" d’air"}</strong></div></div>
    {galleries?<div className={css.depths}>
     <h4>Galeries par profondeur</h4>
     {galleries.map((n,i)=><div key={i}><span>{depthNames[i]}</span><div aria-hidden="true"><i style={{width:n/24*100+"%"}}/></div><b>{n}/24</b></div>)}
    </div>:<p>Le relevé des galeries par profondeur est indisponible.</p>}
    {bonus!=null&&score!=null&&<p>{bonus>0?"Le bonus est déjà inclus dans le bilan.":"Les galeries n’apportent aucun bonus sur ce relevé."}</p>}
    {onWorms&&<button type="button" className={css.primary} onClick={onWorms} data-air-worms>Observer les vers</button>}
    {h&&<details><summary>Relevé complet du bac</summary><KqBedHabitatPanel habitat={h}/></details>}
   </>}
   {page==="mix"&&<>
    <div className={css.line}><h3>Mélange du bac</h3><b>{fmt.format(bed.volumeMl/1000)} L · {fmt.format(bed.area)} m²</b></div>
    {ingredients.length>0?<><div className={css.ribbon} aria-hidden="true">
     {ingredients.filter(p=>p.unit==="L").map(p=><i key={p.key} style={{flex:p.amount,background:colors[p.key]}}/>)}
    </div>
    <div className={css.parts}>{ingredients.map(p=><div key={p.key}>
     <i style={{background:colors[p.key]}}/>{p.label}<b>{fmt.format(p.amount)} {p.unit}</b>
    </div>)}</div></>:<p>La composition de ce mélange est indisponible.</p>}
    <div className={css.line}><strong>Aération de départ</strong><strong>{base==null?"—":base+"/100"}</strong></div>
    <button type="button" onClick={onMix}>Mélange et entretien</button>
   </>}
   {page==="water"&&<>
    <div className={css.line}><h3>Effet de l’eau</h3><b>Simulation</b></div>
    {preview?<><div className={css.levels} aria-label="Niveau d’eau à simuler" role="group">
     {scenarios.map(s=><button type="button" key={s.water} data-air-water={s.water} aria-pressed={s.water===moisture} onClick={()=>setMoisture(s.water)}>{s.water} %</button>)}
    </div>
    <div className={css.preview} aria-live="polite" aria-atomic="true">
     <Dial score={preview.score} warning={preview.score<30} caption={preview.score<30?"Manque d’air":preview.loss?"Aération réduite":"Bonne aération"}/>
     <div className={css.result}><span>Mélange<b>{preview.base}</b></span><span>Galeries<b>+{preview.bonus}</b></span><span>Eau<b>{preview.loss?"−":""}{preview.loss}</b></span></div>
     <p>{preview.water>=90?"À partir de 90 % d’eau, le bonus des galeries disparaît.":preview.score<30?"Sous 30 points, les racines manquent d’air.":preview.loss?"Au-delà de 65 %, l’eau commence à prendre la place de l’air.":"À ce niveau, l’eau ne réduit pas l’aération."}</p>
    </div></>:<p>La simulation nécessite un relevé du mélange et des galeries.</p>}
    <button type="button" onClick={()=>setPage("summary")}>Retour au bilan</button>
   </>}
  </div>
 </section>;
}
