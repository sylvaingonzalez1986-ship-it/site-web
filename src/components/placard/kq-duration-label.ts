import { KQ_GAME_DAY_MS, KQ_GAME_MONTH_MS } from "@/lib/kanab-quest-business";
import { kqGameDeadlineMs } from "@/lib/kanab-quest-game-clock";

export function realHoursLabel(minutes: number) {
  const rounded = Math.round(minutes);
  const rest = rounded % 60;
  return `${Math.floor(rounded / 60)} h${rest ? " " + String(rest).padStart(2, "0") : ""} réelles`;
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
