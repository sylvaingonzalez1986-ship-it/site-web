"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { ArrowRight, X } from "lucide-react";
import { createPortal } from "react-dom";
import type { getKqTourReturn } from "@/lib/kanab-quest-tour-return";
import { KqPrintedArt } from "./KqPrintedArt";
import styles from "./KqPlacardLobby.module.css";

const empty = () => 0;
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

export function useKqTourReturnSeen(ownerId?: string) {
  const key = ownerId ? `kq:tour-return:v1:${ownerId}` : null;
  const [local, setLocal] = useState<{ key: string; at: number } | null>(null);
  const read = useCallback(() => {
    try {
      const value = Number(key ? window.localStorage.getItem(key) : 0);
      return Number.isSafeInteger(value) && value > 0 ? value : 0;
    } catch { return 0; }
  }, [key]);
  const stored = useSyncExternalStore(subscribe, read, empty);
  const seenAt = Math.max(stored, local?.key === key ? local.at : 0);
  const markSeen = (at: number) => {
    if (!key) return;
    const next = Math.max(read(), at);
    setLocal({ key, at: next });
    try { window.localStorage.setItem(key, String(next)); } catch { /* Closing within this visit still works. */ }
  };
  return { seenAt, markSeen };
}

export function KqTourReturn({ entry, host, onOpen, onDismiss }: {
  entry: NonNullable<ReturnType<typeof getKqTourReturn>>;
  host: HTMLElement;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  return createPortal(<section className={`${styles.worldObjective} ${styles.tourReturn}`} aria-label="Retour de tournée" data-tour-return>
    <KqPrintedArt kind="help-travel" sizes="44px" />
    <div aria-live="polite">
      <h2>{entry.title}</h2>
      <p>{entry.description}</p>
    </div>
    <button type="button" className={styles.tourClose} onClick={onDismiss} aria-label="Masquer le retour de tournée"><X size={18} aria-hidden="true" /></button>
    <button type="button" className={styles.tourAction} onClick={onOpen}>Voir le bilan <ArrowRight size={16} aria-hidden="true" /></button>
  </section>, host);
}
