import {KQ_LEGACY_GAME_DAY_MS} from "./kanab-quest-game-clock";

// This is the existing SQL ecological interval on the legacy elapsed scale.
// The accelerated calendar changes wall time, not the age expressed in game time.
export const KQ_BED_ECOLOGICAL_STEP_MS = 21_600_000;
export const KQ_BED_GAME_HOURS_PER_STEP = KQ_BED_ECOLOGICAL_STEP_MS * 24 / KQ_LEGACY_GAME_DAY_MS;

export function kqBedDisplayAge(steps: number) {
  const hours = Math.max(0, Math.trunc(steps)) * KQ_BED_GAME_HOURS_PER_STEP;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return `${days} j${rest ? ` ${rest} h` : ""} de jeu`;
}

// Only the interpolated artwork uses this clock; snapshots and game state don't.
// The scene can be rebuilt at the same phase without saving each painted frame.
export const kqBedObservationSeconds = (at: number) => Math.max(0, (at - Date.UTC(2026, 0, 1)) / 1000);

export function kqBedRecentWater(timeline: {events?: readonly { at:string; kind:string }[]} | undefined, now: number) {
  const at = timeline?.events?.slice().reverse().find(event => event.kind === "water")?.at;
  const when = at ? Date.parse(at) : NaN;
  return now >= when && now - when <= 30_000 ? at : undefined;
}
