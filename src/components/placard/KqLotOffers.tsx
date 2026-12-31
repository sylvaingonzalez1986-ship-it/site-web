import { hasWorkPending } from "./kq-commerce-workspace";
import Image from "next/image";
import { buyerArt } from "./kq-shop-front";
import { useId, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { compareKqOffers, offerNet } from "./kq-offer-comparison";
import { KqOfferSummary } from "./KqOfferComparison";
import { getKqCommerceMinimumQuality, getKqCommerceStockQuality, getKqShopQualityBand, isKqCommerceStockMature, quoteKqCommerce,
  type KqCommerceSnapshot, type KqCommerceStock } from "@/lib/kanab-quest-commerce";
import { parseKqSaleQuantity } from "@/lib/kanab-quest-sale-quantity";
import { parseKqShopAskPrice } from "@/lib/kanab-quest-prospected-shops";
import { KqBuyerChoices, KqOfferButton, getBuyerChoices, type BuyerAdjustment } from "./KqBuyerChoices";
import styles from "./KqLotOffers.module.css";

type Props = {
  data: KqCommerceSnapshot;
  stock: KqCommerceStock;
  now?: number;
  selectedId?: string;
  price: string;
  quantity: string | null;
  busy: boolean;
  onPrice: (text: string) => void;
  onQuantity: (text: string | null) => void;
  onReview: (channel: "cbd-shop" | "wholesale", units: number, buyerId?: string, ask?: number) => void;
  onOnline: () => void;
};
const grams = (units: number) => (units / 10).toLocaleString("fr-FR") + " g";

export function KqLotOffers({ data, stock, now, selectedId, price, quantity, busy, onPrice, onQuantity, onReview, onOnline }: Props) {
  const hint = useId();
  const sheet = useRef<HTMLElement>(null);
  const quality = getKqCommerceStockQuality(stock);
  const ready = isKqCommerceStockMature(stock, now);
  const raw = stock.route === "raw";
  const shops = quoteKqCommerce(data, stock, "cbd-shop", "advised", undefined, now);
  const editable = raw && data.shopPricingVersion === 1 && !!data.prospectedShops?.length && shops.maxUnits > 0;
  const ask = parseKqShopAskPrice(price);
  const parsed = parseKqSaleQuantity(quantity);
  const badQty = (quantity !== null && !/^\d+(?:[.,]\d)?$/.test(quantity.trim())) || !parsed.valid || (parsed.units !== undefined && parsed.units > stock.remainingUnits);
  const pending = hasWorkPending(stock, now);
  const onlineReason = pending ? "Transformation en cours" : !ready ? "En affinage"
    : stock.route === "biomass" ? "Biomasse non admise"
    : (stock.storage?.capacity?.overflowUnits ?? 0) > 0 ? "Contenants manquants"
    : quality < (getKqCommerceMinimumQuality(stock.route, "online") ?? 0) ? "Qualité insuffisante"
    : stock.remainingUnits < 50 ? "5 g minimum"
    : !data.computerOwned ? "Ordinateur requis · 450\u00a0€"
    : !data.online?.site.createdAt ? "Site à ouvrir" : !data.online.site.active ? "Site à réactiver" : null;

  const choices = raw ? getBuyerChoices({ data, stock, now, ask, units: parsed.units, selectedId }) : null;
  const partners = choices?.general ?? quoteKqCommerce(data, stock, "cbd-shop", "advised", parsed.units, now);
  const wholesale = quoteKqCommerce(data, stock, "wholesale", "advised", parsed.units, now);
  const offers = [
    ...(choices?.available.map(({ shop, offer }) => ({ name: shop.name, offer })) ?? []),
    { name: raw ? "Réseau général" : "Boutiques partenaires", offer: partners },
    { name: "Grossiste", offer: wholesale },
  ];

  function direct(channel: "wholesale" | "cbd-shop", label: string) {
    const offer = channel === "wholesale" ? wholesale : partners;
    if (offer.reason || offer.maxUnits < 1) return <p className={styles.unavailable}><strong>{label}</strong> · {offer.reason || "Aucune commande"}</p>;
    if (parsed.units !== undefined && parsed.units > offer.maxUnits) {
      return <p className={styles.unavailable}>{label} · {grams(offer.maxUnits)} maximum. Réduis la quantité pour cette offre.</p>;
    }
    return <KqOfferButton offer={offer} data={data} comparison={comparison}
      disabled={busy || badQty || offer.units <= 0} onReview={() => onReview(channel, offer.units)} />;
  }
  const comparison = badQty ? null : compareKqOffers(offers, parsed.units, cents => offerNet(data, cents));

  function adjustBuyer(adjustment: BuyerAdjustment | null) {
    if (!adjustment) onQuantity(null);
    else if (adjustment.field === "price") onPrice((adjustment.value / 100).toFixed(2).replace(".", ","));
    else onQuantity((adjustment.value / 10).toLocaleString("fr-FR", { useGrouping: false }));
    // This action disappears after correction. Leave focus on the restored offer,
    // without opening its quote or submitting a sale.
    requestAnimationFrame(() => {
      const area = sheet.current;
      if (!area || document.activeElement !== document.body) return;
      const button = area.querySelector<HTMLButtonElement>("[data-targeted]") ??
        area.querySelector<HTMLButtonElement>('[data-buyer-id]:not([data-buyer-id=""])');
      (adjustment && button ? button : area.querySelector<HTMLInputElement>("#kq-sale-quantity"))?.focus();
    });
  }
  return <section ref={sheet} className={styles.sheet} aria-label="Offres pour le lot" data-lot-offers>
    <div className={styles.identity}><strong>{stock.name}</strong> <span>{grams(stock.remainingUnits)} en stock · Qualité {quality.toLocaleString("fr-FR")}/10</span></div>
    {!pending && <div className={styles.fields}>
      <label>Quantité (g)<span className={styles.hiddenAction}> · maximum par offre si non modifiée</span>
        <input id="kq-sale-quantity" inputMode="decimal" type="text" value={quantity ?? ""} placeholder="Maximum"
          aria-invalid={badQty} aria-describedby={hint} disabled={busy} onChange={event => onQuantity(event.target.value)} />
      </label>
      {editable && <label>Prix boutique
        <span className={styles.price}>
          <input id="kq-shop-price" inputMode="decimal" type="text" value={price} aria-invalid={ask === undefined}
            aria-describedby={hint} disabled={busy} onChange={event => onPrice(event.target.value)} />
          <span>€ TTC/g</span>
        </span>
      </label>}
    </div>}
    <div id={hint} role="status" className={styles.hint}>
      {badQty && <p>Choisis entre 0,1 et {grams(stock.remainingUnits)}, par pas de 0,1 g.</p>}
      {quantity !== null && <button type="button" disabled={busy} onClick={() => adjustBuyer(null)}>Utiliser le maximum</button>}
      {editable && ask === undefined && <p>Prix boutique de 2,10 à 5,00 € TTC/g. Le réseau général et le grossiste gardent leur tarif.</p>}
    </div>
    {!badQty && <>
      {shops.maxUnits > 0 && getKqShopQualityBand(stock.route, quality).churnWeight > 0 &&
        <p className={styles.hint}>Qualité limite · cette livraison en boutique peut te faire perdre des partenaires.</p>}
      <KqOfferSummary comparison={comparison} inline />
      {choices ? <KqBuyerChoices choices={choices} disabled={busy} comparison={comparison} onAdjust={adjustBuyer}
        onReview={(id, units, priceCents) => onReview("cbd-shop", units, id || undefined, id ? priceCents : undefined)}>
          {direct("wholesale", "Grossiste")}
        </KqBuyerChoices>
        : <>{direct("cbd-shop", "Boutiques partenaires")}{direct("wholesale", "Grossiste")}</>}
    </>}
    <button className={styles.online} type="button" disabled={busy || pending} data-sales-channel="online" onClick={onOnline}>
      <Image className={styles.front} src={buyerArt.online} width={64} height={64} unoptimized alt="" />
      <strong>{pending ? "Vente en ligne indisponible" : onlineReason ? "Vente en ligne" : "Vendre en ligne · 5 ou 10 g"}</strong>
      <span data-game-caption>{onlineReason ?? "Ventes progressives · frais et emballages en plus"}</span>
      {!pending && <ArrowRight size={16} aria-hidden="true" />}
    </button>
  </section>;
}
