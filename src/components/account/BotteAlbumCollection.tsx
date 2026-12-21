"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import Link from "@/components/navigation/NavigationLink";
import { Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getKqCardArtwork } from "@/lib/kanab-quest-artwork";
import { KQ_ACTIVE_CARDS as KQ_CARDS, type KqSupportCard } from "@/lib/kanab-quest-game";
import { getKqCardRole, getKqCardRarityLabel, KQ_CARD_RARITY_LABELS } from "@/lib/kanab-quest-card-guide";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import albumStyles from "@/components/lottery/AlbumExperience.module.css";

const KqBotteCardDetail = dynamic(() => import("@/components/placard/KqBotteCollection").then((module) => module.KqBotteCardDetail), { ssr: false });

type BotteSnapshot = {
  collection?: { cards?: Array<{ code: string; ownedCopies: number }> };
  heritage?: {
    collectionActive?: boolean;
    cards?: Array<{
      code: string; name: string; description: string; imageUrl?: string;
      ownedCopies: number; isActive: boolean; producerName?: string;
    }>;
    fragmentBalance?: number;
  } | null;
};

type HeritageCard = NonNullable<NonNullable<BotteSnapshot["heritage"]>["cards"]>[number];

type DisplayCard = {
  code: string;
  name: string;
  rarity?: string;
  description: string;
  imageUrl?: string;
  producerName?: string;
};

function CollectionCard({
  card,
  copies,
  permanent,
  onInspect,
}: {
  card: DisplayCard;
  copies: number;
  permanent: boolean;
  onInspect?: () => void;
}) {
  const artwork = card.imageUrl || getKqCardArtwork(card.code);
  const discovered = copies > 0;
  const support = !permanent ? KQ_CARDS.find((item) => item.code === card.code) : undefined;
  const role = support ? getKqCardRole(support) : null;

  return (
    <article
      data-rarity={card.rarity}
      style={role ? { borderColor: role.color } : undefined}
      className={`min-w-0 overflow-hidden border-2 border-ink shadow-[4px_4px_0_#1a1a1a] ${
        discovered ? "bg-white" : "bg-[#ddd8ce]"
      }`}
    >
      <div className="relative aspect-[2/3] overflow-hidden border-b-2 border-ink bg-[#c9c4b9]">
        {artwork ? (
          <Image
            src={artwork}
            alt={`Carte ${card.name}`}
            fill
            sizes="(max-width: 639px) 44vw, (max-width: 1023px) 28vw, 210px"
            className={`object-cover ${discovered ? "" : "grayscale-[45%] opacity-80"}`}
          />
        ) : null}
        {onInspect ? <button type="button" onClick={onInspect} aria-label={`Agrandir ${card.name}`} aria-haspopup="dialog" className="absolute inset-0 cursor-zoom-in bg-transparent focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-yellow" /> : null}
      </div>
      <div className="p-3">
        <span className="block text-[10px] font-black uppercase tracking-[0.12em] text-green" style={role ? { background: role.color, color: "#103b2e", padding: "5px 7px" } : undefined}>
          {permanent ? card.producerName || "Héritage permanent" : role?.label ?? "Botte du Chanvrier · consommable"}
        </span>
        <h3 className="mt-1 font-display text-lg uppercase leading-none text-ink">{card.name}</h3>
        {!permanent && card.rarity ? <small className={`mt-2 block text-xs font-bold ${card.rarity === "epic" ? "text-purple-800" : "text-green"}`}>{getKqCardRarityLabel(card.rarity)}{support ? ` · ${support.xpCost} XP` : ""}</small> : null}
        <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-charcoal">{card.description}</p>
        <strong className="mt-3 block text-xs text-ink">
          {discovered ? `Dans ton album · ×${copies}` : "À découvrir"}
        </strong>
      </div>
    </article>
  );
}

function HeritageCraftModal({
  cards,
  fragmentBalance,
  craftingCode,
  notice,
  onCraft,
  onClose,
}: {
  cards: HeritageCard[];
  fragmentBalance: number;
  craftingCode: string | null;
  notice: string;
  onCraft: (card: HeritageCard) => void;
  onClose: () => void;
}) {
  useBodyScrollLock(true);

  return (
    <div className="fixed inset-0 z-[220] overflow-y-auto bg-[#10201be8] p-3 sm:p-6" role="presentation" onClick={onClose}>
      <section className="mx-auto my-3 w-full max-w-3xl border-2 border-ink bg-cream shadow-[7px_7px_0_#f4bc3c]" role="dialog" aria-modal="true" aria-labelledby="heritage-craft-title" onClick={(event) => event.stopPropagation()}>
        <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b-2 border-ink bg-[#dcebdd] p-4 sm:p-5">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-green">Atelier Héritage · 5 fragments</p>
            <h2 className="font-display text-2xl uppercase leading-none text-ink sm:text-3xl" id="heritage-craft-title">Choisis une carte manquante</h2>
            <p className="mt-2 text-sm text-charcoal">Solde disponible : <strong>{fragmentBalance} fragments</strong></p>
          </div>
          <button data-ui-account="fill-ffffff" data-ui-shape="control" className="grid size-11 shrink-0 place-items-center border-2 border-ink bg-white" type="button" onClick={onClose} aria-label="Fermer l’atelier Héritage"><X aria-hidden="true" /></button>
        </header>

        <div className="p-4 sm:p-5">
          {notice ? <p data-ui-account="fill-ffffff" data-ui-shape="panel" className="mb-4 border-2 border-ink bg-white p-3 text-sm font-bold" role="status">{notice}</p> : null}
          {cards.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {cards.map((card) => {
                const artwork = card.imageUrl || getKqCardArtwork(card.code);
                const busy = craftingCode === card.code;
                return (
                  <button data-ui-account="fill-ffffff" data-ui-shape="control" className="grid min-h-32 grid-cols-[82px_1fr] gap-3 border-2 border-ink bg-white p-3 text-left shadow-[3px_3px_0_#1a1a1a] disabled:cursor-wait disabled:opacity-60" type="button" key={card.code} disabled={craftingCode !== null || fragmentBalance < 5} onClick={() => onCraft(card)}>
                    <span className="relative block aspect-[2/3] overflow-hidden border-2 border-ink bg-[#d7d1c5]">
                      {artwork ? <Image src={artwork} alt="" fill sizes="82px" className="object-cover" /> : null}
                    </span>
                    <span className="min-w-0 self-center">
                      <small className="block truncate font-black uppercase tracking-wider text-green">{card.producerName || "Producteur"}</small>
                      <strong className="mt-1 block font-display text-lg uppercase leading-none text-ink">{card.name}</strong>
                      <span className="mt-2 block text-xs leading-relaxed text-charcoal">{card.description}</span>
                      <b className="mt-3 inline-flex items-center gap-1 border-2 border-ink bg-[#f4bc3c] px-2 py-1 text-xs uppercase text-ink"><Sparkles size={13} aria-hidden="true" />{busy ? "Fabrication…" : "Fabriquer · 5 fragments"}</b>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p data-ui-account="fill-ffffff" data-ui-shape="panel" className="border-2 border-ink bg-white p-5 text-center text-sm font-bold">Tu possèdes déjà tous les Héritages producteurs actuellement disponibles.</p>
          )}
        </div>
      </section>
    </div>
  );
}

export function BotteAlbumCollection({ isAuthenticated, gameOpen }: { isAuthenticated: boolean; gameOpen: boolean }) {
  const [selectedCard, setSelectedCard] = useState<KqSupportCard | null>(null);
  const [rarity, setRarity] = useState("all");
  const [snapshot, setSnapshot] = useState<BotteSnapshot | null>(null);
  const [loading, setLoading] = useState(isAuthenticated);
  const [error, setError] = useState<string | null>(null);
  const [craftOpen, setCraftOpen] = useState(false);
  const [craftingCode, setCraftingCode] = useState<string | null>(null);
  const [craftNotice, setCraftNotice] = useState("");

  useEffect(() => {
    if (!isAuthenticated) return;

    const controller = new AbortController();
    fetch("/api/arena/placard/bootstrap", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as BotteSnapshot & { error?: string };
        if (!response.ok) throw new Error(body?.error ?? "Collection Botte du Chanvrier indisponible.");
        setSnapshot(body);
      })
      .catch((fetchError) => {
        if (fetchError instanceof DOMException && fetchError.name === "AbortError") return;
        setError(fetchError instanceof Error ? fetchError.message : "Collection Botte du Chanvrier indisponible.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [isAuthenticated]);

  const supportCopies = useMemo(
    () => new Map((snapshot?.collection?.cards ?? []).map((card) => [card.code, Number(card.ownedCopies)])),
    [snapshot],
  );
  const heritageCopies = useMemo(
    () => new Map((snapshot?.heritage?.cards ?? []).map((card) => [card.code, Number(card.ownedCopies)])),
    [snapshot],
  );
  const supportOwned = KQ_CARDS.filter((card) => (supportCopies.get(card.code) ?? 0) > 0).length;
  const heritageCards = (snapshot?.heritage?.cards ?? []).filter((card) => card.isActive || card.ownedCopies > 0);
  const heritageOwned = heritageCards.filter((card) => card.ownedCopies > 0).length;
  const craftableHeritages = heritageCards.filter((card) => card.isActive && card.ownedCopies <= 0);
  const fragmentBalance = Number(snapshot?.heritage?.fragmentBalance ?? 0);
  const canOpenCraft = snapshot?.heritage?.collectionActive === true && craftableHeritages.length > 0 && fragmentBalance >= 5;

  async function craftHeritage(card: HeritageCard) {
    if (craftingCode || fragmentBalance < 5 || !card.isActive || card.ownedCopies > 0) return;
    setCraftingCode(card.code);
    setCraftNotice("");
    try {
      const response = await fetch("/api/arena/placard/heritage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cardCode: card.code }),
      });
      const body = await response.json().catch(() => null) as {
        fragmentBalance?: number;
        draw?: { cardCode?: string } | null;
        error?: string;
      } | null;
      if (!response.ok) throw new Error(body?.error || "Fabrication impossible.");
      const craftedCode = body?.draw?.cardCode || card.code;
      setSnapshot((current) => current?.heritage ? {
        ...current,
        heritage: {
          ...current.heritage,
          fragmentBalance: Number(body?.fragmentBalance ?? Math.max(0, fragmentBalance - 5)),
          cards: (current.heritage.cards ?? []).map((candidate) => candidate.code === craftedCode
            ? { ...candidate, ownedCopies: Math.max(1, candidate.ownedCopies) }
            : candidate),
        },
      } : current);
      setCraftNotice(`${card.name} rejoint ton album.`);
    } catch (craftError) {
      setCraftNotice(craftError instanceof Error ? craftError.message : "Fabrication impossible.");
    } finally {
      setCraftingCode(null);
    }
  }

  return (
    <div className={albumStyles.gameCollection}>
      <header className={albumStyles.gameCollectionHeader}>
        <h2 className="font-display text-3xl uppercase leading-none text-ink sm:text-5xl">
          Botte du Chanvrier
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-charcoal">
          En culture, jouer une Botte consomme un exemplaire. Les Héritages sont réutilisables.
          En duel, tu gardes toutes les cartes de ton album de l’Arène.
        </p>
        {isAuthenticated && gameOpen ? <Link
          href="/kanab-quest/bottes-v10/index.html?vue=album"
          prefetch={false}
          className="mt-3 inline-flex min-h-12 items-center justify-center border-2 border-ink bg-green px-5 text-sm font-black uppercase text-white shadow-[4px_4px_0_#1a1a1a]"
        >Album de l’Arène</Link> : null}
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Progression Botte du Chanvrier">
        <div data-ui-account="fill-ffffff" data-ui-shape="panel" className="border-2 border-ink bg-white p-3 shadow-[3px_3px_0_#1a1a1a]">
          <strong className="font-display text-2xl text-ink">{supportOwned}/{KQ_CARDS.length}</strong>
          <span className="block text-xs text-charcoal">Cartes de culture en stock</span>
        </div>
        <div data-ui-account="fill-ffffff" data-ui-shape="panel" className="border-2 border-ink bg-white p-3 shadow-[3px_3px_0_#1a1a1a]">
          <strong className="font-display text-2xl text-ink">{heritageOwned}/{heritageCards.filter((card) => card.isActive).length}</strong>
          <span className="block text-xs text-charcoal">Héritages découverts</span>
        </div>
        <div data-ui-account="fill-ffffff" data-ui-shape="panel" className="col-span-2 border-2 border-ink bg-white p-3 shadow-[3px_3px_0_#1a1a1a] sm:col-span-1">
          <strong className="font-display text-2xl text-ink">{fragmentBalance}</strong>
          <span className="block text-xs text-charcoal">Fragments Héritage</span>
          <button data-ui-account="craft-action" data-ui-shape="control" className="mt-2 min-h-10 w-full border-2 border-ink bg-[#f4bc3c] px-2 text-xs font-black uppercase text-ink disabled:cursor-not-allowed disabled:bg-[#ddd8ce] disabled:text-charcoal" type="button" disabled={!canOpenCraft} onClick={() => { setCraftNotice(""); setCraftOpen(true); }}>
            {craftableHeritages.length === 0 && snapshot?.heritage?.collectionActive
              ? "Collection complète"
              : fragmentBalance < 5
                ? `${Math.max(0, 5 - fragmentBalance)} fragment(s) manquant(s)`
                : "Fabriquer une carte"}
          </button>
        </div>
      </section>

      {loading ? (
        <div data-ui-account="fill-ffffff" data-ui-shape="panel" className="border-2 border-ink bg-white p-5 text-sm font-bold">Chargement de tes cartes…</div>
      ) : null}
      {error ? (
        <div data-ui-account="fill-fef2f2" data-ui-shape="panel" className="border-2 border-red-700 bg-red-50 p-5 text-sm font-bold text-red-800">{error}</div>
      ) : null}

      <section>
        <div className="mb-4">
          <p className="text-xs font-black uppercase tracking-[0.14em] text-green">{KQ_CARDS.length} cartes à collectionner</p>
          <h2 className="font-display text-2xl uppercase text-ink">Cartes Botte du Chanvrier</h2>
          <p className="text-sm text-charcoal">Gestes, équipements ponctuels et coups de chance pour répondre aux incidents. Retrouve les intrants et les auxiliaires dans la réserve de l’entrepôt.</p>
          <p className="mt-1 text-xs text-charcoal">Clique sur une carte pour l’agrandir et lire ses détails.</p>
          <label className="mt-3 flex items-center gap-3 text-sm font-bold text-ink">Rareté<select aria-label="Filtrer les cartes Botte par rareté" value={rarity} onChange={event => setRarity(event.target.value)} className="min-h-11 border-2 border-ink bg-white p-2"><option value="all">Toutes les raretés</option>{Object.entries(KQ_CARD_RARITY_LABELS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {KQ_CARDS.filter(card => rarity === "all" || card.rarity === rarity).map((card) => (
            <CollectionCard key={card.code} card={card} copies={supportCopies.get(card.code) ?? 0} permanent={false} onInspect={() => setSelectedCard(card)} />
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4">
          <p className="text-xs font-black uppercase tracking-[0.14em] text-[#9a6500]">Une carte par producteur présent</p>
          <h2 className="font-display text-2xl uppercase text-ink">Héritages de concours</h2>
          <p className="text-sm text-charcoal">Des avantages permanents réutilisables : ces cartes ne brûlent pas.</p>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {heritageCards.map((card) => (
            <CollectionCard key={card.code} card={card} copies={heritageCopies.get(card.code) ?? 0} permanent />
          ))}
        </div>
      </section>

      <Link
        href={gameOpen ? "/arene/placard" : "/arene"}
        className="inline-flex min-h-12 items-center justify-center border-2 border-ink bg-green px-5 text-sm font-black uppercase text-white shadow-[4px_4px_0_#1a1a1a]"
      >
        {gameOpen ? "Jouer à Kanab Quest" : "Voir l’Arène"}
      </Link>
      {craftOpen ? <HeritageCraftModal cards={craftableHeritages} fragmentBalance={fragmentBalance} craftingCode={craftingCode} notice={craftNotice} onCraft={(card) => void craftHeritage(card)} onClose={() => { if (!craftingCode) setCraftOpen(false); }} /> : null}
      {selectedCard ? <KqBotteCardDetail card={selectedCard} copies={snapshot?.collection ? supportCopies.get(selectedCard.code) ?? 0 : null} onClose={() => setSelectedCard(null)} /> : null}
    </div>
  );
}
