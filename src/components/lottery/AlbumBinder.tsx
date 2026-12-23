"use client";

import Image from "next/image";
import { ChevronDown, ChevronLeft, ChevronRight, Gift, LayoutGrid } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { AppDialog, useDialogNavigation } from "@/components/ui/AppDialog";
import { getBuddieArtwork } from "@/lib/buddie-artwork";
import { isRenderableImageSource } from "@/lib/image-source";
import { rarityLabels } from "@/lib/lottery-card-ui";
import type { LotteryCollectionCardSlot, LotteryCollectionPageRarity, LotteryCollectionPageState } from "@/types/lottery";
import styles from "./AlbumBinder.module.css";

type Page = LotteryCollectionPageState;
type Rarity = LotteryCollectionPageRarity;
type Slot = LotteryCollectionCardSlot;
type BinderProps = {
  pages: Page[];
  requestedPage: string;
  storageKey: string;
  onPageChange: (rarity: Rarity) => void;
  onRead: (slot: Slot) => void;
  onClaim: (page: Page) => void;
  onPioneers: () => void;
};

export function hasRewardChoice(page: Page) {
  return page.rewardStatus === "claimable" && page.rewardOptions.length > 0;
}

const chapterNames = { ...rarityLabels, common: "Communes", epic: "Épiques" };
const spreadQuery = "(min-width: 730px)";
function watchSpread(notify: () => void) {
  const match = window.matchMedia(spreadQuery);
  match.addEventListener("change", notify);
  return () => match.removeEventListener("change", notify);
}
const isSpread = () => window.matchMedia(spreadQuery).matches;
const singleSheet = () => false;

const pocketsPerSheet = 6;
function splitChapter(page: Page) {
  // A leaf is only a way to display a chapter. Eligibility belongs to the whole server page.
  return Array.from({ length: Math.ceil(page.slots.length / pocketsPerSheet) }, (_, index) => {
    const start = index * pocketsPerSheet;
    return {
      key: `${page.rarity}-${index}`,
      page,
      slots: page.slots.slice(start, start + pocketsPerSheet),
    };
  });
}

function bookmarkFor(storageKey: string) {
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function AlbumMiniCard({ slot, loadImage = true, showCount = true }: {
  slot: Slot;
  loadImage?: boolean;
  showCount?: boolean;
}) {
  const number = String(slot.cardNumber).padStart(2, "0");
  if (!slot.isOwned) {
    return <span className={styles.missing} aria-hidden="true">
      <span>N° {number}<b>?</b><small>Manquante</small></span>
    </span>;
  }
  const shortName = slot.name.replace(/ CBD$| - Toutes Variétés$/i, "");
  const image = getBuddieArtwork(slot.code, slot.imageUrl);
  return <span className={styles.card} data-rarity={slot.rarity} aria-hidden="true">
    <span className={styles.front}>
      <span className={styles.scene}>
        {loadImage && isRenderableImageSource(image) &&
          <Image src={image} alt="" fill sizes="(max-width: 470px) 25vw, 130px" />}
      </span>
      <b style={{ fontSize: `${Math.min(13, 165 / shortName.length)}cqw` }}>{shortName}</b>
      <span className={styles.number}>{number}</span>
      {showCount && slot.ownedCount > 1 && <span className={styles.copies}>×{slot.ownedCount}</span>}
    </span>
  </span>;
}

function Contents({ pages, onJump, onClaim, onPioneers }: Pick<BinderProps, "pages" | "onClaim" | "onPioneers"> & {
  onJump: (page: Page) => void;
}) {
  const navigate = useDialogNavigation();
  return <div className={styles.contents}>
    {pages.map(page => {
      const available = hasRewardChoice(page);
      const selected = page.rewardOptions.find(option => option.rewardDefinitionId === page.selectedRewardDefinitionId);
      return <div className={styles.row} key={page.rarity}>
        <button type="button" className={styles.jump} data-album-chapter={page.rarity}
          disabled={!page.slots.length} onClick={() => navigate(() => onJump(page))}>
          <span>
            <strong>{chapterNames[page.rarity]}</strong>
            <span>{page.ownedUnique} / {page.totalSlots} cartes</span>
            {page.rewardStatus === "claimed" && <span>Lot réclamé{selected && ` · ${selected.title}`}</span>}
            {page.rewardStatus === "locked" && page.rewardOptions.length > 0 && <span>Lot à débloquer</span>}
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        {available && <button type="button" data-album-claim={page.rarity} className={styles.action}
          aria-label={`Choisir mon lot · ${chapterNames[page.rarity]}`} onClick={() => navigate(() => onClaim(page))}>
          <Gift size={16} aria-hidden="true" /> Choisir mon lot
        </button>}
      </div>;
    })}
    <button className={styles.jump} data-album-pioneers type="button" onClick={() => navigate(onPioneers)}>
      <span><strong>Les Pionniers</strong><span>Édition spéciale · hors série</span></span>
      <ChevronRight size={18} aria-hidden="true" />
    </button>
  </div>;
}

export function AlbumBinder(props: BinderProps) {
  return <Binder key={props.storageKey} {...props} />;
}

function Binder({ pages, requestedPage, storageKey, onPageChange, onRead, onClaim, onPioneers }: BinderProps) {
  const sheets = useMemo(() => pages.flatMap(splitChapter), [pages]);
  const rail = useRef<HTMLDivElement>(null);
  const settle = useRef<number | undefined>(undefined);
  const animate = useRef(false);
  const [contentsOpen, setContentsOpen] = useState(false);
  const [bookmark, setBookmark] = useState(() => bookmarkFor(storageKey));
  const spread = useSyncExternalStore(watchSpread, isSpread, singleSheet) && sheets.length > 1;
  const count = spread ? 2 : 1;
  const chapter = sheets.findIndex(sheet => sheet.page.rarity === requestedPage);
  const saved = sheets.findIndex(sheet => sheet.key === bookmark);
  const current = chapter < 0 || sheets[saved]?.page.rarity === requestedPage ? Math.max(0, saved) : chapter;
  const last = Math.max(0, sheets.length - count);
  const start = Math.min(last, current);

  useLayoutEffect(() => {
    const track = rail.current;
    const target = track?.children[start] as HTMLElement | undefined;
    if (!track || !target) return;
    const smooth = animate.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    animate.current = false;
    const align = (behavior: ScrollBehavior) => {
      if (Math.abs(track.scrollLeft - target.offsetLeft) > 1) track.scrollTo({ left: target.offsetLeft, behavior });
    };
    align(smooth ? "smooth" : "instant");
    let width = track.clientWidth;
    const resize = new ResizeObserver(() => {
      if (width === track.clientWidth) return;
      width = track.clientWidth;
      align("instant");
    });
    resize.observe(track);
    return () => {
      resize.disconnect();
      window.clearTimeout(settle.current);
    };
  }, [start, count, sheets.length]);

  if (!sheets.length) return <p>Aucune carte dans cette collection.</p>;

  function select(index: number, smooth = false) {
    const sheet = sheets[index];
    if (!sheet) return;
    const track = rail.current;
    if (track?.contains(document.activeElement)) track.focus({ preventScroll: true });
    animate.current = smooth && index !== start;
    setBookmark(sheet.key);
    try {
      window.localStorage.setItem(storageKey, sheet.key);
    } catch { /* The in-memory bookmark is enough when storage is disabled. */ }
    if (sheet.page.rarity !== sheets[current].page.rarity) onPageChange(sheet.page.rarity);
  }

  function turn(direction: number) {
    // The final spread may overlap the previous one when the sheet count is odd.
    const next = direction > 0 ? Math.floor(start / count) + 1 : Math.ceil(start / count) - 1;
    const target = Math.min(last, Math.max(0, next * count));
    if (target !== start) select(target, true);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight") turn(1);
    else if (event.key === "ArrowLeft") turn(-1);
    else if (event.key === "Home") select(0);
    else if (event.key === "End") select(sheets.length - 1);
    else return;
    event.preventDefault();
  }

  function onScroll() {
    // Let native scrolling and snapping finish before changing focus, the URL or the bookmark.
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const track = rail.current;
      if (!track?.clientWidth) return;
      const index = Math.min(last, Math.max(0, Math.round(track.scrollLeft * count / track.clientWidth)));
      if (index !== start) select(index);
    }, 110);
  }

  return <>
    <div data-album-binder className={styles.binder} onKeyDown={onKeyDown}>
      <div className={styles.book}>
        <div className={styles.rings} aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <div className={styles.leaves}>
          <div className={styles.rail} ref={rail} role="group" aria-label="Feuilleter le classeur" tabIndex={0} onScroll={onScroll}>
            {sheets.map(({ page, slots, key }, index) => {
              const visible = index >= start && index < start + count;
              const nearby = index >= start - count && index < start + count * 2;
              return <div key={key} className={styles.sheet} data-album-sheet={index + 1} data-rarity={page.rarity}
                data-side={index % 2 === start % 2 ? "left" : "right"}
                role="group" aria-label={`Feuille ${index + 1} sur ${sheets.length}`} inert={!visible}>
                <div className={styles.chapter}>
                  <button type="button" aria-haspopup="dialog" onClick={() => setContentsOpen(true)}>
                    {chapterNames[page.rarity]} <ChevronDown size={16} aria-hidden="true" />
                  </button>
                  <span>{hasRewardChoice(page) && <Gift aria-label="Lot à récupérer" size={16} />}
                    {page.ownedUnique} / {page.totalSlots}</span>
                </div>
                <div className={styles.cells} data-size={slots.length}>
                  {slots.map(slot => <button key={slot.cardDefinitionId} data-album-slot={slot.code} className={styles.pocket}
                    type="button" aria-haspopup="dialog" onClick={() => onRead(slot)}
                    aria-label={slot.isOwned
                      ? `Lire l’histoire de ${slot.name}, nº ${slot.cardNumber}, ${slot.ownedCount} exemplaire${slot.ownedCount > 1 ? "s" : ""}`
                      : `Lire l’histoire de la carte manquante nº ${slot.cardNumber}`}>
                    <AlbumMiniCard slot={slot} loadImage={nearby} />
                  </button>)}
                </div>
              </div>;
            })}
          </div>
        </div>
      </div>
      <nav className={styles.pager} aria-label="Pages du classeur">
        <button type="button" data-album-prev disabled={!start} className={styles.action}
          aria-label="Page précédente" onClick={() => turn(-1)}><ChevronLeft aria-hidden="true" /></button>
        <button type="button" data-album-contents className={styles.summary} aria-haspopup="dialog" onClick={() => setContentsOpen(true)}>
          <LayoutGrid aria-hidden="true" size={17} />
          <span aria-live="polite">{spread ? `Pages ${start + 1}–${start + 2}` : `Page ${start + 1}`} sur {sheets.length}</span>
        </button>
        <button type="button" data-album-next disabled={start === last} className={styles.action}
          aria-label="Page suivante" onClick={() => turn(1)}><ChevronRight aria-hidden="true" /></button>
      </nav>
    </div>
    <AppDialog open={contentsOpen} onClose={() => setContentsOpen(false)} title="Sommaire" className={styles.dialog}>
      <Contents pages={pages} onJump={page => select(sheets.findIndex(sheet => sheet.page === page))}
        onPioneers={onPioneers} onClaim={onClaim} />
    </AppDialog>
  </>;
}
