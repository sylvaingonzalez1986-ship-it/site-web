"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import styles from "./KqTerralbaCatalog.module.css";

export type KqTerralbaVariant = {
  id: string;
  label: string;
  regularPriceCents?: number | null;
  promoPriceCents?: number | null;
  tax?: "ttc" | "ht";
  sourceDate?: string;
  priceBasis?: "listing" | "selected";
  integration: "available" | "pending" | "out-of-scope";
  gamePriceCents?: number | null;
  integrationNote?: string;
};
export type KqTerralbaEntry = {
  id: string;
  name: string;
  category: string;
  brand?: string;
  model?: string;
  use?: string;
  specifications?: readonly string[];
  sourceUrl?: string;
  sourceDate?: string;
  checkedArtwork?: { src: string; alt: string };
  variants: readonly KqTerralbaVariant[];
};
type Props = {
  entries: readonly KqTerralbaEntry[];
  /** Starts the real server-backed quote/confirmation; it must not debit directly. */
  onPurchase?: (entryId: string, variantId: string) => void;
  purchasePending?: boolean;
};

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const collator = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
const searchable = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr");
const cents = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;
const formatPrice = (value: number) => euros.format(value / 100);
const dateLabel = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join("/") : iso;

function officialSource(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ["terralba.eu", "www.terralba.eu"].includes(url.hostname)
      && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function Product({ entry, onPurchase, purchasePending }: { entry: KqTerralbaEntry } & Omit<Props, "entries">) {
  const titleId = useId();
  const [picked, setPicked] = useState(entry.variants[0]?.id ?? "");
  const variant = entry.variants.find(item => item.id === picked) ?? entry.variants[0];
  const integration = variant?.integration;
  const sourceDate = variant?.sourceDate ?? entry.sourceDate;
  const sourceLink = officialSource(entry.sourceUrl);
  const fiscal = variant?.tax ? " " + variant.tax.toUpperCase() : "";
  const normal = variant?.regularPriceCents;
  const promo = variant?.promoPriceCents;
  const gamePrice = variant?.gamePriceCents;
  const isQuotable = integration === "available" && onPurchase !== undefined && cents(gamePrice);

  return <article className={styles.card} aria-labelledby={titleId} data-kq-terralba-product={entry.id}>
    {entry.checkedArtwork && <div className={styles.image}>
      <Image src={entry.checkedArtwork.src} width={176} height={118} sizes="176px" alt={entry.checkedArtwork.alt} />
    </div>}
    <header>
      <p className={styles.small}>{entry.category}</p>
      <h3 id={titleId}>{entry.name}</h3>
      {(entry.brand || entry.model) && <p className={styles.small}>{[entry.brand, entry.model].filter(Boolean).join(" · ")}</p>}
    </header>
    {entry.use && <p>{entry.use}</p>}
    {entry.variants.length > 1
      ? <label className={styles.field}>
          Conditionnement
          <select aria-label={`Conditionnement : ${entry.name}`} value={variant?.id ?? ""} onChange={event => setPicked(event.target.value)}>
            {entry.variants.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
      : <p>{variant?.label ?? "Conditionnement à vérifier"}</p>}
    <div className={styles.purchase}>
      {isQuotable && variant
        ? <button type="button" disabled={purchasePending} onClick={() => onPurchase(entry.id, variant.id)}>Voir le devis · {formatPrice(gamePrice)}</button>
        : <strong>{integration === "out-of-scope" ? "Hors boutique du jeu" : "Offre indisponible"}</strong>}
    </div>
    {entry.specifications?.length || sourceDate || sourceLink || variant?.integrationNote || cents(normal) || cents(promo) ? <details>
      <summary>Usage détaillé et source</summary>
      {variant?.integrationNote && <p>{variant.integrationNote}</p>}
      {!!entry.specifications?.length && <ul>{entry.specifications.map((spec, index) => <li key={index}>{spec}</li>)}</ul>}
      <dl className={styles.amounts}>
        <div><dt>{variant?.priceBasis === "listing" ? "Prix Terralba à partir de" : "Prix normal Terralba"}</dt><dd>{cents(normal) ? formatPrice(normal) + fiscal : "Non vérifié"}</dd></div>
        {cents(promo) && <div><dt>Promo relevée</dt><dd>{formatPrice(promo) + fiscal}</dd></div>}
      </dl>
      {sourceDate && <p className={styles.small}>Relevé le {dateLabel(sourceDate)}.{!variant?.tax && " HT/TTC non confirmé."}</p>}
      {sourceLink && <a href={sourceLink} target="_blank" rel="noopener noreferrer">Fiche officielle Terralba (nouvel onglet)</a>}
    </details> : null}
  </article>;
}

export function KqTerralbaCatalog({ entries, onPurchase, purchasePending }: Props) {
  const titleId = useId();
  const shelfId = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState(12);
  const shelf = useRef<HTMLDivElement>(null);
  const tokens = searchable(query).trim().split(/\s+/).filter(Boolean);
  const offered = entries.map(entry => ({ ...entry, variants: entry.variants.filter(variant => variant.integration === "available" && cents(variant.gamePriceCents)) })).filter(entry => entry.variants.length > 0);
  const categories = [...new Set(offered.map(entry => entry.category))].sort(collator.compare);
  const visible = offered.filter(entry => {
    if (category && entry.category !== category) return false;
    const index = searchable([entry.name, entry.brand, entry.model, entry.category, entry.use,
      ...(entry.specifications ?? []), ...entry.variants.map(item => item.label)].filter(Boolean).join(" "));
    return tokens.every(token => index.includes(token));
  });
  const resetShelf = () => { setLimit(12); shelf.current?.scrollTo({ left: 0, behavior: "instant" }); };
  const moveShelf = (direction: -1 | 1) => {
    const rail = shelf.current;
    if (rail) rail.scrollBy({ left: direction * rail.clientWidth, behavior: "instant" });
  };

  return <section className={styles.catalog} aria-labelledby={titleId}>
    <header>
      <h2 id={titleId}>Intrants Terralba</h2>
      <p>Choisis selon le besoin de ta culture. Prix en argent du jeu.</p>
    </header>
    <div className={styles.filters}>
      <label className={styles.field}>Rechercher
        <input type="search" value={query} placeholder="Produit, carence ou format" onChange={event => { setQuery(event.target.value); resetShelf(); }} />
      </label>
      <label className={styles.field}>Rayon
        <select value={category} onChange={event => { setCategory(event.target.value); resetShelf(); }}>
          <option value="">Tous les rayons</option>
          {categories.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
    </div>
    <div className={styles.shelfHeader}>
      <p className={styles.small} aria-live="polite">{visible.length} référence{visible.length > 1 ? "s" : ""}</p>
      {visible.length > 1 && <div className={styles.navigation} role="group" aria-label="Défiler dans les références">
        <button type="button" aria-controls={shelfId} onClick={() => moveShelf(-1)} aria-label="Défiler vers les références précédentes">←</button>
        <button type="button" aria-controls={shelfId} onClick={() => moveShelf(1)} aria-label="Défiler vers les références suivantes">→</button>
      </div>}
    </div>
    {visible.length > 0
      ? <div id={shelfId} ref={shelf} className={styles.shelf} tabIndex={0} role="region" aria-label="Étagère défilante">
          {visible.slice(0, limit).map(entry => <Product key={entry.id} entry={entry} onPurchase={onPurchase} purchasePending={purchasePending} />)}
        </div>
      : <p>Aucune référence ne correspond à ces filtres.</p>}
    {visible.length > limit && <button type="button" onClick={() => setLimit(count => count + 12)}>Charger les références suivantes</button>}
  </section>;
}
