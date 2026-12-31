"use client";

import { useKqLanguage } from "@/components/placard/KqLanguage";
import { KqGameLoading } from "./KqGameLoading";
import Image from "next/image";
import Link from "@/components/navigation/NavigationLink";
import { BookOpen, Check, Leaf, Search, ShoppingBag, X, ZoomIn } from "lucide-react";
import { createPortal } from "react-dom";
import { navigateAfterOverlays } from "@/lib/overlay-history";
import { navigateWithDraftGuard } from "@/lib/navigation-guard";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { KQ_ACTIVE_CARDS as KQ_CARDS, type KqSupportCard } from "@/lib/kanab-quest-game";
import { duelCardGuide } from "@/lib/kq-duel-card-guide";
import { getKqCardArtwork } from "@/lib/kanab-quest-artwork";
import { getKqCardGuide, getKqCardRole, KQ_CARD_ROLES, KQ_CARD_RARITY_LABELS } from "@/lib/kanab-quest-card-guide";
import { useKqCollectionDialog as useCardDialog, clickedCollectionBackdrop as clickedBackdrop } from "./KqCollectionDialog";
import { KqBuddiesCollection } from "./KqBuddiesCollection";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { KqChapterHeading } from "./KqChapterHeading";
import { KqProgressMeter } from "./KqVisuals";
import { KqAlbumSearch, KqAlbumSummary } from "./KqAlbumTools";
import retro from "../contest/ArenaRetro.module.css";
import styles from "./KqBotteCollection.module.css";
import mobile from "./KqMobileLayout.module.css";

const RARITIES = KQ_CARD_RARITY_LABELS;
type Ownership = "all" | "owned" | "missing";

export function KqBotteCardDetail({ card, copies, onClose, fromCollection = false }: { fromCollection?: boolean; card: KqSupportCard; copies: number | null; onClose: () => void }) {
  const dialog = useCardDialog(onClose);
  const duel = fromCollection ? duelCardGuide.get(card.code) : undefined;
  const guide = getKqCardGuide(card), role = getKqCardRole(card);
  const artwork = getKqCardArtwork(card.code);
  const cultureFacts = <>
    <section className={styles.effect}><h3>{fromCollection ? "Effet historique en culture" : "Ce qu’elle t’apporte"}</h3><p>{guide.benefit}</p></section>
    <dl className={styles.facts}><div><dt>Rareté</dt><dd>{RARITIES[card.rarity]}</dd></div><div><dt>Coût</dt><dd>{card.xpCost} XP</dd></div><div><dt>Quand la jouer</dt><dd>{guide.timing}</dd></div><div><dt>Situations</dt><dd>{guide.scope}</dd></div></dl>
    {guide.examples.length ? <section className={styles.examples}><h3>Elle répond à ces problèmes</h3><ul>{guide.examples.map(name => <li key={name}>{name}</li>)}</ul></section> : null}
    <section className={styles.limit}><h3>Sa limite</h3><p>{guide.risk}</p></section>
    {card.rarity === "epic" ? <p className={styles.epicLimit}>Une seule carte épique peut être jouée par culture.</p> : null}
    <p className={styles.consumable}>{fromCollection ? "Dans les anciennes cultures avec Bottes, chaque carte jouée consomme un exemplaire." : "En culture, jouer une carte consomme un exemplaire."}</p>
  </>;
  if (typeof document === "undefined") return null;
  return createPortal(<dialog ref={dialog} className={`${styles.detailDialog} ${mobile.scope}`} data-tutorial-card-detail data-village-card={fromCollection || undefined} aria-labelledby="botte-detail-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onKeyDown={(event) => { if (event.key === "Escape") event.stopPropagation(); }} onClick={(event) => { if (clickedBackdrop(event)) onClose(); }} style={{ "--card-role": role.color } as CSSProperties}>
    <button type="button" className={styles.close} onClick={onClose} aria-label="Fermer la carte agrandie"><X aria-hidden="true" /></button>
    <div data-farm-guide-host />
    <div className={styles.detailLayout}>
      <div className={styles.enlargedCard}>{artwork ? <Image src={artwork} alt={`Carte ${card.name} agrandie`} width={1024} height={1536} sizes="(max-width: 700px) 85vw, 480px" priority /> : null}</div>
      <section className={styles.detailCopy}>
        <span className={styles.role}>{role.label}</span>
        <h2 id="botte-detail-title">{card.name}</h2>
        <p className={styles.detailStock}>{fromCollection && <strong>Stock de culture · </strong>}{copies === null ? "Stock indisponible" : copies > 0 ? `${copies} exemplaire${copies > 1 ? "s" : ""} en stock` : fromCollection ? "Aucun exemplaire en stock" : "Cette carte te manque"}</p>
        {fromCollection ? <>
          <section className={styles.duel} data-duel-effect={duel ? card.code : undefined}>
            <h3>Arène · {duel ? `${duel.stage} · 1 jeton` : "Non jouable en duel"}</h3>
            {duel ? <><p>{duel.effect}</p><small>Jouable même hors album de duel. Ton stock reste intact.</small></> : <p>Cette Botte n’est pas parmi les 24 jouables à l’Arène.</p>}
            {duel && <button className={styles.cardConnection} type="button" onClick={()=>navigateWithDraftGuard(()=>navigateAfterOverlays(()=>window.location.assign("/kanab-quest/arene-v9/index.html?vue=cartes")))}>Mon jeu de duel <span aria-hidden="true">→</span></button>}
          </section>
          <section className={styles.cultureUse} data-card-culture-usage>
            <h3>Culture · stock consommable historique</h3>
            <p>Les nouveaux semis en zone se font sans Botte.</p>
            <details><summary>Anciennes cultures avec Bottes</summary>{cultureFacts}</details>
          </section>
        </> : cultureFacts}
        <button type="button" className={styles.return} onClick={onClose}>Revenir aux cartes</button>
      </section>
    </div>
  </dialog>, document.body);
}

export type KqCollectionKind = "botte" | "buddies";

export function KqBotteCollection({ onClose, onOpenShop, initialSection = "botte", embedded = false, initialBuddyCode, onSectionChange, onLearnWithBuddy, onCloseBuddy }: { onClose: () => void; onOpenShop?: (collection?: KqCollectionKind) => void; initialSection?: KqCollectionKind; embedded?: boolean; initialBuddyCode?: string; onSectionChange?: (section: KqCollectionKind) => void; onLearnWithBuddy?: (buddyCode: string, moduleId: string, passageId?: string) => void; onCloseBuddy?: () => void }) {
  const api = useKqTutorialApi();
  const dialog = useCardDialog(onClose, !embedded);
  const [localAlbum, setAlbum] = useState<KqCollectionKind>(initialSection);
  const album = onSectionChange ? initialSection : localAlbum;
  const selectAlbum = (section: KqCollectionKind) => { setAlbum(section); onSectionChange?.(section); };
  const request = useRef<AbortController | null>(null);
  const [inventory, setInventory] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { t } = useKqLanguage();
  const [query, setQuery] = useState("");
  const [ownership, setOwnership] = useState<Ownership>("owned");
  const [utility, setUtility] = useState("all");
  const [rarity, setRarity] = useState("all");
  const [selected, setSelected] = useState<KqSupportCard | null>(null);
  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setLoading(true); setError("");
    try {
      const response = await api.request("/api/arena/placard/collection", { cache: "no-store", signal: controller.signal });
      const payload = await response.json() as { error?: string; collection?: { cards?: Array<{ code: string; ownedCopies: number }> } };
      if (!response.ok) throw new Error(response.status === 401 ? "Connecte-toi pour retrouver ta collection Botte du Chanvrier." : payload.error || "Impossible de charger ta collection.");
      if (!Array.isArray(payload.collection?.cards)) throw new Error("Les informations de ta collection sont indisponibles.");
      if (payload.collection.cards.some(card => !Number.isSafeInteger(card.ownedCopies) || card.ownedCopies < 0)) {
        throw new Error("Le stock de ton album est indisponible. Réessaie pour retrouver tes quantités.");
      }
      const counts = Object.fromEntries(payload.collection.cards.map(card => [card.code, card.ownedCopies]));
      if (!controller.signal.aborted) setInventory(counts);
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Collection indisponible.");
    } finally { if (!controller.signal.aborted) setLoading(false); }
  }, [api]);
  useEffect(() => {
    if (album !== "botte") return;
    void refresh();
    const updated = () => { void refresh(); };
    const unsubscribe = api.subscribe(["kq:collection-updated"], updated);
    return () => { request.current?.abort(); unsubscribe(); };
  }, [api, refresh, album]);

  const owned = KQ_CARDS.filter((card) => (inventory?.[card.code] ?? 0) > 0).length;
  const copies = KQ_CARDS.reduce((total, card) => total + (inventory?.[card.code] ?? 0), 0);
  const normalized = query.trim().toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const visible = KQ_CARDS.filter((card) => {
    const count = inventory?.[card.code] ?? 0, role = getKqCardRole(card);
    const guide = getKqCardGuide(card);
    const search = `${[card.name, role.label, guide.scope, ...guide.examples, RARITIES[card.rarity]].map(t).join(" ")} ${card.name} ${card.code} ${role.label} ${guide.scope} ${guide.examples.join(" ")} ${RARITIES[card.rarity]}`.toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return (ownership === "all" || (ownership === "owned" ? count > 0 : count === 0)) && (utility === "all" || role.key === utility) && (rarity === "all" || rarity === card.rarity) && (!normalized || search.includes(normalized));
  });
  if (typeof document === "undefined") return null;
  const inVillage = embedded && !api.isTutorial;
  const ownershipFilters = <nav data-kq-palette="choices" aria-label="Afficher les cartes">
    <button type="button" aria-pressed={ownership === "owned"} disabled={!inventory} onClick={() => setOwnership("owned")}>
      {inVillage ? "En stock" : <>Mes cartes <b>{inventory ? owned : "…"}</b></>}
    </button>
    <button type="button" aria-pressed={ownership === "all"} onClick={() => setOwnership("all")}>
      {inVillage ? "Toutes" : <>Album complet <b>{KQ_CARDS.length}</b></>}
    </button>
    <button type="button" aria-pressed={ownership === "missing"} disabled={!inventory} onClick={() => setOwnership("missing")}>
      {inVillage ? "À trouver" : <>Manquantes <b>{inventory ? KQ_CARDS.length - owned : "…"}</b></>}
    </button>
  </nav>;
  const content = <>
      <div className={styles.albumLayout}>
        {!embedded ? <KqChapterHeading title="Collection" titleId="botte-collection-title" compact actions={<button type="button" className={styles.close} onClick={onClose} aria-label="Fermer la collection"><X aria-hidden="true" /></button>} /> : null}
        <div data-farm-guide-host />
        <div className={inVillage ? styles.albumBar : undefined}>
        <div className={styles.albumTabs} role="tablist" data-kq-palette="choices" aria-label="Choisir une collection">
          {(["botte", "buddies"] as const).map(kind => <button key={kind} className={retro.sectionSign} type="button" role="tab" id={`collection-tab-${kind}`} data-collection-tab={kind} data-cards-tab={inVillage && album === kind ? "collection" : undefined} aria-current={inVillage && album === kind ? "page" : undefined} aria-selected={album === kind} aria-controls={`collection-panel-${kind}`} tabIndex={album === kind ? 0 : -1} onClick={() => selectAlbum(kind)} onKeyDown={event => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === "Home" ? "botte" : event.key === "End" ? "buddies" : kind === "botte" ? "buddies" : "botte";
            selectAlbum(next);
            event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[data-collection-tab="${next}"]`)?.focus();
          }}>{inVillage ? null : kind === "botte" ? <BookOpen size={18} aria-hidden="true" /> : <Leaf size={18} aria-hidden="true" />}{kind === "botte" ? api.isTutorial ? "Botte du Chanvrier" : inVillage ? "Bottes" : "Cartes de culture" : "Buddies"}</button>)}
        </div>
        {inVillage && onOpenShop && <button className={styles.shopLink} data-cards-tab="packs" type="button" onClick={() => onOpenShop(album)}>Packs</button>}
        </div>
        <div className={styles.albumPanel} hidden={album !== "botte"} role="tabpanel" id="collection-panel-botte" aria-labelledby="collection-tab-botte" data-collection-panel="botte"
          data-sylvain-target="cards" data-sylvain-seen={!api.isTutorial && inventory && !loading && !error ? "cards" : undefined} tabIndex={-1}>
        {inVillage ? <div className={styles.stock}>
          <div className={styles.copies}>
            {inventory ? <>
              <KqProgressMeter label="Bottes de culture" value={owned} max={KQ_CARDS.length} />
              <span>{copies} exemplaire{copies > 1 ? "s" : ""} en stock</span>
            </> : <span>{loading ? "Lecture du stock…" : "Stock indisponible"}</span>}
          </div>
          <Link href="/kanab-quest/bottes-v10/index.html?origine=maison&vue=album&retour=collection" prefetch={false} className={styles.duelAlbum}>
            Album de duel · réutilisable <span aria-hidden="true">→</span>
          </Link>
        </div> : <>{!api.isTutorial ? <div className={styles.footer}>
          <span>Stock des anciennes cultures avec Bottes · consommable à l’usage.</span>
          <Link href="/kanab-quest/bottes-v10/index.html?origine=maison&vue=album&retour=collection" prefetch={false} className={styles.shopLink}>
            <BookOpen size={18} aria-hidden="true" /><span>Cartes de l’Arène <small>Réutilisables en duel</small></span>
          </Link>
        </div> : null}
        <KqAlbumSummary label={api.isTutorial ? "Cartes différentes en stock" : "Cartes de culture en stock"} owned={inventory ? owned : null} total={KQ_CARDS.length} quantity={inventory ? copies : null} quantityLabel="Exemplaires disponibles" /></>}
        <div className={styles.filters}>
          {!inVillage && ownershipFilters}
          <KqAlbumSearch label={inVillage ? (ownership === "owned" ? "En stock" : ownership === "all" ? "Toutes" : "À trouver") + " · Filtrer" : undefined}
            active={Boolean(query.trim()) || utility !== "all" || rarity !== "all" || (inVillage && ownership !== "owned")} matches={inventory ? visible.length : null}>
            {inVillage && ownershipFilters}
            <label className={styles.search}><Search size={17} aria-hidden /><input type="search" aria-label="Rechercher une carte" placeholder="Nom, situation…" value={query} onChange={event => setQuery(event.target.value)} /></label>
            <label className={styles.utility}><span>Utilité</span><select aria-label="Filtrer par utilité" value={utility} onChange={event => setUtility(event.target.value)}><option value="all">Toutes les utilités</option>{Object.entries(KQ_CARD_ROLES).map(([key, role]) => <option key={key} value={key}>{role.label}</option>)}</select></label>
            <label className={styles.utility}><span>Rareté</span><select aria-label="Filtrer par rareté" value={rarity} onChange={event => setRarity(event.target.value)}><option value="all">Toutes les raretés</option>{Object.entries(RARITIES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
          </KqAlbumSearch>
        </div>
        <div className={styles.cardsArea} aria-busy={loading}>
          {loading ? (inventory ? <p role="status" className={styles.notice}>Actualisation de tes cartes…</p> : <KqGameLoading className={styles.notice}>Ouverture de ton album…</KqGameLoading>) : null}
          {error ? <div role="alert" className={styles.error}><p>{error}{inventory ? " Dernières quantités connues, non actualisées." : ""}</p><button type="button" onClick={() => void refresh()}>Réessayer</button></div> : null}
          {inventory ? <><div className={styles.grid}>{visible.map((card) => {
            const count = inventory[card.code] ?? 0, role = getKqCardRole(card), artwork = getKqCardArtwork(card.code);
            return <button type="button" key={card.code} className={styles.card} data-owned={count > 0} data-rarity={card.rarity} data-card-code={card.code} style={{ "--card-role": role.color } as CSSProperties} onClick={() => setSelected(card)} aria-label={`Voir ${card.name}, ${RARITIES[card.rarity]} : ${count > 0 ? `${count} exemplaire(s)` : "manquante"}`} aria-haspopup="dialog">
              <span className={styles.thumbnail}>{artwork ? <Image src={artwork} alt="" width={1024} height={1536} sizes="(max-width: 480px) 42vw, (max-width: 800px) 28vw, 210px" /> : null}</span>
              <span className={styles.cardInfo}><strong>{card.name}</strong><span className={styles.rarity} data-rarity={card.rarity}>{RARITIES[card.rarity]}</span><small>{role.label} · {card.xpCost} XP</small><b>{count > 0 ? <><Check size={14} aria-hidden="true" /> ×{count} en stock</> : "À trouver"}<ZoomIn size={15} aria-hidden="true" /></b></span>
            </button>;
          })}</div>{visible.length === 0 ? <p className={styles.empty}>{ownership === "owned" && owned === 0 ? "Ton stock est vide. Tu peux gagner des cartes avec les missions." : ownership === "missing" && owned === KQ_CARDS.length ? "Tu possèdes toutes les cartes Botte du Chanvrier !" : "Aucune carte ne correspond à ces filtres."}<button type="button" onClick={() => { setOwnership("all"); setUtility("all"); setRarity("all"); setQuery(""); }}>Voir l’album complet</button></p> : null}</> : null}
        </div>
        {!inVillage && <footer className={styles.footer}>{api.isTutorial ? <span>Une carte jouée consomme un exemplaire. Les cartes conservées restent dans ta collection.</span> : null}{onOpenShop ? <button type="button" className={styles.shopLink} onClick={() => onOpenShop("botte")}><ShoppingBag size={18} aria-hidden="true" /><span>{api.isTutorial ? "La Boutique" : "Packs de l’Arène"} <small>{api.isTutorial ? "Packs et nouvelles cartes" : "Capitainerie"}</small></span></button> : null}</footer>}
        </div>
        <KqBuddiesCollection active={album === "buddies"} initialBuddyCode={initialBuddyCode} onLearnWithBuddy={onLearnWithBuddy} onCloseBuddy={onCloseBuddy} onOpenShop={onOpenShop && !inVillage ? () => onOpenShop("buddies") : undefined} />
      </div>
    {selected ? <KqBotteCardDetail fromCollection={inVillage} card={selected} copies={inventory ? inventory[selected.code] ?? 0 : null} onClose={() => setSelected(null)} /> : null}
  </>;
  if (embedded) return <section className={`${styles.embeddedCollection} ${mobile.scope}`} data-placard-collections aria-label="Collection">{content}</section>;
  return createPortal(<dialog ref={dialog} className={`${styles.collectionDialog} ${mobile.scope}`} data-placard-collections aria-labelledby="botte-collection-title" onCancel={event => { event.preventDefault(); onClose(); }} onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }} onClick={event => { if (clickedBackdrop(event)) onClose(); }}>{content}</dialog>, document.body);
}
