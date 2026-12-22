import type { CmsOrder } from "@/types/store";
export function getTrackingUrl(order: Pick<CmsOrder, "trackingNumber" | "deliveryMethod">): string | null {
  const number=order.trackingNumber?.trim();
  return number && order.deliveryMethod === "relay" ? `https://www.mondialrelay.fr/suivi-de-colis?numColis=${encodeURIComponent(number)}` : null;
}
