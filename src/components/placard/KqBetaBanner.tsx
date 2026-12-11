"use client";

import { X } from "lucide-react";
import { useSyncExternalStore } from "react";
import styles from "./KqBetaBanner.module.css";

const storageKey = "kq:beta-notice:dismissed:restart-20261211";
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
  if (hidden) return null;
  return <aside className={styles.banner} aria-label="Réinitialisation de la bêta" data-placard-beta>
    <div className={styles.viewport} style={{ paddingBlock: ".4rem", paddingInlineStart: ".35rem" }}>
      <strong style={{ display: "block", color: "#ffe19a" }}>Nouveau départ pour la bêta</strong>
      <span data-kq-beta-reset-copy>Ta partie repart de zéro. Tu gardes ton personnage, tes cartes, tes packs, tes avantages acquis et tes notes du Carnet.</span>
    </div>
    <button className={styles.control} data-kq-beta-close type="button" aria-label="Fermer l’annonce de réinitialisation" onClick={event => {
      if (event.detail === 0) event.currentTarget.closest("[data-placard-world]")?.querySelector<HTMLAnchorElement>('a[href="#placard-content"]')?.focus();
      dismissedHere = true;
      try { window.localStorage.setItem(storageKey, "1"); } catch { /* Session fallback. */ }
      window.dispatchEvent(new Event(changed));
    }}><X size={16} aria-hidden="true" /></button>
  </aside>;
}
