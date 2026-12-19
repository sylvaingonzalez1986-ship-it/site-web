import { KQ_GAME_DAY_MS, KQ_GAME_MONTH_MS } from "@/lib/kanab-quest-business";
import { kqGameDeadlineMs } from "@/lib/kanab-quest-game-clock";

export function realHoursLabel(minutes: number) {
  const rounded = Math.round(minutes);
  const rest = rounded % 60;
  return `${Math.floor(rounded / 60)} h${rest ? " " + String(rest).padStart(2, "0") : ""} réelles`;
}

/** Durations for a newly starting game period. Existing invoices, contracts and
 * market deadlines keep the dates returned by the server. */
export function kqMonthPreview(now: number, cutoverAt?: string) {
  const cut = cutoverAt ? Date.parse(cutoverAt) : NaN;
  if (!Number.isFinite(now) || (cutoverAt && !Number.isFinite(cut))) return null;
  const cutoverMs = Number.isFinite(cut) ? cut : undefined;
  const endsAt = kqGameDeadlineMs(now, KQ_GAME_MONTH_MS, cutoverMs);
  return { cutoverMs, endsAt, duration: realHoursLabel((endsAt - now) / 60_000) };
}

// Prospective periods only. An existing employee's due date comes from the server.
export function staffClockPreview(serverNow: string, cutoverAt?: string) {
  const now = Date.parse(serverNow);
  const cutover = cutoverAt ? Date.parse(cutoverAt) : undefined;
  const deadline = (duration: number) => kqGameDeadlineMs(now, duration, cutover);
  const durationLabel = (duration: number) => realHoursLabel((deadline(duration) - now) / 60_000);
  return {
    day: durationLabel(KQ_GAME_DAY_MS),
    month: durationLabel(KQ_GAME_MONTH_MS),
    firstPayrollAt: new Date(deadline(KQ_GAME_MONTH_MS)).toISOString(),
  };
}

/** Server timestamps only. A past deadline is not proof of settlement. */
export function kqDeadlineLabel(deadline: string | null, now?: number) {
  const end = deadline ? Date.parse(deadline) : NaN;
  if (!Number.isFinite(end)) return "Date à confirmer";
  const date = new Date(end).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  if (now === undefined || !Number.isFinite(now)) return date;
  const minutes = Math.ceil((end - now) / 60_000);
  if (minutes <= 0) return date + " · à actualiser";
  const hours = Math.floor(minutes / 60);
  return date + " · dans " + [hours ? hours + " h" : "", minutes % 60 ? minutes % 60 + " min" : ""].filter(Boolean).join(" ");
}
