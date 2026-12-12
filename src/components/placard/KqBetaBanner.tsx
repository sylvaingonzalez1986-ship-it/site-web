"use client";

import { X } from "lucide-react";
import { useContext, useSyncExternalStore } from "react";
import { QuarterArrivalContext } from "../contest/QuarterCharacterContext";
import styles from "./KqBetaBanner.module.css";

const storageKey = "kq:beta-notice:dismissed:restart-20261211";
const changed = "kq:beta-notice-changed";
const dismissedHere = new Set<string>();

function isDismissed(key: string) {
  if (dismissedHere.has(key)) return true;
  try { return window.localStorage.getItem(key) === "1" || window.localStorage.getItem(storageKey) === "1"; }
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

export function KqBetaBanner({ ownerId }: { ownerId?: string }) {
  // Seule la date du profil conservé fait foi. Ne pas deviner l’heure du reset
  // pour les créations du 11 décembre, ni l’inférer d’une grange vide.
  const arrival = useContext(QuarterArrivalContext);
  const key = storageKey + ":" + ownerId;
  const hidden = useSyncExternalStore(subscribe, () => isDismissed(key), () => true);
  if (hidden || !ownerId || !arrival || !(Date.parse(arrival) < Date.parse("2026-12-11T00:00:00+01:00"))) return null;
  return <aside className={styles.banner} aria-label="Réinitialisation de la bêta" data-placard-beta>
    <div className={styles.viewport} style={{ paddingBlock: ".4rem", paddingInlineStart: ".35rem" }}>
      <strong style={{ display: "block", color: "#ffe19a" }}>Nouveau départ pour la bêta</strong>
      <span data-kq-beta-reset-copy>Le 11 décembre, la bêta a redémarré. Tu gardes ton personnage, tes cartes, tes packs, tes avantages acquis et tes notes du Carnet.</span>
    </div>
    <button className={styles.control} data-kq-beta-close type="button" aria-label="Fermer l’annonce de réinitialisation" onClick={event => {
      if (event.detail === 0) event.currentTarget.closest("[data-placard-world]")?.querySelector<HTMLAnchorElement>('a[href="#placard-content"]')?.focus();
      dismissedHere.add(key);
      try { window.localStorage.setItem(key, "1"); } catch { /* Session fallback. */ }
      window.dispatchEvent(new Event(changed));
    }}><X size={16} aria-hidden="true" /></button>
  </aside>;
}
