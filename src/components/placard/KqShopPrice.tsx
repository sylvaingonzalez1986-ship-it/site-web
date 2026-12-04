import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { KQ_SHOP_PRICE_MAX_CENTS, KQ_SHOP_PRICE_MIN_CENTS, KQ_SHOP_PRICE_REFERENCE_CENTS } from "@/lib/kanab-quest-prospected-shops";
import styles from "./KqSaleOffer.module.css";

const asInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

export function KqShopPrice({ value, cents, interested, maxUnits, disabled, onChange }: {
  value: string; cents?: number; interested?: number; maxUnits?: number; disabled: boolean; onChange: (value: string) => void;
}) {
  const formatPrice = (amount: number) => `${formatKqCash(amount)} TTC/g`;
  return <section className={styles.shopPrice} aria-label="Prix proposé aux boutiques" data-shop-price>
    <div className={styles.quantity}>
      <label htmlFor="kq-shop-price">Ton prix TTC au gramme</label>
      <div className={styles.inputRow}>
        <input id="kq-shop-price" type="text" inputMode="decimal" value={value}
          onChange={event => onChange(event.target.value)} aria-invalid={cents === undefined} aria-describedby="kq-shop-price-help" disabled={disabled} />
        <button type="button" onClick={() => onChange(asInput(KQ_SHOP_PRICE_REFERENCE_CENTS))} disabled={disabled}>Revenir à 3 €</button>
      </div>
      <label className={styles.shopPriceSlider} htmlFor="kq-shop-price-slider">Ajuster le prix</label>
      <input id="kq-shop-price-slider" className={styles.shopPriceSlider} type="range"
        min={KQ_SHOP_PRICE_MIN_CENTS} max={KQ_SHOP_PRICE_MAX_CENTS} step={1} value={cents ?? KQ_SHOP_PRICE_REFERENCE_CENTS}
        aria-valuetext={formatPrice(cents ?? KQ_SHOP_PRICE_REFERENCE_CENTS)} disabled={disabled}
        onChange={event => onChange(asInput(Number(event.target.value)))} />
      <p id="kq-shop-price-help">{cents === undefined ? "Saisis un montant entre 2,10 € et 5,00 € TTC/g." : "Les boutiques jugent la qualité, ta réputation et le prix demandé."}</p>
    </div>
    {interested !== undefined && maxUnits !== undefined ? <p className={styles.shopDemand} aria-live="polite">
      <strong>{interested} boutique{interested === 1 ? "" : "s"} intéressée{interested === 1 ? "" : "s"}</strong>
      <span>{(maxUnits / 10).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g maximum au total</span>
      <small>Estimation pour ce lot, dans la limite du quota partagé.</small>
    </p> : null}
  </section>;
}
