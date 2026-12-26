import { describe, expect, it } from "vitest";
import {getKqTreasuryVisual} from "./kq-treasury-visual";
import type {KqTreasurySnapshot} from "./kanab-quest-treasury";

const from="2026-12-01T00:00:00.000Z",to="2026-12-02T00:00:00.000Z";
const sample=():KqTreasurySnapshot=>({
 version:1,serverNow:to,startedAt:from,businessStartedAt:from,period:{key:"current",from,to},
 openingBalances:{cash:100000,opening_equity:-100000},
 closingBalances:{cash:112000,opening_equity:-100000,revenue_shop:-20000,expense_lab:8000,lab_payable:-8000,equipment:8000},
 series:[{from,to,cashOpeningCents:100000,cashClosingCents:112000,inflowsCents:20000,outflowsCents:8000,revenueCents:20000,expenseCents:8000}],
 journal:{items:[],total:99,offset:50,limit:25},
 checks:{walletCashCents:112000,vatReserveCents:0,savingsCents:0,labDebtCents:8000,energyDebtCents:0,vatDebtCents:0}
});
describe("visual financial statement",()=>{
 it("takes exact account aggregates regardless of journal page",()=>{
  const v=getKqTreasuryVisual(sample());
  expect(v.cash).toMatchObject({availableCents:112000,unpaidCents:8000,afterDebtCents:104000,inflowsCents:20000,outflowsCents:8000});
  expect(v.income).toMatchObject({salesHtCents:20000,revenueCents:20000,expenseCents:8000,resultCents:12000});
  expect(v).toMatchObject({flowsKnown:true,cashScale:20000,resultScale:20000,needsReview:false,channelScale:20000});
  expect(v.biggestCharge?.account).toBe("expense_lab");
 });
 it("does not mistake loans for sales or equipment investments for expenses",()=>{
  const d=sample(); d.closingBalances.cash=162000;d.closingBalances.loan_payable=-50000; d.checks.loanDebtCents=50000;d.checks.walletCashCents=162000;d.series[0].inflowsCents=70000;d.series[0].cashClosingCents=162000;
  const v=getKqTreasuryVisual(d);expect(v.income.salesHtCents).toBe(20000);expect(v.income.resultCents).toBe(12000);expect(v.cash.inflowsCents).toBe(70000);expect(v.flowsKnown).toBe(true);
 });
 it("does not invent zero flows for missing buckets",()=>{const d=sample();d.series=[];expect(getKqTreasuryVisual(d).flowsKnown).toBe(false)});
 it("rejects mismatched flow totals",()=>{const d=sample();d.series[0].outflowsCents=7999;expect(getKqTreasuryVisual(d).flowsKnown).toBe(false)});
 it("rejects gaps",()=>{const d=sample();d.series[0].from="2026-12-01T01:00:00.000Z";expect(getKqTreasuryVisual(d).flowsKnown).toBe(false)});
 it("handles opening-only historical view",()=>{const d=sample();d.period={key:"previous",from,to:from};d.closingBalances=d.openingBalances;d.series=[];const v=getKqTreasuryVisual(d);expect(v).toMatchObject({flowsKnown:true,emptyPeriod:true,historical:true});expect(v.income.resultCents).toBe(0)});
 it("signals discrepancies and unresolved movements even if net zero",()=>{const d=sample();d.unclassified={transactions:2,netCents:0,absoluteCents:1000};expect(getKqTreasuryVisual(d).needsReview).toBe(true);delete d.unclassified;d.checks.walletCashCents++;expect(getKqTreasuryVisual(d).needsReview).toBe(true)});
 it("preserves negative net charges and loss, without falsifying bar magnitude",()=>{const d=sample();d.closingBalances={...d.closingBalances,revenue_shop:10000,expense_lab:20000,stock_variation:-5000};const v=getKqTreasuryVisual(d);expect(v.income.resultCents).toBe(-25000);expect(v.resultScale).toBe(15000);expect(v.channels[1].cents).toBe(-10000)});
 it("keeps charges reducing result distinct from outflows when stock is credited",()=>{const d=sample();d.closingBalances.stock_variation=-12000;const v=getKqTreasuryVisual(d);expect(v.income.expenseCents).toBe(-4000);expect(v.income.resultCents).toBe(24000);expect(v.cash.outflowsCents).toBe(8000)});
});
