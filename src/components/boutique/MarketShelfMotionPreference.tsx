"use client";
import { useSyncExternalStore } from "react";
import { isMarketShelfPaused, setMarketShelfPaused, subscribeMarketShelfPause } from "./market-shelf-motion";

/** A small text control in the market footer, never over the illustration. */
export function MarketShelfMotionPreference() {
  const paused = useSyncExternalStore(subscribeMarketShelfPause, isMarketShelfPaused, () => false);
  return <button type="button" data-market-shelf-motion-preference aria-pressed={paused}
    className="block min-h-11 text-left text-sm underline underline-offset-4"
    onClick={() => setMarketShelfPaused(!paused)}>
    {paused ? "Reprendre l’illustration" : "Mettre l’illustration en pause"}
  </button>;
}
