"use client";

import { KqEstranSeal } from "./KqEstran";
import Image from "next/image";
import { type CSSProperties, useEffect, useId, useRef } from "react";
import { Gift, X } from "lucide-react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { getKqCardArtwork } from "@/lib/kanab-quest-artwork";
import { KQ_ACTIVE_CARDS } from "@/lib/kanab-quest-game";
import { getKqCardGuide, getKqCardRarityLabel } from "@/lib/kanab-quest-card-guide";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import styles from "./KqSupportPackOpening.module.css";

export type KqOpenedSupportCard = { code: string; name: string; rarity: string; imageUrl?: string };

/** The authenticated endpoint owns the draw and accepts each entitlement once. */
export async function requestKqSupportPackOpening(request: typeof fetch, entitlementId: string): Promise<KqOpenedSupportCard[]> {
  if (!entitlementId.trim()) throw new Error("Ce pack est introuvable. Actualise tes missions.");
  const response = await request("/api/arena/placard/boosters", {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entitlementId }),
    signal: AbortSignal.timeout(15_000),
  });
  const payload: unknown = await response.json().catch(() => null);
  const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : null;
  if (!response.ok) throw new Error(typeof body?.error === "string" ? body.error : "Impossible d’ouvrir ce pack. Réessaie dans un instant.");
  if (!Array.isArray(body?.cards) || body.cards.length < 1 || body.cards.length > 10 || !body.cards.every(card =>
    card && typeof card === "object" && typeof card.code === "string" && typeof card.name === "string" && typeof card.rarity === "string")) {
    throw new Error("L’ouverture n’a pas pu être confirmée. Actualise tes missions avant de réessayer.");
  }
  return body.cards.map(card => ({ code: card.code, name: card.name, rarity: card.rarity, ...(typeof card.imageUrl === "string" ? { imageUrl: card.imageUrl } : {}) }));
}

/** The same card reveal is used by the shop and direct mission rewards. */
export function KqSupportPackReveal({ cards, onClose, onContinue = onClose, continueLabel = "Retour à la boutique", titleId }: {
  cards: readonly KqOpenedSupportCard[]; onClose: () => void; onContinue?: () => void; continueLabel?: string; titleId?: string;
}) {
  return <div className={styles.reveal} data-support-pack-reveal>
    <button type="button" aria-label="Fermer le pack ouvert" onClick={onClose} className={styles.close}><X /></button>
    <header className={styles.heading}><KqEstranSeal mark="pack" /><small>Pack débloqué · {cards.length} carte{cards.length > 1 ? "s" : ""}</small><h3 id={titleId}>Tes nouvelles cartes</h3></header>
    <div className={styles.revealCards} tabIndex={0} role="region" aria-label="Les cartes de ton pack">
      {cards.map((card, index) => {
        const src = getKqCardArtwork(card.code) ?? card.imageUrl;
        const definition = KQ_ACTIVE_CARDS.find(item => item.code === card.code);
        const guide = definition ? getKqCardGuide(definition) : null;
        const rarity = definition?.rarity ?? card.rarity;
        return <article key={`${card.code}-${index}`} className={styles.revealCard} data-rarity={rarity} style={{ "--deal-delay": Math.min(index, 5) * 46 + "ms" } as CSSProperties}>
          {src ? <div className={styles.revealArtwork}><Image src={src} alt={card.name} fill sizes="192px" className="object-cover" /></div> : null}
          <div className={styles.revealCopy}><small>{getKqCardRarityLabel(rarity)}{definition ? ` · ${definition.xpCost} XP` : ""}</small><strong>{card.name}</strong>
            {guide ? <><span>{guide.timing} · {guide.scope}</span><p>{guide.benefit}</p>{rarity === "epic" ? <b>Une épique jouée par culture.</b> : null}</> : null}
          </div>
        </article>;
      })}
    </div>
    <button type="button" onClick={onContinue} className={styles.continue}>{continueLabel}</button>
  </div>;
}

export function KqSupportPackOpening({ confirmed = false, cards, cardCount, busy, error, canRetry, onRetry, onClose, onContinue, continueLabel, returnLabel = "Retour aux missions", retryLabel = "Réessayer l’ouverture", busyLabel = "Ouverture de ton pack…" }: {
  confirmed?: boolean; cards: readonly KqOpenedSupportCard[]; cardCount: number; busy: boolean; error: string; canRetry: boolean;
  onRetry: () => void; onClose: () => void; onContinue: () => void; continueLabel: string; returnLabel?: string; retryLabel?: string; busyLabel?: string;
}) {
  const api = useKqTutorialApi();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useBodyScrollLock(true);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement;
    const missionCenter = element?.closest("main");
    element?.showModal();
    return () => {
      element?.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
      else missionCenter?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    if (cards.length) dialog.current?.querySelector<HTMLButtonElement>(':is([aria-label="Fermer le pack ouvert"],[data-kq-fr-label="Fermer le pack ouvert"])')?.focus({ preventScroll: true });
  }, [cards.length]);
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} data-mission-pack-opening onCancel={event => { event.preventDefault(); if (!busy || cards.length) onClose(); }}>
    <div className={styles.content} data-guide-pack-opened={confirmed && !api.isTutorial && !error && !busy && cards.length > 0 || undefined}>
      <div data-farm-guide-host />
      {cards.length ? <KqSupportPackReveal cards={cards} titleId={titleId} onClose={onClose} onContinue={onContinue} continueLabel={continueLabel} /> : <div className={styles.status}>
        <Gift size={42} aria-hidden="true" /><h2 id={titleId}>Ton pack de {cardCount} cartes</h2>
        {busy ? <p role="status">{busyLabel}</p> : <>
          <p role="alert">{error}</p>
          {canRetry ? <button type="button" onClick={onRetry}>{retryLabel}</button> : null}
          <button type="button" onClick={onClose}>{returnLabel}</button>
        </>}
      </div>}
    </div>
  </dialog>;
}
