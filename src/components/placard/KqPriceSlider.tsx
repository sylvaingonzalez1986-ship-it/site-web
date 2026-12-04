import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { getKqPriceSliderValue, KQ_PRICE_SLIDER_MAX, KQ_PRICE_SLIDER_MIN, priceFromKqSlider } from "./kq-price-slider";
import styles from "./KqPriceSlider.module.css";

export function KqPriceSlider({ referenceCents, priceCents, formatGrams, disabled, onPrice }: {
  referenceCents: number; priceCents: number; formatGrams: number; disabled: boolean; onPrice: (euros: string) => void;
}) {
  if (!Number.isSafeInteger(referenceCents) || referenceCents < 1) return null;
  const percent = getKqPriceSliderValue(priceCents, referenceCents);
  const priceAtCursor = priceFromKqSlider(percent, referenceCents);
  return <label className={styles.slider}>
    <span>Ajuster le prix</span>
    <input type="range" min={KQ_PRICE_SLIDER_MIN} max={KQ_PRICE_SLIDER_MAX} step={1} value={percent}
      aria-valuetext={`${formatKqCash(priceAtCursor)} TTC par paquet de ${formatGrams} g`}
      disabled={disabled} onChange={event => onPrice((priceFromKqSlider(Number(event.target.value), referenceCents) / 100).toFixed(2))} />
    <small>La jauge suit le prix conseillé. Utilise le champ pour saisir un montant exact.</small>
  </label>;
}
