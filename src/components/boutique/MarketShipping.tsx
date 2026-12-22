"use client";

import Link from "@/components/navigation/NavigationLink";
import { ChevronDown } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { getBadgeHomeDeliveryFeeEur, getBadgeRelayFreeShippingThreshold } from "@/lib/loyalty-tier-benefits";
import { computeShippingFee, getRelayFreeShippingThreshold, type ShippingPricingConfig } from "@/lib/shipping";
import { formatPrice } from "@/lib/utils";
import styles from "./MarketShipping.module.css";

function fee(amount: number) {
  return amount === 0 ? "offert" : formatPrice(amount);
}

export function MarketShipping({ config }: { config: ShippingPricingConfig }) {
  const { loyalty: { currentBadge } } = useCart();
  const pricing = {
    config,
    badgeRelayFreeShippingThresholdEur: getBadgeRelayFreeShippingThreshold(currentBadge.id, currentBadge.unlocked),
    badgeHomeFeeEur: getBadgeHomeDeliveryFeeEur(currentBadge.id, currentBadge.unlocked),
  };
  const threshold = getRelayFreeShippingThreshold(pricing) ?? 0;
  const relay = computeShippingFee({ ...pricing, method: "relay", subtotalAfterDiscount: 0 });
  const home = computeShippingFee({ ...pricing, method: "home", subtotalAfterDiscount: 0 });
  const homeAtThreshold = computeShippingFee({ ...pricing, method: "home", subtotalAfterDiscount: threshold });

  if (relay === 0 && home === homeAtThreshold) {
    return (
      <p className={styles.shipping}>
        Relais offert · Domicile {fee(home)}
      </p>
    );
  }

  const minimum = Number.isInteger(threshold) ? `${threshold} €` : formatPrice(threshold);
  return (
    <details className={styles.shipping}>
      <summary>
        <span>
          {home === homeAtThreshold ? (
            <>Relais <strong>{fee(relay)}</strong> (offert dès {minimum})</>
          ) : (
            <>Dès <strong>{minimum}</strong> · Relais offert</>
          )}
        </span>{" "}
        <span>Domicile <strong>{fee(homeAtThreshold)}</strong></span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <p>
        En France métropolitaine, le seuil s’applique au montant des articles après remises.
        {home !== homeAtThreshold && ` En dessous de ${minimum}, relais ${fee(relay)} et domicile ${fee(home)}.`}
        {" "}Le panier confirme les frais selon ton adresse et tes avantages.{" "}
        <Link href="/cgv#livraison" className="font-bold underline">Conditions de livraison</Link>
      </p>
    </details>
  );
}
