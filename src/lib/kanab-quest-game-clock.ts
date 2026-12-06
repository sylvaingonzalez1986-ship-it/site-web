export const KQ_LEGACY_GAME_DAY_MS = 14_400_000;
export const KQ_FAST_GAME_DAY_MS = 4_800_000;
export const KQ_GAME_CLOCK_ACCELERATION = 3;

/** Continuous game elapsed time, expressed in legacy units for day/month math. */
export function kqGameElapsedMs(originMs: number, atMs: number, cutoverMs: number = Infinity) {
  return Math.max(0, atMs - originMs) + (KQ_GAME_CLOCK_ACCELERATION - 1) * Math.max(0, atMs - Math.max(originMs, cutoverMs));
}

export function kqAccelerateDeadline(deadlineMs: number, cutoverMs: number) {
  return deadlineMs <= cutoverMs ? deadlineMs : cutoverMs + Math.ceil((deadlineMs - cutoverMs) / KQ_GAME_CLOCK_ACCELERATION);
}

/** The real date of a milestone expressed as a legacy-duration offset. */
export function kqGameDeadlineMs(originMs: number, elapsedMs: number, cutoverMs: number = Infinity) {
  return kqAccelerateDeadline(originMs + elapsedMs, Math.max(originMs, cutoverMs));
}
