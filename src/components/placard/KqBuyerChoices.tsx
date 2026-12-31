"use client";

import { type ReactNode, useId, useState } from "react";
import Image from "next/image";
import { buyerArt, shopFrontSrc } from "./kq-shop-front";
import { ArrowRight } from "lucide-react";
import { groupBuyerOffers, offerHighlight, offerNet, type OfferComparison } from "./kq-offer-comparison";
import { quoteKqCommerce, type KqCommerceOffer, type KqCommerceSnapshot, type KqCommerceStock } from "@/lib/kanab-quest-commerce";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { getKqProspectedShopName, isKqShopAskPrice, KQ_SHOP_PRICE_REFERENCE_CENTS, quoteKqProspectedShop, type KqProspectedShop } from "@/lib/kanab-quest-prospected-shops";
import styles from "./KqBuyerChoices.module.css";

type ChoiceInput = {
  data: KqCommerceSnapshot;
  stock: KqCommerceStock;
  now?: number;
  ask?: number;
  units?: number;
  selectedId?: string;
};

type Props = {
  choices: ReturnType<typeof getBuyerChoices>;
  disabled: boolean;
  children: ReactNode;
  comparison: OfferComparison;
  onAdjust: (adjustment: BuyerAdjustment) => void;
  onReview: (id: string, units: number, ask?: number) => void;
};

const grams = (units: number) => `${(units / 10).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g`;

export type BuyerAdjustment = { field: "price" | "quantity"; value: number };

export function getBuyerChoices({ data, stock, now, ask, units, selectedId }: ChoiceInput) {
  const contacts = data.prospectedShops ?? [];
  const negotiable = data.shopPricingVersion === 1 && contacts.length > 0;
  const invalidPrice = negotiable && !isKqShopAskPrice(ask);
  const price = negotiable ? ask : undefined;
  const general = quoteKqCommerce(data, stock, "cbd-shop", "advised", units, now);
  const offers = contacts.map(shop => ({ shop, offer: quoteKqProspectedShop(data, stock, shop, units, now, price) }));
  const target = offers.find(({ shop }) => shop.id === selectedId);

  // The quote functions cap the amount. Only offer that cap when the player chose maximum.
  function unavailable(offer: KqCommerceOffer) {
    if (offer.reason) return offer.reason;
    if (offer.maxUnits <= 0) return "Aucune commande disponible.";
    if (units !== undefined && units > offer.maxUnits) return `Réduis la quantité à ${grams(offer.maxUnits)} maximum.`;
    if (offer.units <= 0 || (units !== undefined && offer.units !== units)) return "Vérifie la quantité à vendre.";
    return null;
  }

  const generalReason = unavailable(general);
  const targetReason = !selectedId ? null : !target ? "Cette boutique ne figure plus dans tes contacts."
    : target.shop.served && target.shop.nextAvailableAt && Number.isFinite(Date.parse(target.shop.nextAvailableAt))
      && (now === undefined || Date.parse(target.shop.nextAvailableAt) > now)
      ? `À recontacter le ${new Date(target.shop.nextAvailableAt).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} (heure réelle).`
    : target.shop.served && !target.shop.remainingUnits ? "Déjà livrée ce cycle."
    : unavailable(target.offer);
  const available = invalidPrice ? [] : offers.filter(({ offer }) => !unavailable(offer))
    .sort((a, b) => Number(b.shop.id === selectedId) - Number(a.shop.id === selectedId) || b.offer.units - a.offer.units);
  const largest = offers.reduce((max, { offer }) => Math.max(max, offer.maxUnits), 0);

  // A correction must restore an actual named offer with all other terms unchanged.
  // Never suggest a different shop to repair a targeted one or reveal its price ceiling.
  function adjustment(): BuyerAdjustment | undefined {
    if (invalidPrice || (selectedId ? !target || !targetReason : available.length || !contacts.length)) return;
    const capacity = target ? target.offer.maxUnits : largest;
    if (units !== undefined && capacity > 0 && units > capacity) return { field: "quantity", value: capacity };
    if (price === undefined || price <= KQ_SHOP_PRICE_REFERENCE_CENTS || generalReason) return;
    const candidates = target ? [target.shop] : contacts;
    if (candidates.some(shop => !unavailable(quoteKqProspectedShop(data, stock, shop, units, now, KQ_SHOP_PRICE_REFERENCE_CENTS)))) {
      return { field: "price", value: KQ_SHOP_PRICE_REFERENCE_CENTS };
    }
  }

  return { data, contacts, invalidPrice, price, general, generalReason, target, targetReason, available, largest, selectedId, adjustment: adjustment() };
}

type OfferButtonProps = {
  offer: KqCommerceOffer;
  comparison: OfferComparison;
  data: KqCommerceSnapshot;
  shop?: KqProspectedShop;
  network?: boolean;
  targeted?: boolean;
  disabled: boolean;
  onReview: () => void;
};

export function KqOfferButton({ offer, comparison, data, shop, network, targeted, disabled, onReview }: OfferButtonProps) {
  const net = offerNet(data, offer.payoutCents);
  const highlight = offerHighlight(comparison, offer);
  const wholesale = offer.channel === "wholesale";
  const front = shopFrontSrc(shop?.id);
  const art = front ?? (wholesale ? buyerArt.wholesale : network ? buyerArt.network : buyerArt.partners);
  const name = shop?.name ?? (wholesale ? "Grossiste" : network ? "Réseau général" : "Boutiques partenaires");
  return <button type="button" className={styles.buyer} disabled={disabled}
    data-sale-review data-sales-channel={offer.channel} data-sylvain-target="sale-offer"
    data-buyer-id={shop?.id ?? (network ? "" : undefined)} data-targeted={targeted || undefined}
    aria-haspopup="dialog" onClick={onReview}>
    <Image className={styles.front} src={art} data-shop-front={front ? shop?.id : undefined}
      width={72} height={72} unoptimized alt="" />
    <span className={styles.description}>
      <span className={styles.hiddenAction}>Voir le devis pour </span>
      <span className={styles.identity}>
        <strong>{name}</strong>
        {shop && <span data-game-caption>{shop.city}</span>}
      </span>
      {targeted && <span className={styles.target} data-game-caption>Contact choisi</span>}
      <span data-game-caption>{grams(offer.units)} à {formatKqCash(Math.round(offer.unitCents))} TTC/g{offer.customerDemand ? " en moyenne" : ""}</span>
      {offer.customerDemand && <span data-game-caption>Prime de {offer.customerDemand.bonusPercent.toLocaleString("fr-FR")} % incluse sur {grams(offer.customerDemand.units)}</span>}
      {wholesale && <span data-game-caption>Aucun gain de réputation</span>}
      <span className={styles.terms}>
        {highlight && <span data-offer-highlight data-game-caption>{highlight}</span>}
        <strong data-game-caption>{formatKqCash(net ?? offer.payoutCents)} {net === undefined ? "TTC estimés" : "net estimé"} <ArrowRight size={16} aria-hidden="true" /></strong>
      </span>
    </span>
  </button>;
}

export function KqBuyerChoices({ choices, comparison, disabled, onReview, onAdjust, children }: Props) {
  const { data, contacts, invalidPrice, price, general, generalReason, target, targetReason, available, largest, selectedId, adjustment } = choices;
  const [expanded, setExpanded] = useState(false);
  const moreId = useId();
  const rows: { id: string; offer: KqCommerceOffer; shop?: KqProspectedShop }[] =
    available.map(({ offer, shop }) => ({ id: shop.id, offer, shop }));
  if (!generalReason) rows.push({ id: "", offer: general });
  const { primary, others } = groupBuyerOffers(rows, selectedId, cents => offerNet(data, cents));
  const targetArt = shopFrontSrc(selectedId);

  function reviewButton(offer: KqCommerceOffer, shop?: KqProspectedShop) {
    const id = shop?.id ?? "";
    return <KqOfferButton key={id} offer={offer} data={data} comparison={comparison}
      shop={shop} network={!shop} targeted={!!shop && id === selectedId} disabled={disabled}
      onReview={() => onReview(id, offer.units, shop ? price : undefined)} />;
  }

  return <section className={styles.choices} aria-label="Acheteurs du lot" data-buyer-choices>
    <div role="status" className={styles.status}>
      {selectedId && targetReason ? <p className={styles.notice}>
        {targetArt && <Image src={targetArt} data-shop-front={selectedId} width={42} height={42} unoptimized alt="" />}
        <span><strong>{target?.shop.name ?? getKqProspectedShopName(selectedId) ?? "Boutique choisie"}</strong> · {targetReason}</span>
      </p> : null}
      {generalReason && generalReason !== targetReason ? <p className={styles.notice}><strong>Boutiques</strong> · {generalReason}</p> : null}
      {!invalidPrice && !targetReason && !generalReason && contacts.length > 0 && !available.length ? <p>
        {adjustment?.field === "price" ? "Aucune boutique à ce prix." : largest > 0 ? `Maximum chez un contact · ${grams(largest)}.` : "Aucun contact disponible pour cette offre."}
      </p> : null}
      {available.length > 0 && <p>Maximum partagé · {grams(general.maxUnits)} entre boutiques et réseau</p>}
    </div>
    {adjustment && <button className={styles.adjust} type="button" disabled={disabled} data-buyer-adjust={adjustment.field}
      onClick={() => onAdjust(adjustment)}>
      {adjustment.field === "price" ? `Essayer ${formatKqCash(adjustment.value)} TTC/g` : `Passer à ${grams(adjustment.value)}`}
    </button>}
    {primary.map(({ offer, shop }) => reviewButton(offer, shop))}
    {children}
    {others.length > 0 && <>
      <button type="button" className={styles.more} data-more-buyers disabled={disabled} aria-expanded={expanded} aria-controls={moreId}
        onClick={() => setExpanded(value => !value)}>
        {expanded ? "Masquer les autres offres" : `Voir les ${others.length} autres offres`}
      </button>
      <div id={moreId} className={styles.extra} hidden={!expanded}>
        {expanded && others.map(({ offer, shop }) => reviewButton(offer, shop))}
      </div>
    </>}
  </section>;
}
