import { getKqTreasuryReport, type KqTreasurySnapshot } from "./kanab-quest-treasury";

/** Display-only projection. Nothing here issues entries or changes the ledger. */
export function getKqTreasuryVisual(data: KqTreasurySnapshot) {
  const report = getKqTreasuryReport(data);
  const { cash, income } = report;
  const emptyPeriod = data.period.from === data.period.to && data.series.length === 0;
  let previous = cash.openingCents;
  let lastTime = Date.parse(data.period.from);
  const validBuckets = data.series.every(point => {
    const start = Date.parse(point.from), end = Date.parse(point.to);
    const valid = start === lastTime && end >= start && point.cashOpeningCents === previous
      && point.cashOpeningCents + point.inflowsCents - point.outflowsCents === point.cashClosingCents;
    previous = point.cashClosingCents; lastTime = end;
    return valid;
  });
  const flowsKnown = (data.series.length > 0 || emptyPeriod) && validBuckets
    && previous === cash.availableCents && lastTime === Date.parse(data.period.to)
    && cash.inflowsCents - cash.outflowsCents === cash.changeCents;
  const scale = (values: number[]) => Math.max(1, ...values.map(Math.abs));
  const channels = income.revenues.filter(line => ["revenue_online", "revenue_shop", "revenue_wholesale"].includes(line.account));
  const biggestCharge = income.expenses.filter(line => line.cents > 0).sort((a,b) => b.cents-a.cents)[0] ?? null;
  return {
    cash, income, flowsKnown, emptyPeriod, channels, biggestCharge,
    cashScale: scale([cash.inflowsCents, cash.outflowsCents]),
    resultScale: scale([income.revenueCents, income.expenseCents]),
    channelScale: scale(channels.map(line=>line.cents)),
    needsReview: report.reconciled === false || report.balanceSheet.differenceCents !== 0
      || report.suspenseCents !== 0 || (data.unclassified?.transactions ?? 0) > 0,
    historical: data.period.key === "previous",
  };
}
