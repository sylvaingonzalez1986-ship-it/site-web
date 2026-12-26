"use client";
import Image from "next/image";
import { ArrowDownLeft, ArrowUpRight, ChevronDown, ChevronRight, Wallet, ReceiptText, Scale } from "lucide-react";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { getKqTreasuryVisual } from "@/lib/kq-treasury-visual";
import type { KqTreasurySnapshot } from "@/lib/kanab-quest-treasury";
import { KqDeskStamp } from "./KqEstranOfficeArt";
import styles from "./KqTreasuryVisual.module.css";

const money = formatKqCash;
const signed = (cents: number) => `${cents > 0 ? "+" : cents < 0 ? "−" : ""}${money(Math.abs(cents))}`;
const channelArt: Record<string, {label: string; image: string}> = {
  revenue_online: {label:"En ligne",image:"/placard/channel-online-sylvain-v2.webp"},
  revenue_shop: {label:"Boutiques",image:"/placard/channel-cbd-shop-sylvain-v2.webp"},
  revenue_wholesale: {label:"Grossistes",image:"/placard/channel-wholesale-sylvain-v2.webp"},
};
function Rail({ label, cents, scale, tone, sign = false }: { label: string; cents: number; scale: number; tone: "in" | "out" | "blue"; sign?: boolean }) {
  return <div className={styles.rail} data-finance-rail={tone} data-cents={cents}>
    <div><span>{label}</span><strong>{sign ? signed(cents) : money(cents)}</strong></div>
    <div className={styles.track} aria-hidden="true"><i data-tone={tone} data-negative={cents < 0 || undefined} style={{width: `${Math.abs(cents)/scale*100}%`}}/></div>
  </div>;
}
export function KqTreasuryVisual({data,stale,onInvoices,onAccounts,onJournal,onPayroll}: {
  data: KqTreasurySnapshot; stale: boolean; onInvoices:()=>void; onAccounts:()=>void; onJournal:()=>void; onPayroll?:()=>void;
}) {
  const {cash,income,flowsKnown,emptyPeriod,channels,biggestCharge,cashScale,resultScale,channelScale,needsReview,historical} = getKqTreasuryVisual(data);
  const resultLabel = income.resultCents < 0 ? "Perte" : income.resultCents > 0 ? "Bénéfice" : "À l’équilibre";
  return <section className={styles.dashboard} data-treasury-visual data-stale={stale || undefined} data-history={historical || undefined} aria-label="Mes finances en un coup d’œil">
    {needsReview ? <p className={styles.review} role="status">Comptes à vérifier · certains montants peuvent être incomplets.</p> : null}
    <section className={styles.cashHero} aria-label="Trésorerie disponible">
      <div className={styles.cashArt}><Image src="/placard/bureau-accounting-sylvain-v2.webp" alt="" width={100} height={90} sizes="100px"/></div>
      <div className={styles.cashValue}><span><Wallet size={19} aria-hidden="true"/> Trésorerie disponible{historical || stale ? " à cette date" : ""}</span><strong data-finance-cash={cash.availableCents}>{money(cash.availableCents)}</strong>
      <small data-negative={cash.changeCents < 0 || undefined}>{signed(cash.changeCents)} sur la période</small></div>
    </section>
    <div className={styles.quickResult} aria-label="Résumé du résultat"><span>Ventes HT<strong>{money(income.salesHtCents)}</strong></span><span data-negative={income.resultCents < 0 || undefined}>{income.resultCents < 0 ? "Perte" : income.resultCents > 0 ? "Bénéfice" : "Résultat"}<strong>{signed(income.resultCents)}</strong></span></div>
    <section className={styles.commitments} aria-label="Factures et paies à payer">
      <div className={styles.bill}><KqDeskStamp kind="payroll" size={40}/><span>Factures et paies à payer<strong data-finance-unpaid={cash.unpaidCents}>{money(cash.unpaidCents)}</strong><small>Factures {money(cash.invoiceDebtCents)} · Paies {money(cash.payrollDebtCents)}</small></span></div>
      <div className={styles.remaining} data-negative={cash.afterDebtCents < 0 || undefined}><span>Reste après factures et paies</span><strong data-finance-after={cash.afterDebtCents}>{money(cash.afterDebtCents)}</strong><small>Hors emprunts, TVA et futurs frais.</small></div>
      <div className={styles.actions}><button type="button" onClick={onInvoices}><ReceiptText size={19} aria-hidden="true"/>Voir les factures <ChevronRight size={17} aria-hidden="true"/></button>{onPayroll && !historical ? <button type="button" onClick={onPayroll}><KqDeskStamp kind="team"/>Voir les paies<ChevronRight size={17} aria-hidden="true"/></button>:null}</div>
    </section>
    <div className={styles.columns}>
      <section className={styles.panel} aria-label="Flux de trésorerie">
        <h2><ArrowDownLeft size={24} aria-hidden="true"/>Argent entré / sorti</h2>
        {flowsKnown ? <><div className={styles.balanceStrip}><span>Départ</span><strong>{money(cash.openingCents)}</strong></div>
          <Rail label="Entrées de trésorerie" cents={cash.inflowsCents} scale={cashScale} tone="in"/>
          <Rail label="Sorties de trésorerie" cents={cash.outflowsCents} scale={cashScale} tone="out"/>
          <div className={styles.balanceStrip}><span>{emptyPeriod ? "Situation d’ouverture" : "Variation du solde"}</span><strong data-finance-flow={cash.changeCents} data-negative={cash.changeCents < 0 || undefined}>{signed(cash.changeCents)}</strong></div>
        </> : <p className={styles.review} data-finance-flow-unknown>Flux indisponibles ou incohérents pour cette période. Actualise les comptes.</p>}
        <button type="button" className={styles.secondary} onClick={onJournal}><ArrowUpRight size={18} aria-hidden="true"/>Journal des opérations <ChevronRight size={16} aria-hidden="true"/></button>
      </section>
      <section className={styles.panel} aria-label="Résultat de la période">
        <h2><Scale size={23} aria-hidden="true"/>Mon activité</h2>
        <div className={styles.salesHeadline}><span>Ventes hors TVA</span><strong data-finance-sales={income.salesHtCents}>{money(income.salesHtCents)}</strong></div>
        <Rail label="Produits comptabilisés" cents={income.revenueCents} scale={resultScale} tone="in" sign={income.revenueCents < 0}/>
        <Rail label="Charges comptabilisées" cents={income.expenseCents} scale={resultScale} tone="out" sign={income.expenseCents < 0}/>
        <div className={styles.result} data-result={income.resultCents < 0 ? "loss" : income.resultCents > 0 ? "profit" : "neutral"}><span>{resultLabel} de la période</span><strong data-finance-result={income.resultCents}>{signed(income.resultCents)}</strong></div>
        {biggestCharge ? <small className={styles.cost}>Premier poste de charges : <b>{biggestCharge.label} · {money(biggestCharge.cents)}</b></small> : null}
        <button type="button" className={styles.secondary} onClick={onAccounts}><KqDeskStamp kind="overview"/>Bilan et résultat <ChevronRight size={16} aria-hidden="true"/></button>
      </section>
    </div>
    <details className={styles.channels}><summary>Mes ventes par circuit <ChevronDown size={20} aria-hidden="true"/></summary><div>{channels.map(line=><div className={styles.channel} key={line.account}><Image src={channelArt[line.account].image} alt="" width={48} height={48} sizes="48px"/><Rail label={channelArt[line.account].label} cents={line.cents} scale={channelScale} tone="blue" sign={line.cents < 0}/></div>)}</div></details>
    <details className={styles.channels}><summary>Pourquoi le résultat diffère du solde ? <ChevronDown size={20} aria-hidden="true"/></summary><p>Le résultat inclut les charges même non payées, les amortissements et la variation des stocks. Rembourser un emprunt ou acheter du matériel change la trésorerie sans constituer forcément une charge immédiate. La TVA réservée est séparée.</p></details>
  </section>;
}
