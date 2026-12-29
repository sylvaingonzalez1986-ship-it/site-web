/** Keep the market lively without requiring an opt-in. In reduced-motion mode,
 * freeze the scene and reuse only the existing mascot's tiny eye blink. */
export const MARKET_FRAME_COUNT = 24;
const FRAME_W = 720;
const FRAME_H = 240;
const EYE = { x: 548, y: 70, w: 16, h: 14 };
export type MarketShelfMotionStep = { frame: number; eyeOnly: boolean; duration: number; next: number };
export function getMarketShelfMotionStep(reduced: boolean, index: number): MarketShelfMotionStep {
  if (reduced) {
    return index === 1
      ? { frame: 9, eyeOnly: true, duration: 180, next: 0 }
      : { frame: 0, eyeOnly: false, duration: 3200, next: 1 };
  }
  const frame = ((index % MARKET_FRAME_COUNT) + MARKET_FRAME_COUNT) % MARKET_FRAME_COUNT;
  return { frame, eyeOnly: false, duration: 115, next: (frame + 1) % MARKET_FRAME_COUNT };
}
export function drawMarketShelfMotionFrame(context: CanvasRenderingContext2D, atlas: CanvasImageSource, step: MarketShelfMotionStep) {
  const frame = step.eyeOnly ? 0 : step.frame;
  context.drawImage(atlas, frame % 4 * FRAME_W, Math.floor(frame / 4) * FRAME_H, FRAME_W, FRAME_H, 0, 0, FRAME_W, FRAME_H);
  if (step.eyeOnly) {
    context.drawImage(atlas, step.frame % 4 * FRAME_W + EYE.x, Math.floor(step.frame / 4) * FRAME_H + EYE.y, EYE.w, EYE.h, EYE.x, EYE.y, EYE.w, EYE.h);
  }
}

// Browser-only preference, not analytics or a server setting. A denied storage
// permission falls back to the current session in memory.
const PAUSE_KEY = "lcb:market-shelf-motion-paused";
const PAUSE_EVENT = "lcb:market-shelf-motion-preference";
let pausedInMemory = false;
let storageUnavailable = false;
export function isMarketShelfPaused(): boolean {
  if (typeof window === "undefined") return false;
  if (storageUnavailable) return pausedInMemory;
  try { return window.sessionStorage.getItem(PAUSE_KEY) === "1"; }
  catch { storageUnavailable = true; return pausedInMemory; }
}
export function setMarketShelfPaused(paused: boolean) {
  if (typeof window === "undefined") return;
  pausedInMemory = paused;
  try { if (paused) window.sessionStorage.setItem(PAUSE_KEY,"1"); else window.sessionStorage.removeItem(PAUSE_KEY); }
  catch { storageUnavailable = true; }
  window.dispatchEvent(new Event(PAUSE_EVENT));
}
export function subscribeMarketShelfPause(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(PAUSE_EVENT,callback);
  return () => window.removeEventListener(PAUSE_EVENT,callback);
}
