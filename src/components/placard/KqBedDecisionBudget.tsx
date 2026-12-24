import {Clock3,Wallet} from "lucide-react";
import {getKqDecisionBalance} from "@/lib/kq-bed-decision-budget";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import {formatKqMulchTime} from "@/lib/kq-bed-mulch";
import css from "./KqBedDecisionBudget.module.css";

export function KqBedDecisionBudget({cash,work,cents,minutes}:{cash:number|undefined;work:number|undefined;cents:number;minutes:number}){
 const money=getKqDecisionBalance(cash,cents),time=getKqDecisionBalance(work,minutes);
 if(!money&&!time)return null;
 return <section className={css.balance} aria-label="Après validation du devis" data-bed-decision-budget>
  <h4>Après validation <small> · estimé sur le relevé</small></h4>
  <div className={css.rows}>
   {money&&<div data-decision-cash><Wallet aria-hidden="true" size={18}/><span>Trésorerie de jeu</span>
    <strong>{money.insufficient?"Budget insuffisant":formatKqCash(money.after!)}</strong><small>−{formatKqCash(money.used)} sur {formatKqCash(money.before)}</small></div>}
   {time&&<div data-decision-work><Clock3 aria-hidden="true" size={18}/><span>Travail restant</span>
    <strong>{time.insufficient?"Temps insuffisant":formatKqMulchTime(time.after!)}</strong><small>−{formatKqMulchTime(time.used)} sur {formatKqMulchTime(time.before)}</small></div>}
  </div>
 </section>;
}
