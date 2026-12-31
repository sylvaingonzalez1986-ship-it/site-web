import type { KqCommerceSnapshot } from "@/lib/kanab-quest-commerce";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { compareKqOffers, offerNet, type NamedOffer, type OfferComparison } from "./kq-offer-comparison";
import styles from "./KqLotOffers.module.css";

function label(winners: Array<{ name: string; units: number }>) {
  if (winners.length > 1) return `${winners.length} offres à égalité`;
  return `${winners[0].name} · ${(winners[0].units / 10).toLocaleString("fr-FR")} g`;
}

export function KqOfferComparison({ data, offers, units }: {
  data: KqCommerceSnapshot; offers: NamedOffer[]; units?: number;
}) {
  const comparison = compareKqOffers(offers, units, cents => offerNet(data, cents));
  return <KqOfferSummary comparison={comparison} />;
}

// The tutorial uses the table. On the lot, announce the same live comparison
// to screen readers while the buyer buttons carry the visual cues.
export function KqOfferSummary({ comparison, inline = false }: { comparison: OfferComparison; inline?: boolean }) {
  if (!comparison) return null;
  const { priceLeaders, totalLeaders, count, rate, amount, netKnown } = comparison;
  return <div className={inline ? styles.hiddenAction : styles.comparison} role="status" aria-atomic="true" data-offer-comparison>
    <div data-best-rate>
      <span>{priceLeaders.length === count ? "Prix commun" : "Meilleur prix"}</span>
      <strong>{formatKqCash(rate)} TTC/g</strong>
      <small>{label(priceLeaders)}</small>
    </div>
    <div data-best-total>
      <span>{totalLeaders.length === count ? "Même total" : "Total le plus élevé"}</span>
      <strong>{formatKqCash(amount)} {netKnown ? "net estimé" : "TTC estimés"}</strong>
      <small>{label(totalLeaders)}</small>
    </div>
  </div>;
}
