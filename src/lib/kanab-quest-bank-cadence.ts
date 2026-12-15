import { KQ_BANK_INSTALLMENT_COUNT, KQ_BANK_INSTALLMENT_MS, KQ_BANK_TERM_DAYS, type KqBankSnapshot } from "./kanab-quest-bank";
import { kqGameDeadlineMs } from "./kanab-quest-game-clock";

function duration(ms: number) {
  const minutes = Math.round(ms / 60000);
  const hours = Math.floor(minutes / 60);
  const days = hours >= 48 || hours % 24 === 0 ? Math.floor(hours / 24) : 0;
  const rest = hours - days * 24;
  if (days && !rest && !(minutes % 60)) return days === 1 ? "1 jour réel" : `${days} jours réels`;
  if (!days && !(minutes % 60)) return `${hours} h réelles`;
  return [days && `${days} j`, rest && `${rest} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(" ") + " (temps réel)";
}

/** Before signature, only relative deadlines are contractual. Afterwards use the actual server ledger. */
export function getKqBankCadence(data: Pick<KqBankSnapshot, "serverNow" | "offer" | "loan">) {
  const { loan, offer } = data;
  if (!loan && !offer) return null;
  const origin = Date.parse(loan?.acceptedAt ?? data.serverNow);
  const cutover = offer?.clockCutoverAt ? Date.parse(offer.clockCutoverAt)
    : offer && offer.termDays < KQ_BANK_TERM_DAYS ? origin : undefined;
  const dates = loan ? loan.schedule.map(item => item.at)
    : Array.from({ length: KQ_BANK_INSTALLMENT_COUNT }, (_, i) =>
      new Date(kqGameDeadlineMs(origin, (i + 1) * KQ_BANK_INSTALLMENT_MS, cutover)).toISOString());
  const offsets = dates.map(date => Date.parse(date) - origin);
  const intervals = offsets.map((offset, i) => duration(offset - (offsets[i - 1] ?? 0)));
  const mixed = new Set(intervals).size > 1;
  return {
    dates, after: offsets.map(duration), intervals,
    total: duration(offsets[offsets.length - 1]),
    cadence: mixed ? "Intervalles variables au changement de rythme" : `Tous les ${intervals[0]}`,
    first: intervals[0], mixed,
  };
}
export type KqBankCadence = NonNullable<ReturnType<typeof getKqBankCadence>>;
