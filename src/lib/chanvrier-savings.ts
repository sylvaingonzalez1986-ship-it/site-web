export type ChanvrierSavings = {
  cashCents: number; balanceCents: number; interestCreditedCents: number;
  nextInterestAt: string | null; ratePercent: number; periodHours: number; maxBalanceCents: number; replayed: boolean;
};
export type ChanvrierSavingsCommand = { action: "deposit" | "withdraw"; amountCents: number; requestKey: string };
export function parseSavingsCommand(value: unknown): ChanvrierSavingsCommand | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if ((row.action !== "deposit" && row.action !== "withdraw") || typeof row.amountCents !== "number"
    || !Number.isSafeInteger(row.amountCents) || row.amountCents <= 0 || row.amountCents > 2_000_000_000
    || typeof row.requestKey !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(row.requestKey)) return null;
  return { action: row.action, amountCents: row.amountCents, requestKey: row.requestKey };
}
export function parseSavingsAmount(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  return cents > 0 && cents <= 2_000_000_000 ? cents : null;
}

/** Seven complete days for the new deposit only. Older deposits have their own
 * clocks and may use up the shared ceiling first. This never updates a balance. */
export function previewSavingsDeposit(data: ChanvrierSavings, cents: number | null) {
  if (!cents || ![cents, data.cashCents, data.balanceCents, data.maxBalanceCents, data.ratePercent]
    .every(value => Number.isSafeInteger(value) && value >= 0)
    || data.periodHours !== 24 || data.ratePercent > 100 || data.maxBalanceCents > 2_000_000_000
    || cents > data.cashCents || cents + data.balanceCents > data.maxBalanceCents) return null;
  let amount = cents;
  const capacity = data.maxBalanceCents - data.balanceCents;
  for (let day = 0; day < 7; day++) {
    amount = Math.min(capacity, amount + Math.floor(amount * data.ratePercent / 100));
  }
  return {
    cashAfter: data.cashCents - cents,
    balanceAfter: data.balanceCents + cents,
    interestWeek: amount - cents,
    otherDeposits: data.balanceCents > 0,
  };
}
