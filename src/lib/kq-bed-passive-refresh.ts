export const KQ_BED_PASSIVE_REFRESH_MS = 180_000;
const spread = 15_000;
const resumeAfter = 90_000;
type Status = "reading" | "unavailable" | null;
type RefreshClock = {
 now: () => number;
 hidden: () => boolean;
 random: () => number;
 schedule: (callback: () => void, delay: number) => () => void;
};

export function watchKqBedPassiveRefresh(
 clock: RefreshClock,
 refresh: () => Promise<boolean>,
 status: (value: Status) => void,
) {
 let stopped = false, inFlight = false, last: number | undefined, dueAt = 0;
 let cancel: (() => void) | undefined;
 const clear = () => { cancel?.(); cancel = undefined; };
 function plan() {
  clear();
  if (stopped || inFlight || clock.hidden()) return;
  cancel = clock.schedule(() => { cancel = undefined; wake(false); }, Math.max(0, dueAt-clock.now()));
 }
 async function observe() {
  if (stopped || inFlight || clock.hidden()) return;
  clear();
  inFlight = true;
  last = clock.now();
  // Jitter is only for reads while observing, not for the first read or a game action.
  dueAt = last + KQ_BED_PASSIVE_REFRESH_MS + Math.round((clock.random()*2-1)*spread);
  status("reading");
  try {
   const ok = await refresh();
   if (!stopped) status(ok ? null : "unavailable");
  } catch {
   if (!stopped) status("unavailable");
  } finally {
   inFlight = false;
   plan();
  }
 }
 function wake(returning: boolean) {
  if (stopped) return;
  if (clock.hidden()) { clear(); return; }
  if (inFlight) return;
  const now = clock.now();
  if (last === undefined || now >= dueAt || (returning && now-last >= resumeAfter)) void observe();
  else if (!cancel) plan();
 }
 wake(false);
 return {
  onFocus: () => wake(false),
  onVisibility: () => wake(true),
  stop: () => { stopped = true; clear(); },
 };
}
