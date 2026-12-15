import { kqGameDeadlineMs, KQ_LEGACY_GAME_DAY_MS } from "./kanab-quest-game-clock";

type OpenInvoice = { id: string; dueAt: string; remainingCents: number };
type OpenLedger = { outstandingCents: number; invoices: OpenInvoice[] };

/** A read-only view of the existing invoice records, not a payment or revenue forecast. */
export function getKqInvoiceOutlook(now: number, cutover: number | undefined, lab: OpenLedger, suppliers: OpenLedger) {
  const end = kqGameDeadlineMs(now, 7 * KQ_LEGACY_GAME_DAY_MS, cutover);
  const rows = ([["lab", lab], ["supplier", suppliers]] as const).flatMap(([kind, ledger]) =>
    ledger.invoices.flatMap(invoice => {
      const due = Date.parse(invoice.dueAt);
      return Number.isFinite(due) && Number.isSafeInteger(invoice.remainingCents) && invoice.remainingCents > 0
        ? [{ ...invoice, kind, due }] : [];
    })).sort((a, b) => a.due - b.due);
  const total = (list: typeof rows) => list.reduce((sum, row) => sum + row.remainingCents, 0);
  const overdue = rows.filter(row => row.due <= now);
  const next = rows.filter(row => row.due > now && row.due <= end);
  return { overdueCents: total(overdue), nextCents: total(next), next,
    undatedCents: Math.max(0, lab.outstandingCents + suppliers.outstandingCents - total(rows)) };
}
