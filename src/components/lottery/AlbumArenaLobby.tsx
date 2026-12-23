"use client";

import Image from "next/image";
import Link from "@/components/navigation/NavigationLink";
import { ArrowRight, BookOpen, BookMarked, ChevronDown, ChevronRight, Gift, Search, Sprout, Ticket } from "lucide-react";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { AppDialog, useDialogNavigation } from "@/components/ui/AppDialog";
import { getKqBuddieFlavors } from "@/lib/kanab-quest-buddie-flavors";
import { getKqBuddieVariety } from "@/lib/kanab-quest-buddie-varieties";
import { rarityLabels } from "@/lib/lottery-card-ui";
import type { LotteryCollectionAlbum, LotteryCollectionCardSlot, LotteryCollectionPageRarity, LotteryCollectionPageState } from "@/types/lottery";
import { AlbumBinder, AlbumMiniCard, hasRewardChoice } from "./AlbumBinder";
import { CardDetailModal } from "./CardDetailModal";
import styles from "./AlbumLobby.module.css";

export type AlbumDestination = "boosters" | "cards" | "rewards";
export const ALBUM_DESTINATIONS = [
  { id: "boosters", label: "Boosters", icon: Ticket, art: "buddies-pack" },
  { id: "cards", label: "Cartes", icon: BookOpen, art: "buddies-cards" },
  { id: "rewards", label: "Récompenses", icon: Gift, art: "album-rewards" },
] as const;

type Filter = "all" | "missing" | "dupes";
type Slot = LotteryCollectionCardSlot;
type Props = {
  album: LotteryCollectionAlbum;
  packs: number | null;
  points: number | null;
  requestedPage: string;
  storageKey: string;
  onPageChange: (rarity: LotteryCollectionPageRarity) => void;
  onNavigate: (destination: AlbumDestination) => void;
  onPlacard: () => void;
  onPioneers: () => void;
  onClaim: (page: LotteryCollectionPageState) => void;
  welcome?: ReactNode;
  notice?: ReactNode;
  embedded: boolean;
};

function normalize(text: string) {
  return text.toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "").replace(/[-\s]+/g, " ").trim();
}

function searchText(slot: Slot) {
  const variety = getKqBuddieVariety(slot.code);
  return normalize([slot.name, String(slot.cardNumber).padStart(2, "0"), rarityLabels[slot.rarity],
    variety?.history, variety?.origin, variety?.lineage, ...getKqBuddieFlavors(slot.code).map(item => item.label)].join(" "));
}

function CollectionChoices({ onPlacard, onPioneers, onBook }: Pick<Props, "onPlacard" | "onPioneers"> & { onBook: () => void }) {
  const navigate = useDialogNavigation();
  return <div className={styles.choices}>
    <button type="button" onClick={() => navigate(onBook)}><BookOpen aria-hidden="true" />Les Buddies<ChevronRight aria-hidden="true" /></button>
    <button type="button" data-album-mode-button="placard" onClick={() => navigate(onPlacard)}>
      <BookMarked aria-hidden="true" />Botte du Chanvrier &amp; Héritages<ChevronRight aria-hidden="true" />
    </button>
    <button type="button" onClick={() => navigate(onPioneers)}><Gift aria-hidden="true" />Les Pionniers<ChevronRight aria-hidden="true" /></button>
  </div>;
}

export function AlbumArenaLobby({
  album, packs, points, storageKey, requestedPage, onPageChange, onNavigate, onPlacard, onPioneers,
  onClaim, welcome, notice, embedded,
}: Props) {
  const [index, setIndex] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [choosing, setChoosing] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const { ownedUnique, totalCards } = album.summary;
  const claimablePages = album.pages.filter(hasRewardChoice).length;
  const slots = useMemo(() => album.pages.flatMap(page => page.slots), [album.pages]);
  const alphabet = useMemo(() => slots.map(slot => ({ slot, text: searchText(slot) }))
    .sort((a, b) => a.slot.name.localeCompare(b.slot.name, "fr")), [slots]);
  const missing = slots.filter(slot => !slot.isOwned).length;
  const doubles = slots.filter(slot => slot.ownedCount > 1).length;
  const results = useMemo(() => {
    const term = normalize(query);
    return alphabet.filter(({ slot, text }) => text.includes(term) &&
      (filter === "all" || (filter === "missing" ? !slot.isOwned : slot.ownedCount > 1))).map(row => row.slot);
  }, [alphabet, query, filter]);
  const active = reading ? slots.find(slot => slot.code === reading) : undefined;
  const storyKey = storageKey + ":story";
  const remember = useCallback((slot: Slot) => {
    try { localStorage.setItem(storyKey, slot.code); } catch { /* La lecture fonctionne sans stockage. */ }
  }, [storyKey]);
  const readStories = () => {
    let code: string | null = null;
    try { code = localStorage.getItem(storyKey); } catch { /* Première fiche par défaut. */ }
    const candidates = index && results.length ? results : slots;
    const slot = candidates.find(item => item.code === code) ?? candidates.find(item => item.isOwned) ?? candidates[0];
    if (slot) setReading(slot.code);
  };
  const showIndex = (choice: Filter) => {
    setIndex(true);
    setFilter(choice);
    setQuery("");
  };
  const filters = [
    ["all", "Toutes", slots.length], ["missing", "Manquantes", missing], ["dupes", "Doubles", doubles],
  ] as const;

  return <div className={styles.home} data-album-lobby data-embedded={embedded}>
    <header className={styles.hero}>
      <div className={styles.art}>
        <Image src="/app/lottery/album-classeur.webp" width={1470} height={490} alt="" sizes="(max-width: 760px) 100vw, 760px" priority />
        <div className={styles.intro}>
          <h1>Mon album.</h1>
          <p><strong>{ownedUnique} / {totalCards}</strong> Buddies</p>
          <div className={styles.line} aria-hidden="true">
            <i style={{ width: (totalCards ? Math.min(100, 100 * ownedUnique / totalCards) : 0) + "%" }} />
          </div>
        </div>
      </div>
    </header>
    <div className={styles.wrap}>
      {notice}
      <nav className={styles.tabs} aria-label="Explorer les Buddies">
        <button type="button" data-album-tab="book" aria-pressed={!index} onClick={() => setIndex(false)}><BookMarked aria-hidden="true" />Classeur</button>
        <button type="button" data-album-tab="index" aria-pressed={index} onClick={() => showIndex("all")}><Search aria-hidden="true" />Index A–Z</button>
        <button type="button" data-album-tab="stories" aria-haspopup="dialog" disabled={!slots.length} onClick={readStories}><BookOpen aria-hidden="true" />Histoires</button>
      </nav>
      {index ? <>
        <label className={styles.search}>
          <Search size={20} aria-hidden="true" />
          <input type="search" enterKeyHint="search" aria-label="Chercher dans les fiches" placeholder="Variété, origine, arôme…" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <div className={styles.filters}>
          {filters.map(([id, name, count]) => <button key={id} type="button" data-album-filter={id} aria-pressed={filter === id}
            onClick={() => setFilter(id)}>{name} · {count}</button>)}
        </div>
        <div className={styles.indexHeading}>
          <h2>{filter === "missing" ? "Cartes manquantes" : filter === "dupes" ? "Mes doubles" : "Les Buddies"}</h2>
          <span role="status">{results.length} fiche{results.length > 1 ? "s" : ""}</span>
        </div>
        {results.length ? <div className={styles.entries}>
          {results.map(slot => <button type="button" key={slot.cardDefinitionId} data-album-entry={slot.code}
            className={styles.entry} onClick={() => setReading(slot.code)} aria-haspopup="dialog">
            <AlbumMiniCard slot={slot} showCount={false} />
            <span className={styles.entryText}>
              <small>N° {String(slot.cardNumber).padStart(2, "0")}{slot.ownedCount > 1 && " · ×" + slot.ownedCount}</small>
              <strong>{slot.name}</strong>
              <span>{slot.isOwned ? rarityLabels[slot.rarity] : "Manquante"}</span>
            </span>
          </button>)}
        </div> : <div className={styles.empty}>
          <p>{query ? "Aucune fiche ne correspond à ta recherche." : filter === "missing" ? "Tu as toutes les cartes de cette collection." : "Aucune carte dans cette sélection."}</p>
          <button type="button" onClick={() => showIndex("all")}>Voir toutes les fiches</button>
        </div>}
      </> : <>
        <div className={styles.heading}>
          <h2><button type="button" data-album-collections aria-haspopup="dialog" onClick={() => setChoosing(true)}>
            Les Buddies <ChevronDown size={19} aria-hidden="true" />
          </button></h2>
          {missing > 0 ? <button type="button" data-album-missing onClick={() => showIndex("missing")}>
            <strong>{missing}</strong> manquante{missing > 1 ? "s" : ""}<ArrowRight size={18} aria-hidden="true" />
          </button> : totalCards > 0 && <span>Collection complète</span>}
        </div>
        {slots.length ? <AlbumBinder pages={album.pages} requestedPage={requestedPage} onPageChange={onPageChange}
          onRead={slot => setReading(slot.code)} onClaim={onClaim} onPioneers={onPioneers} storageKey={storageKey} />
          : <p className={styles.empty}>Le catalogue des Buddies est momentanément indisponible.</p>}
      </>}
      {welcome}
      <div className={styles.extras}>
        <button type="button" data-album-mode-button="boosters" onClick={() => onNavigate("boosters")}>
          <Image src="/app/lottery/sealed-booster-pack-sylvain-v3.webp" alt="" width={28} height={40} sizes="28px" />
          {packs === null ? "Packs indisponibles" : <>{packs.toLocaleString("fr-FR")} booster{packs !== 1 ? "s" : ""} <ArrowRight aria-hidden="true" /></>}
        </button>
        <button type="button" data-album-mode-button="rewards" onClick={() => onNavigate("rewards")}>
          <Gift aria-hidden="true" />Récompenses{claimablePages > 0 && <strong aria-label={claimablePages + " à récupérer"}>{claimablePages}</strong>}
        </button>
      </div>
      <div className={styles.ledger}>
        <strong data-album-points>{points === null ? "Points indisponibles" : points.toLocaleString("fr-FR") + (points === 1 ? " point" : " points")}</strong>
        <button type="button" aria-haspopup="dialog" onClick={() => setChoosing(true)}>Autres collections <ChevronDown size={16} aria-hidden="true" /></button>
      </div>
      <Link data-album-return href="/arene" className={styles.arena}>
        <Sprout size={34} aria-hidden="true" /><span><b>Kanab Quest</b>Cultive tes Buddies dans l’Arène</span><ArrowRight size={20} aria-hidden="true" />
      </Link>
    </div>
    {choosing && <AppDialog open title="Mes collections" onClose={() => setChoosing(false)}>
      <CollectionChoices onPlacard={onPlacard} onPioneers={onPioneers} onBook={() => setIndex(false)} />
    </AppDialog>}
    {active && <CardDetailModal slot={active} slots={slots} sequence={index && results.length ? results : slots}
      returnLabel={index ? "Index A–Z" : "Classeur"} onRead={remember} onClose={() => setReading(null)} />}
  </div>;
}
