"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, Expand, Sprout } from "lucide-react";
import Link from "@/components/navigation/NavigationLink";
import { useRouter } from "@/components/navigation/NavigationFeedback";
import { AppDialog } from "@/components/ui/AppDialog";
import { hasModernBuddieArtwork } from "@/lib/buddie-artwork";
import { isRemoteImageUrl, isRenderableImageSource } from "@/lib/image-source";
import { getKqBuddieVariety } from "@/lib/kanab-quest-buddie-varieties";
import { getKqBuddieFlavors } from "@/lib/kanab-quest-buddie-flavors";
import { rarityAccentColor, rarityCardClasses, rarityLabels } from "@/lib/lottery-card-ui";
import { isBurnableRarity } from "@/lib/lottery-collection";
import { navigateAfterOverlays } from "@/lib/overlay-history";
import type { LotteryCollectionCardSlot } from "@/types/lottery";
import { BuddieCard } from "./BuddieCard";
import { albumStoryMentions, albumStoryNeighbors } from "./albumStories";
import styles from "./AlbumExperience.module.css";
import reader from "./CardDetailModal.module.css";

type CardDetailModalProps = {
  slot: LotteryCollectionCardSlot;
  onClose: () => void;
  slots?: readonly LotteryCollectionCardSlot[];
  sequence?: readonly LotteryCollectionCardSlot[];
  onRead?: (slot: LotteryCollectionCardSlot) => void;
  returnLabel?: string;
};

export function CardDetailModal(props: CardDetailModalProps) {
  return getKqBuddieVariety(props.slot.code)
    ? <StoryReader key={props.slot.code} {...props} />
    : <OriginalCardDetail {...props} />;
}

type ReadingPosition = { code: string; top: number; inCollection: boolean };

function StoryReader({ slot, slots = [slot], sequence = slots, onClose, onRead, returnLabel = "Retour" }: CardDetailModalProps) {
  const router = useRouter();
  const [position, setPosition] = useState<ReadingPosition>({ code: slot.code, top: 0, inCollection: false });
  const [trail, setTrail] = useState<ReadingPosition[]>([]);
  const [zoomed, setZoomed] = useState(false);
  const article = useRef<HTMLElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const current = slots.find(entry => entry.code === position.code) ?? slot;
  const variety = getKqBuddieVariety(current.code)!;
  const related = albumStoryMentions(current.code, slots);
  const neighbors = albumStoryNeighbors(current.code, position.inCollection ? slots : sequence);
  const identity = variety.identity === "fiction" ? "Personnage de fiction" :
    variety.identity === "commercial-name" ? "Nom commercial" : rarityLabels[current.rarity];
  const flavors = getKqBuddieFlavors(current.code);
  const name = current.name.replace(/ - Toutes Variétés$/i, "");
  const gameUrl = "/arene/placard?view=shop&tab=collection&section=buddies&buddy=" + encodeURIComponent(current.code);

  useEffect(() => { onRead?.(current); }, [current, onRead]);

  useLayoutEffect(() => {
    const body = article.current?.parentElement;
    if (body) body.scrollTop = position.top;
  }, [position]);

  function read(next: LotteryCollectionCardSlot, relatedStory = false) {
    if (relatedStory) {
      const top = article.current?.parentElement?.scrollTop ?? 0;
      back.current?.focus({ preventScroll: true });
      setTrail(previous => [...previous, { ...position, top }]);
    } else {
      setTrail([]);
    }
    setPosition({ code: next.code, top: 0, inCollection: relatedStory || position.inCollection });
  }

  function goBack() {
    const previous = trail.at(-1);
    if (!previous) return onClose();
    setTrail(trail.slice(0, -1));
    setPosition(previous);
  }

  const card = (large: boolean) => (
    <BuddieCard code={current.code} name={name} rarity={current.rarity} cardNumber={current.cardNumber}
      imageUrl={current.imageUrl} sizes={large ? "(max-width: 440px) 85vw, 390px" : "(max-width: 560px) 31vw, 172px"} priority />
  );

  return (
    <AppDialog open onClose={onClose} labelledBy="card-detail-title"
      dialogProps={{ "data-album-reader": current.code }} className={reader.reader} headerClassName={reader.header}
      title="Les Buddies" headerAction={
        <button type="button" ref={back} className={reader.back} data-album-reader-back onClick={goBack}>
          <ChevronLeft size={18} aria-hidden="true" />{trail.length ? "Retour" : returnLabel}
        </button>
      }
      footer={neighbors ? <div className={reader.navigation}>
        <button type="button" data-album-reader-prev aria-label={"Précédente · " + neighbors.previous.name}
          onClick={() => read(neighbors.previous)}>
          <ChevronLeft size={16} aria-hidden="true" /><span>{neighbors.previous.name}</span>
        </button>
        <button type="button" data-album-reader-next aria-label={"Suivante · " + neighbors.next.name}
          onClick={() => read(neighbors.next)}>
          <span>{neighbors.next.name}</span><ChevronRight size={16} aria-hidden="true" />
        </button>
      </div> : null}
    >
      <article ref={article} key={current.code}>
        <div className={reader.portrait}>
          <span className={reader.ribbon} aria-hidden="true"><BookOpen size={18} /></span>
          {current.isOwned ? (
            <button type="button" className={reader.cover} data-album-zoom aria-label="Agrandir la carte" onClick={() => setZoomed(true)}>
              {card(false)}<Expand aria-hidden="true" />
            </button>
          ) : <div className={reader.missing} data-artwork="hidden" aria-hidden="true">?</div>}
          <div>
            <p className={reader.stamp}>N° {String(current.cardNumber).padStart(2, "0")} · {identity}</p>
            <h2 className={reader.name} id="card-detail-title" aria-live="polite">{name}</h2>
            <p className={reader.stock}>{!current.isOwned ? "Carte manquante · récit en accès libre" :
              current.ownedCount > 1 ? current.ownedCount + " exemplaires" : "Dans ta collection"}</p>
            <ul className={reader.flavors} aria-label="Arômes dans le jeu">
              {flavors.map(flavor => <li key={flavor.code}>
                <Image src={flavor.image} width={32} height={32} alt="" />{flavor.label}
              </li>)}
            </ul>
          </div>
        </div>
        <div className={reader.bio}>
          <h3>{variety.identity === "fiction" ? "Son histoire" : "L’histoire de la variété"}</h3>
          <p data-album-story className={reader.story}>{variety.history}</p>
          {related.length > 0 && <section className={reader.related}>
            <h4>Dans cette histoire</h4>
            {related.map(other => <button key={other.code} type="button" data-album-related={other.code} onClick={() => read(other, true)}>
              {other.name}<ArrowRight size={17} aria-hidden="true" />
            </button>)}
          </section>}
          <dl className={reader.facts}>
            {variety.origin && <div><dt>Origine</dt><dd>{variety.origin}</dd></div>}
            {variety.lineage && <div><dt>Généalogie</dt><dd>{variety.lineage}</dd></div>}
          </dl>
          {variety.sources.length > 0 && <details>
            <summary>Sources de la fiche ({variety.sources.length})</summary>
            {variety.sources.map(source => <a key={source.url} target="_blank" rel="noopener noreferrer" href={source.url}>{source.label}</a>)}
          </details>}
          {current.isOwned && <details>
            <summary>Dans ma collection</summary>
            <p>{rarityLabels[current.rarity]} · {current.ownedCount} exemplaire{current.ownedCount > 1 ? "s" : ""}</p>
            {current.firstOwnedAt && <p>Obtenue le {new Date(current.firstOwnedAt).toLocaleDateString("fr-FR")}</p>}
            {current.ownedCount > 1 && <p>
              {current.ownedCount - 1} doublon{current.ownedCount > 2 ? "s" : ""}
              {isBurnableRarity(current.rarity) && current.burnableCount > 0 &&
                <> · {current.burnableCount} recyclable{current.burnableCount > 1 ? "s" : ""}</>}
            </p>}
            {current.ownedCount > 1 && current.lastOwnedAt &&
              <p>Dernier exemplaire obtenu le {new Date(current.lastOwnedAt).toLocaleDateString("fr-FR")}</p>}
          </details>}
          <Link className={reader.arena} href={gameUrl} prefetch={false} onNavigate={event => {
            event.preventDefault();
            navigateAfterOverlays(() => router.push(gameUrl));
          }}>
            <Sprout size={28} aria-hidden="true" /><span><b>Dans Kanab Quest</b>
              {current.isOwned ? "Retrouve ce Buddie dans l’Arène pour le cultiver." : "Collectionne cette carte pour utiliser ce Buddie dans le jeu."}
            </span>
          </Link>
        </div>
      </article>
      {zoomed && current.isOwned && <AppDialog open onClose={() => setZoomed(false)}
        dialogProps={{ "data-album-zoomed": current.code }} title={name} className={reader.zoom} closeLabel="Réduire la carte">
        <div className={reader.large}>{card(true)}</div>
      </AppDialog>}
    </AppDialog>
  );
}

function OriginalCardDetail({ slot, onClose }: CardDetailModalProps) {
  const isBuddie = hasModernBuddieArtwork(slot.code);
  const rawImageUrl = slot.imageUrl.trim();
  const normalizedImageUrl = rawImageUrl
    ? rawImageUrl.startsWith("/") || isRemoteImageUrl(rawImageUrl)
      ? rawImageUrl
      : `/${rawImageUrl}`
    : "";
  const hasRenderableImage = isRenderableImageSource(normalizedImageUrl);
  const imageAlt = slot.isOwned ? slot.name : `Carte mystere #${slot.cardNumber}`;

  return (
    <AppDialog
      open
      onClose={onClose}
      title={`Carte #${slot.cardNumber}`}
      labelledBy="card-detail-title"
      className={`${styles.dialogShell} ${styles.cardDetailDialog} ${rarityCardClasses[slot.rarity]} ${isBuddie ? styles.buddieDetailShell : ""}`}
    >
        {isBuddie ? (
          <div className={styles.buddieDetailArtwork}>
            <BuddieCard
              code={slot.code}
              name={slot.name}
              rarity={slot.rarity}
              cardNumber={slot.cardNumber}
              imageUrl={slot.imageUrl}
              hidden={!slot.isOwned}
              sizes="(max-width: 640px) 85vw, 350px"
              priority
            />
          </div>
        ) : hasRenderableImage ? (
          <div className="relative aspect-[3/4] w-full overflow-hidden">
            <Image
              src={normalizedImageUrl}
              alt={imageAlt}
              fill
              className={`object-cover ${slot.isOwned ? "" : "grayscale brightness-[0.25]"}`}
              sizes="(max-width: 640px) 90vw, 384px"
              priority
            />

            {!slot.isOwned && (
              <>
                <div className="pointer-events-none absolute inset-0 bg-black/40" />
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.12),rgba(255,255,255,0))]" />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="font-display text-8xl leading-none text-white/85">?</span>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="flex aspect-[3/4] w-full items-center justify-center bg-[#eadfce]">
            <span className="text-7xl">{slot.isOwned ? "[]" : "?"}</span>
          </div>
        )}

        <div className="space-y-2 p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 id="card-detail-title" className="font-display text-xl text-ink">{slot.isOwned ? slot.name : "Carte inconnue"}</h3>
            <span
              className="border-2 bg-[#102b28] px-2 py-0.5 text-xs font-bold text-white"
              style={{ borderColor: rarityAccentColor[slot.rarity] }}
            >
              #{slot.cardNumber}
            </span>
          </div>

          <p className="text-xs text-charcoal">{rarityLabels[slot.rarity]}</p>

          {slot.isOwned && slot.description && <p className="text-sm text-charcoal/80">{slot.description}</p>}

          {slot.isOwned && (
            <div className="flex flex-wrap gap-2 pt-1 text-xs">
              <span className="pill-cartoon bg-ink/10 px-2 py-0.5 text-ink">Possédée x{slot.ownedCount}</span>
              {slot.burnableCount > 0 && (
                <span className="pill-cartoon bg-amber-100 px-2 py-0.5 text-amber-800">
                  recyclable x{slot.burnableCount}
                </span>
              )}
              {slot.firstOwnedAt && (
                <span className="pill-cartoon bg-[#efe7d8] px-2 py-0.5 text-charcoal">
                  Obtenue le {new Date(slot.firstOwnedAt).toLocaleDateString("fr-FR")}
                </span>
              )}
            </div>
          )}

          {!slot.isOwned && (
            <p className="text-sm italic text-charcoal/60">
              Tu n&apos;as pas encore cette carte. Continue à ouvrir des boosters.
            </p>
          )}
        </div>
    </AppDialog>
  );
}
