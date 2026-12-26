"use client";

import { useId, useState } from "react";
import Image from "next/image";
import { Eye, Minus, Plus, ShoppingBag, Star, Store } from "lucide-react";
import { useKqLanguage } from "./KqLanguage";
import { KqShopPackage } from "./KqShopLabelArtwork";
import { type KqCommerceSnapshot } from "@/lib/kanab-quest-commerce";
import { getKqOnlinePackaging, type KqOnlineListing, type KqOnlineSnapshot } from "@/lib/kanab-quest-online";
import { getKqOnlineListingViewState } from "@/lib/kanab-quest-online-listing-state";
import { KqShopSaleScene } from "./KqLivingShop";
import styles from "./KqShopShowcase.module.css";

const copy = {
  fr: {
    shop: "Ma boutique", window: "Vitrine", customer: "Vue client", manage: "Ma vitrine",
    trial: "Panier test", trialHint: "Aucune commande, aucun changement de stock ou de trésorerie.",
    emptyTrial: "Ton panier test est vide.", featured: "À la une", shelves: "En rayon",
    yourLots: "Tes annonces disponibles", empty: "Aucune annonce disponible.",
    prepare: "Préparer un produit", add: "Ajouter au panier test",
    plus: "Ajouter un paquet de", minus: "Retirer un paquet de", total: "Total test",
    unavailable: "Boutique fermée", maximum: "Tous les paquets disponibles sont déjà dans le panier test.",
  },
  en: {
    shop: "My shop", window: "Storefront", customer: "Customer view", manage: "My storefront",
    trial: "Test basket", trialHint: "No order is placed and stock and cash are unchanged.",
    emptyTrial: "Your test basket is empty.", featured: "Featured", shelves: "In stock",
    yourLots: "Your available listings", empty: "No available listings.",
    prepare: "Prepare a product", add: "Add to test basket",
    plus: "Add one pack of", minus: "Remove one pack of", total: "Test total",
    unavailable: "Shop closed", maximum: "All available packs are already in the test basket.",
  },
};

export function getKqShowcaseListings(online: KqOnlineSnapshot | null | undefined) {
  return online?.listings.filter(listing => getKqOnlineListingViewState(listing, online.site.active) === "active"
    && listing.remainingPackets > 0) ?? [];
}

export function getKqShowcaseListingName(listing: KqOnlineListing) {
  return listing.label?.variety?.trim() || listing.name;
}

export function KqShowcasePackage({ listing }: { listing: KqOnlineListing }) {
  const box = getKqOnlinePackaging(listing.packagingCode);
  if (!box) return <ShoppingBag size={36} aria-hidden="true" />;
  return <KqShopPackage material={box.family} grams={listing.formatGrams} variety={listing.name} label={listing.label} />;
}

export function KqShopShowcase({ data, listingId, onSelectListing, onPrepare }: {
  data: KqCommerceSnapshot;
  listingId: string;
  onSelectListing: (id: string) => void;
  onPrepare?: () => void;
}) {
  const { lang } = useKqLanguage();
  const t = copy[lang];
  const money = (cents: number) => new Intl.NumberFormat(lang === "en" ? "en-IE" : "fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
  const titleId = useId();
  const trialId = useId();
  const [customer, viewCustomer] = useState(false);
  const [customerListingId, selectCustomerListing] = useState("");
  const [basket, setBasket] = useState<Record<string, number>>({});
  const online = data.online;
  const listings = getKqShowcaseListings(online);
  const featured = listings.find(listing => listing.id === listingId) ?? listings[0];
  const displayed = (customer && listings.find(listing => listing.id === customerListingId)) || featured;
  const lines = listings.map(listing => ({ listing, count: Math.min(basket[listing.id] ?? 0, listing.remainingPackets) }))
    .filter(line => line.count > 0);
  const total = lines.reduce((sum, { listing, count }) => sum + listing.packetPriceCents * count, 0);
  const grams = lines.reduce((sum, { listing, count }) => sum + listing.formatGrams * count, 0);
  const adjust = (listing: KqOnlineListing, change: 1 | -1) => {
    setBasket(previous => {
      const current = Math.min(previous[listing.id] ?? 0, listing.remainingPackets);
      return { ...previous, [listing.id]: Math.max(0, Math.min(current + change, listing.remainingPackets)) };
    });
  };
  const maxed = displayed ? (basket[displayed.id] ?? 0) >= displayed.remainingPackets : false;

  return <section className={styles.showcase} aria-labelledby={titleId} data-shop-showcase data-shop-mode={customer ? "customer" : "owner"} translate="no">
    <header className={styles.heading}>
      <div><small><Store size={14} aria-hidden="true" />{t.window}</small><h2 id={titleId}>{data.business?.shop.name || t.shop}</h2></div>
      <button type="button" className={styles.button} aria-pressed={customer} aria-controls={trialId} onClick={() => { if (!customer) selectCustomerListing(""); viewCustomer(!customer); }}>
        <Eye size={16} aria-hidden="true" />{customer ? t.manage : t.customer}
      </button>
    </header>
    <div className={styles.window}>
      <Image className={styles.scene} src={online?.studio?.style === "craft" ? "/placard/boutique/vitrine/atelier.webp" : "/placard/boutique/vitrine/rivage.webp"}
        alt="" width={1152} height={230} sizes="(max-width: 720px) 100vw, 720px" />
      {displayed ? <article className={styles.featured} data-shop-featured={displayed.id}>
        <div className={styles.heroPack}><KqShowcasePackage listing={displayed} /></div>
        <div className={styles.featureText}>
          {displayed.id === featured?.id && <small><Star size={15} aria-hidden="true" />{t.featured}</small>}
          <h3>{getKqShowcaseListingName(displayed)}</h3>
          <p>{displayed.formatGrams} g <span aria-hidden="true">·</span> <strong>{money(displayed.packetPriceCents)}</strong></p>
          <p>{t.shelves} : {displayed.remainingPackets}</p>
          {customer && <button className={styles.button} data-tone="primary" type="button" disabled={maxed}
            title={maxed ? t.maximum : undefined} onClick={() => adjust(displayed, 1)}>
            <ShoppingBag size={16} aria-hidden="true" />{t.add}
          </button>}
        </div>
      </article> : <div className={styles.empty}>
        <strong>{online?.site.active ? t.empty : t.unavailable}</strong>
        {onPrepare && !customer && <button type="button" className={styles.button} onClick={onPrepare}><Plus size={16} aria-hidden="true" />{t.prepare}</button>}
      </div>}
    </div>
    {!!listings.length && <div>
      <h3 className={styles.shelfHeading}>{t.yourLots}</h3>
      <ul className={styles.shelf}>
        {listings.map(listing => <li key={listing.id}>
          <button type="button" className={styles.shelfItem} aria-pressed={listing.id === displayed?.id} onClick={() => customer ? selectCustomerListing(listing.id) : onSelectListing(listing.id)} data-shop-showcase-listing={listing.id}>
            <span className={styles.thumb}><KqShowcasePackage listing={listing} /></span>
            <strong>{getKqShowcaseListingName(listing)}</strong>
            <small>{listing.formatGrams} g · {money(listing.packetPriceCents)}</small>
          </button>
        </li>)}
      </ul>
      {onPrepare && !customer && <button type="button" className={styles.button} onClick={onPrepare}><Plus size={16} aria-hidden="true" />{t.prepare}</button>}
    </div>}
    {!customer && <KqShopSaleScene data={data}/>}
    <section className={styles.basket} id={trialId} hidden={!customer} aria-label={t.trial} data-shop-test-cart>
      <h3><ShoppingBag size={18} aria-hidden="true" />{t.trial}</h3>
      {lines.length ? <ul>
        {lines.map(({ listing, count }) => <li key={listing.id} data-shop-cart-listing={listing.id}>
          <div className={styles.lineLabel}><strong>{getKqShowcaseListingName(listing)}</strong>
            <span>{count} × {listing.formatGrams} g · {money(count * listing.packetPriceCents)}</span></div>
          <div className={styles.lineActions}>
            <button type="button" className={styles.button} onClick={() => adjust(listing, -1)} aria-label={`${t.minus} ${getKqShowcaseListingName(listing)}`}><Minus size={16} aria-hidden="true" /></button>
            <button type="button" className={styles.button} onClick={() => adjust(listing, 1)} disabled={count >= listing.remainingPackets} aria-label={`${t.plus} ${getKqShowcaseListingName(listing)}`}><Plus size={16} aria-hidden="true" /></button>
          </div>
        </li>)}
      </ul> : <p>{t.emptyTrial}</p>}
      <p className={styles.total} role="status">{t.total} <strong>{grams} g · {money(total)}</strong></p>
      <p>{t.trialHint}</p>
    </section>
  </section>;
}
