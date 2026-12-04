"use client";

import { Pause, Play, X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import styles from "./KqBetaBanner.module.css";

const storageKey = "kq:beta-notice:dismissed:v1";
const changed = "kq:beta-notice-changed";
let dismissedHere = false;

function isDismissed() {
  if (dismissedHere) return true;
  try { return window.localStorage.getItem(storageKey) === "1"; }
  catch { return false; }
}

function subscribe(listener: () => void) {
  window.addEventListener(changed, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(changed, listener);
    window.removeEventListener("storage", listener);
  };
}

export function KqBetaBanner() {
  const hidden = useSyncExternalStore(subscribe, isDismissed, () => false);
  const [paused, setPaused] = useState(false);
  if (hidden) return null;
  return <aside className={styles.banner} aria-label="Information sur la bêta" data-placard-beta data-paused={paused || undefined}>
    <strong className={styles.badge}>Bêta</strong>
    <div className={styles.viewport}>
      <span className={styles.message}>Le jeu est en bêta. Des mises à jour peuvent perturber un peu ta partie.</span>
    </div>
    <button className={`${styles.control} ${styles.motion}`} type="button" aria-label={paused ? "Reprendre le défilement" : "Mettre le défilement en pause"} onClick={() => setPaused(!paused)}>
      {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
    </button>
    <button className={styles.control} data-kq-beta-close type="button" aria-label="Fermer le bandeau bêta" onClick={event => {
      if (event.detail === 0) event.currentTarget.closest("[data-placard-world]")?.querySelector<HTMLAnchorElement>('a[href="#placard-content"]')?.focus();
      dismissedHere = true;
      try { window.localStorage.setItem(storageKey, "1"); } catch { /* Session fallback. */ }
      window.dispatchEvent(new Event(changed));
    }}><X size={16} aria-hidden="true" /></button>
  </aside>;
}
