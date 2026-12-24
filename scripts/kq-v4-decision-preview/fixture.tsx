/** Isolated game exercise for resource allocation. No warehouse API or account. */
import {useState,useEffect,useRef} from "react";
import {createRoot} from "react-dom/client";
import {KqBedMulchPanel} from "@/components/placard/KqBedMulchPanel";
import {KqBedDecisionBudget} from "@/components/placard/KqBedDecisionBudget";
import board from "@/components/placard/KqWarehousePilotage.module.css";
import {getKqMulchQuote,getKqMulchMixQuote,formatKqMulchTime,type KqMulchOption,type KqMulchCode} from "@/lib/kq-bed-mulch";
import {getKqDecisionBalance,getKqDecisionStockAfter} from "@/lib/kq-bed-decision-budget";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import type {KqLivingBed,KqMediumSnapshot,KqMediumCommand} from "@/lib/kq-medium-recipes";
import "./fixture.css";

type Stock=Partial<Record<KqMulchCode,number>>;
const rule={days:10,slow:12,matter:2,food:2,nutrients:{n:6,p:3,k:4}};
const options={leaves:{...rule,priceCents:500,collectMinutes:105},straw:{...rule,priceCents:450,collectMinutes:90},chips:{...rule,priceCents:650,collectMinutes:150}} as Record<KqMulchCode,KqMulchOption>;
const cases={
 balanced:{title:"Équilibré",cash:1000,work:180,stock:{leaves:1,straw:.25,chips:0}},
 cash:{title:"Trésorerie serrée",cash:450,work:360,stock:{leaves:1,straw:0,chips:0}},
 time:{title:"Journée chargée",cash:1500,work:60,stock:{leaves:1,straw:.5,chips:0}},
 stock:{title:"Réserve vide",cash:1000,work:150,stock:{leaves:0,straw:0,chips:0}},
};
type Case=keyof typeof cases;
type Pending={cmd:KqMediumCommand,label:string,result:string};
type Receipt={zone:number,cents:number,minutes:number,result:string};
type State={kind:Case,cash:number,work:number,stock:Stock,completed:number,revision:number,pending:Pending|null,receipts:Receipt[],error:string};
const initial=(kind:Case):State=>({...cases[kind],stock:{...cases[kind].stock},kind,completed:0,revision:1,pending:null,receipts:[],error:""});
function apply(state:State):State{
 const p=state.pending;if(!p)return state;
 const cmd=p.cmd;
 if(state.completed>=2||!("expectedRevision" in cmd)||cmd.expectedRevision!==state.revision||cmd.zoneId!=="bac-"+(state.completed+1))return {...state,error:"Le relevé a changé. Reprends le choix."};
 let quote:{cents:number;minutes:number}|null=null, store=false;const nextStock={...state.stock};
 if(cmd.action==="bed-mulch"||cmd.action==="bed-mulch-store"){
  store=cmd.action==="bed-mulch-store";const rule=options[cmd.material];if(!rule)return {...state,error:"Article non disponible."};
  quote=getKqMulchQuote(rule,1,cmd.origin,store);
  const next=getKqDecisionStockAfter(nextStock[cmd.material]??0,cmd.origin==="stock"?1:0,store?1:0);
  if(next===null)return {...state,error:"Réserve insuffisante."};nextStock[cmd.material]=next;
 }else if(cmd.action==="bed-mulch-mix"){
  const mix=getKqMulchMixQuote(options,1,cmd.parts);quote=mix;
  if(mix)for(const part of cmd.parts){
   const next=getKqDecisionStockAfter(nextStock[part.material]??0,mix.stockNeeded[part.material]??0,mix.spare[part.material]??0);
   if(next===null)return {...state,error:"Réserve insuffisante."};nextStock[part.material]=next;
  }
 }else return {...state,error:"Cette action n'est pas incluse dans l'exercice."};
 if(!quote||quote.cents!==cmd.expectedCents||quote.minutes!==cmd.expectedMinutes)return {...state,error:"Le devis a changé."};
 const money=getKqDecisionBalance(state.cash,quote.cents),time=getKqDecisionBalance(state.work,quote.minutes);
 if(money?.after==null||time?.after==null)return {...state,error:"Moyens insuffisants. Aucun débit."};
 return {...state,cash:money.after,work:time.after,stock:nextStock,completed:state.completed+Number(!store),revision:state.revision+1,
  pending:null,error:"",receipts:[...state.receipts,{zone:state.completed+1,cents:quote.cents,minutes:quote.minutes,result:p.result}]};
}
function Fixture(){
 const [s,set]=useState<State>(()=>initial("balanced"));
 const confirmation=useRef<HTMLElement>(null);
 useEffect(()=>{if(s.pending){confirmation.current?.scrollIntoView({block:"start"});confirmation.current?.focus({preventScroll:true});}},[s.pending]);
 const id="bac-"+(s.completed+1),bed:KqLivingBed={area:1,volumeMl:250000,revision:s.revision,cycles:0,covered:false,springtails:false,careDue:false,feedReadyAt:null,reserve:2};
 const living:NonNullable<KqMediumSnapshot["livingSoil"]>={mlPerM2:250000,springtailPriceCents:450,compostFree:0,beds:{[id]:bed},mulchMixAvailable:true,mulchWorkMinutes:s.work,mulchStock:s.stock,mulchOptions:options};
 const change=(k:Case)=>set(initial(k));
 const choose=(cmd:KqMediumCommand,label:string,result:string)=>set(prev=>prev.pending?prev:{...prev,pending:{cmd,label,result},error:""});
 const quote=s.pending&&"expectedCents" in s.pending.cmd&&"expectedMinutes" in s.pending.cmd?{cents:s.pending.cmd.expectedCents,minutes:s.pending.cmd.expectedMinutes}:null;
 return <main className={board.board}><header><a className="back" href={new URL("/",window.location.href).href}>Tous les essais</a><h1>Deux décisions, une réserve</h1><p>Prépare deux zones fictives avec les mêmes moyens de jeu. Essaie plusieurs contraintes : le temps, l’argent et le stock ne sont pas interchangeables.</p></header>
  <nav aria-label="Contraintes du témoin">{(Object.keys(cases) as Case[]).map(k=><button type="button" className={board.control} aria-pressed={s.kind===k} key={k} data-decision-case={k} onClick={()=>change(k)}>{cases[k].title}</button>)}</nav>
  <section className="resource-grid" aria-label="Moyens de jeu restants"><div><small>Trésorerie</small><strong data-exercise-cash>{formatKqCash(s.cash)}</strong></div><div><small>Travail restant</small><strong data-exercise-work>{formatKqMulchTime(s.work)}</strong></div><div><small>Zones terminées</small><strong data-exercise-completed>{s.completed} / 2</strong></div></section>
  <p className="stock" data-exercise-stock>Réserve : Feuilles {s.stock.leaves??0} · Paille {s.stock.straw??0} · Broyat {s.stock.chips??0} (m² de couverture fictive)</p>
  {!s.pending&&(s.completed<2?<><h2>Zone {s.completed+1} / 2</h2><KqBedMulchPanel key={s.revision} embedded bed={bed} living={living} zoneId={id} running={false} cash={s.cash} busy={!!s.pending} choose={choose} refresh={()=>{}}/></>:<section className="receipt"><h2>Les deux zones sont prêtes</h2><p>Compare les moyens restants avec un autre scénario.</p></section>)}
  {s.pending&&<section ref={confirmation} tabIndex={-1} className="receipt" data-exercise-confirm><h2>Confirmer le choix</h2><p>{s.pending.label}</p>{quote&&<KqBedDecisionBudget cash={s.cash} work={s.work} {...quote}/>}
   {s.error&&<p role="alert">{s.error}</p>}<button type="button" className={board.control} data-primary data-exercise-apply onClick={()=>set(apply)}>Confirmer</button><button type="button" className={board.control} data-exercise-cancel onClick={()=>set(prev=>({...prev,pending:null,error:""}))}>Annuler</button></section>}
  {s.receipts.length>0&&<section className="receipt" aria-live="polite"><h2>Décisions enregistrées</h2>{s.receipts.map((r,i)=><p key={i} data-exercise-receipt><b>Zone {r.zone} · {formatKqCash(r.cents)} · {formatKqMulchTime(r.minutes)}</b><br/>{r.result}</p>)}</section>}
  <button type="button" className={board.control} data-exercise-reset onClick={()=>change(s.kind)}>Rejouer ce témoin</button>
  <small className="private-note">Les devis proviennent du code de jeu. Les débits et confirmations sont des témoins locaux ; aucun serveur, aucune sauvegarde, aucune consigne de culture réelle.</small>
 </main>;
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
