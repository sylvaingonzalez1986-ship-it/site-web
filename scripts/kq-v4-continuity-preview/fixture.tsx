import {useState,useEffect} from "react";
import {createRoot} from "react-dom/client";
import {KqBedCycleMemory} from "@/components/placard/KqBedCycleMemory";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import {formatKqMulchTime} from "@/lib/kq-bed-mulch";
import {kqBedDate} from "@/lib/kq-bed-timeline-reading";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import type {KqBedResources} from "@/lib/kq-bed-resources";
import board from "@/components/placard/KqWarehousePilotage.module.css";
import raw from "./evidence.json";
import "./fixture.css";

type Marker=NonNullable<KqLivingBed["cycleMemory"]>[number];
type Lot={flower_id:string;original_units:number;receipt:{units:number;transferredAt:string}};
type Reading={label:string;at:string;cashCents:number;workMinutes:number|null;reserve:number;revision:number;cycles:number;activeRun:string|null;careDue:boolean;resources?:KqBedResources;markers:Marker[];lots:Lot[]};
type Chapter={cycle:number;run:string;before:Reading;sow:Reading;picked:Reading;complete:Reading;stored:Reading;ready:Reading;receipt:{units:number;replayed:boolean};tidyReceipts:number};
type Report={scope:string;clock:string;snapshots:Chapter[];final:Reading;missing:string[];provenance:"rpc-verified"|"ui-only"};
const report=raw as unknown as Report;
const phases=[{id:"sow",title:"Départ"},{id:"picked",title:"Fin du cycle"},{id:"stored",title:"Stockage"},{id:"ready",title:"Remise en état"}] as const;
const grams=(units:number)=>(units/10).toLocaleString("fr-FR",{maximumFractionDigits:1})+" g";
function Fixture(){
 const [wanted,setWanted]=useState(()=>{
  const n=Number(new URLSearchParams(location.search).get("cycle"));return Number.isSafeInteger(n)&&n>=1&&n<=report.snapshots.length?n-1:0;
 }),[phase,setPhase]=useState<typeof phases[number]["id"]>(()=>{
  const p=new URLSearchParams(location.search).get("phase");return phases.find(x=>x.id===p)?.id??"ready";
 });
 useEffect(()=>{const u=new URL(location.href);u.searchParams.set("cycle",String(wanted+1));u.searchParams.set("phase",phase);history.replaceState(null,"",u.href);},[wanted,phase]);
 const index=Math.min(wanted,report.snapshots.length-1),chapter=report.snapshots[index],reading=chapter[phase];
 const total=reading.lots.reduce((sum,l)=>sum+l.original_units,0);
 const known=reading.resources?.available;
 return <main className={board.board}><header><a className="back" href={new URL("/",location.href).href}>Tous les essais</a>
 <h1>Un bac, plusieurs cycles</h1><p>{report.provenance==="rpc-verified"?"Parcours enregistré par la recette locale du jeu.":"Témoin synthétique de contrôle graphique, sans preuve de simulation."} Tes choix laissent une trace d’un cycle à l’autre.</p></header>
 <section className="hero"><span className="eyebrow">MÉMOIRE DE L’EXPLOITATION</span><strong>{report.snapshots.length} cycles · même bac</strong>
 <p>Les résultats sont des valeurs du jeu, sur une partie fictive. Aucune vente, aucun compte ni sauvegarde réelle.</p></section>
 <section className="reserve-trajectory" aria-label="Réserve après remise en état"><h2>Réserve du bac après chaque cycle</h2><div className="trajectory">
  {report.snapshots.map(c=><div key={c.cycle} data-reserve-cycle={c.cycle}><small>Cycle {c.cycle}</small><strong>{c.ready.reserve}/4</strong><span aria-hidden="true"><i style={{width:Math.max(0,Math.min(4,c.ready.reserve))/4*100+"%"}}/></span></div>)}
 </div><small>Relevés du scénario, pas une prédiction ni une mesure physique. Les pilotes de recyclage ne sont pas activés ici.</small></section>
 <nav className="cycle-nav" aria-label="Cycles enregistrés">
  {report.snapshots.map((c,i)=><button key={c.cycle} type="button" className={board.control} aria-pressed={i===index} data-continuity-cycle={c.cycle} onClick={()=>setWanted(i)}>Cycle {c.cycle}</button>)}
 </nav>
 <section className="reading"><header><h2>Cycle {chapter.cycle}</h2><span data-continuity-date>{kqBedDate(reading.at)}</span></header>
 <nav className="phases" aria-label="Moment du cycle">{phases.map(p=><button className={board.control} type="button" key={p.id} data-continuity-phase={p.id} aria-pressed={phase===p.id} onClick={()=>setPhase(p.id)}>{p.title}</button>)}</nav>
 <p className="state" data-continuity-state>{reading.activeRun?"Cycle en cours":reading.careDue?"Bac à remettre en état":"Bac disponible"} · {reading.cycles} clôture{reading.cycles===1?"":"s"} enregistrée{reading.cycles===1?"":"s"}</p>
 <div className="metrics"><div><small>Trésorerie de jeu</small><strong data-continuity-cash>{formatKqCash(reading.cashCents)}</strong></div>
 <div><small>Réserve du bac</small><strong data-continuity-reserve>{reading.reserve}/4</strong></div>
 <div><small>Lots au stockage</small><strong data-continuity-lots>{reading.lots.length}</strong></div>
 <div><small>Total déjà transféré</small><strong data-continuity-total>{grams(total)}</strong></div>
 <div><small>Travail restant</small><strong>{reading.workMinutes===null?"Non relevé":formatKqMulchTime(reading.workMinutes)}</strong></div></div>
 {(phase==="stored"||phase==="ready")&&chapter.receipt&&<div className="receipt" data-continuity-receipt><b>Transfert confirmé</b><strong>{grams(chapter.receipt.units)}</strong><small>Reçu du lot de ce cycle. Rejoué sans nouveau transfert.</small></div>}
 <small>Le total transféré correspond aux poids d’origine des reçus, pas à une estimation de stock vendable.</small>
 {known&&<details className="detail"><summary>Réserve relevée (points du jeu)</summary><div className="mineral">{(["n","p","k","mg"] as const).map(k=><div key={k}><b>{k.toUpperCase()}</b><strong>{known[k]}</strong></div>)}</div><small>Solde du jeu, pas une mesure physique. Le solde est celui du relevé sélectionné.</small></details>}
 </section>
 <KqBedCycleMemory bed={{cycles:reading.cycles,cycleMemory:reading.markers,timeline:{events:[]}}}/>
 <section className="limits"><details><summary>Ce que cet essai ne vérifie pas</summary><ul>{report.missing.map(t=><li key={t}>{t}</li>)}</ul></details></section>
 </main>
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
