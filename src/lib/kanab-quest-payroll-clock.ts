import { KQ_GAME_MONTH_MS } from "./kanab-quest-business";
import { kqGameDeadlineMs, kqGameElapsedMs } from "./kanab-quest-game-clock";

/** Pure calendar for reconciliation, without changing personnel or treasury.
 * Pass the original unpaid deadline until the one-time employee rebase; then
 * pass the actual date with alreadyRebased=true. */
export function getKqPayrollClock(firstUnpostedAt: number, asOf: number, cutover: number | undefined, alreadyRebased: boolean) {
  if (![firstUnpostedAt, asOf].every(Number.isSafeInteger) || cutover !== undefined && !Number.isSafeInteger(cutover)) throw new Error("Échéance de paie invalide.");
  const firstAt = cutover === undefined || alreadyRebased || firstUnpostedAt <= cutover
    ? firstUnpostedAt : kqGameDeadlineMs(cutover,firstUnpostedAt-cutover,cutover);
  const months = asOf < firstAt ? 0 : 1 + Math.floor(kqGameElapsedMs(firstAt,asOf,cutover)/KQ_GAME_MONTH_MS);
  const deadlineAt = (number: number) => {
    if (!Number.isSafeInteger(number) || number<0) throw new Error("Numéro de paie invalide.");
    return kqGameDeadlineMs(firstAt,number*KQ_GAME_MONTH_MS,cutover);
  };
  return { months, firstAt, nextPayrollAt:deadlineAt(months), deadlineAt };
}

export function getKqPayrollPeriodFraction(paidThrough: number,endAt: number,cutover?:number) {
  return kqGameElapsedMs(paidThrough,endAt,cutover)/KQ_GAME_MONTH_MS;
}
