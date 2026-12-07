import { isOrderArchived } from "@/lib/order-lifecycle";
import type { CmsOrder } from "@/types/store";

export const ADMIN_ORDER_QUEUES = [
  { id: "prepare", label: "À préparer", hint: "Commandes payées ou lots à préparer." },
  { id: "ship", label: "En préparation", hint: "Colis en cours de préparation ou à expédier." },
  { id: "payment-review", label: "Paiements à vérifier", hint: "Anomalies signalées, pas les paiements simplement en attente." },
] as const;

export type AdminOrderQueue = (typeof ADMIN_ORDER_QUEUES)[number]["id"];
type QueueOrder = Pick<CmsOrder, "status" | "paymentProvider" | "paymentState" | "archivedAt" | "paymentReviewRequired">;

export function getAdminOrderQueue(order: QueueOrder): AdminOrderQueue | null {
  if (order.paymentReviewRequired === true) return "payment-review";
  if (isOrderArchived(order) || order.status === "cancelled" || order.status === "shipped") return null;
  if (order.paymentState !== "paid" && order.paymentProvider !== "arena_reward") return null;
  if (order.status === "processing") return "ship";
  if (order.status === "paid" || (order.paymentProvider === "arena_reward" && order.status === "new")) return "prepare";
  return null;
}

export function countAdminOrderQueues(orders: QueueOrder[]): Record<AdminOrderQueue, number> {
  const counts = { prepare: 0, ship: 0, "payment-review": 0 };
  for (const order of orders) {
    const queue = getAdminOrderQueue(order);
    if (queue) counts[queue] += 1;
  }
  return counts;
}
