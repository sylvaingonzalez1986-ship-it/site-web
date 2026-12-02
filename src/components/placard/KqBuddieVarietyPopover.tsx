"use client";

import { Sprout, X } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { BuddieCard } from "@/components/lottery/BuddieCard";
import { getKqBuddieVariety } from "@/lib/kanab-quest-buddie-varieties";
import type { KqBuddie } from "@/lib/kanab-quest-game";
import { rarityLabels } from "@/lib/lottery-card-ui";
import { KqBuddieFlavors } from "./KqBuddieFlavors";
import { KqBuddieCultivationStats, type KqBuddieSelectionContext } from "./KqBuddieCultivationStats";
import styles from "./KqBuddieVarietyPopover.module.css";

type Props = {
  id: string;
  buddie: KqBuddie;
  imageUrl?: string;
  anchor: HTMLElement;
  trigger: HTMLElement;
  onClose: () => void;
  onChoose?: () => void;
  chooseLabel?: string;
  unavailableReason?: string;
  cultivationContext?: KqBuddieSelectionContext;
};

/** A non-modal reading card. The carousel remains usable underneath it. */
export function KqBuddieVarietyPopover({ id, buddie, imageUrl, anchor, trigger, onClose, onChoose, chooseLabel = "Choisir ce Buddie", unavailableReason, cultivationContext }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const closeCallback = useRef(onClose);
  const variety = getKqBuddieVariety(buddie.code);

  useLayoutEffect(() => { closeCallback.current = onClose; }, [onClose]);

  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;

    const place = () => {
      if (!anchor.isConnected || !trigger.isConnected) { closeCallback.current(); return; }
      const viewport = window.visualViewport;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportWidth = viewport?.width ?? window.innerWidth;
      const viewportHeight = viewport?.height ?? window.innerHeight;
      const bounds = anchor.getBoundingClientRect();
      const width = Math.min(490, viewportWidth - 16);
      const viewportBottom = viewportTop + viewportHeight - 8;
      const anchorBottom = Math.min(bounds.top - 8, viewportBottom);
      const bottomSheet = viewportWidth <= 600 || anchorBottom - viewportTop < 350;
      const bottom = bottomSheet ? viewportBottom : anchorBottom;
      const availableHeight = Math.max(80, bottom - viewportTop - 8);
      element.style.width = `${width}px`;
      element.style.maxHeight = `${Math.min(580, availableHeight)}px`;
      element.dataset.compactHeight = String(availableHeight < 230);
      const targetLeft = bottomSheet ? viewportLeft + (viewportWidth - width) / 2 : bounds.left + (bounds.width - width) / 2;
      element.style.left = `${Math.max(viewportLeft + 8, Math.min(targetLeft, viewportLeft + viewportWidth - width - 8))}px`;
      element.style.top = `${Math.max(viewportTop + 8, bottom - element.getBoundingClientRect().height)}px`;
      element.style.visibility = "visible";
    };
    // Top-layer rendering also works above the warehouse's fullscreen plan.
    if (typeof element.showPopover === "function" && !element.matches(":popover-open")) element.showPopover();
    place();
    closeButton.current?.focus({ preventScroll: true });

    const outside = (event: globalThis.PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !element.contains(target) && !trigger.contains(target)) closeCallback.current();
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      closeCallback.current();
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    };
    const fullscreen = () => closeCallback.current();
    const observer = new ResizeObserver(place);
    observer.observe(anchor);
    observer.observe(element);
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape, true);
    document.addEventListener("fullscreenchange", fullscreen);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape, true);
      document.removeEventListener("fullscreenchange", fullscreen);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [anchor, trigger]);

  if (typeof document === "undefined") return null;

  const close = () => {
    onClose();
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
  };

  return createPortal(<div ref={panel} id={id} popover="manual" role="dialog" aria-labelledby={`${id}-title`} className={styles.popover} data-buddie-variety-popover={buddie.code}>
    <header className={styles.header}>
      <div className={styles.portrait} aria-hidden="true"><BuddieCard code={buddie.code} name={buddie.name}
        rarity={buddie.rarity} cardNumber={buddie.cardNumber} imageUrl={imageUrl} sizes="64px" /></div>
      <div><span className={styles.eyebrow}>{rarityLabels[buddie.rarity]}</span><h3 id={`${id}-title`}>{buddie.name}</h3></div>
      <button ref={closeButton} type="button" className={styles.close} data-buddie-variety-close aria-label={`Fermer la fiche de ${buddie.name}`} onClick={close}><X size={20} aria-hidden="true" /></button>
    </header>
    <div className={styles.body}>
      <KqBuddieCultivationStats code={buddie.code} context={cultivationContext} detailed />
      <details className={styles.collectionDetails}>
        <summary>Collection et histoire</summary>
      <section className={styles.flavors} aria-label="Les goûts du Buddie">
        <KqBuddieFlavors varietyCode={buddie.code} compact />
      </section>
      <p>{buddie.ability}</p>
      {variety ? <>
        <section className={styles.story}><h4>Histoire</h4><p>{variety.history}</p></section>
        {(variety.origin || variety.lineage) && <dl className={styles.origins}>
          {variety.origin && <div><dt>Origine</dt><dd>{variety.origin}</dd></div>}
          {variety.lineage && <div><dt>Généalogie</dt><dd>{variety.lineage}</dd></div>}
        </dl>}
      </> : null}
      </details>
    </div>
    <footer className={styles.footer}>
      {unavailableReason ? <p>{unavailableReason}</p> : onChoose && <button type="button" data-buddie-variety-choose onClick={() => { close(); onChoose(); }}><Sprout size={18} aria-hidden="true" />{chooseLabel}</button>}
    </footer>
  </div>, trigger.closest("dialog[open]") ?? document.fullscreenElement ?? document.body);
}
