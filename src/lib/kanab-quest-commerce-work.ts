import { kqGameElapsedMs } from "./kanab-quest-game-clock";
import type { KqOnlineSnapshot, KqOnlineWorkOrder } from "./kanab-quest-online";

/** The same duration used by SQL, expressed here in game minutes. */
export function getKqPackingGameMinutes(packets: number) {
  return Number.isSafeInteger(packets) && packets > 0 && packets <= 100_000 ? 30 + 5 * packets : 0;
}
export function formatKqCommerceGameMinutes(minutes: number) {
  if (!Number.isFinite(minutes) || minutes < 0) return "À confirmer";
  const count = Math.max(0, Math.ceil(minutes - .0003)), days = Math.floor(count / 1440), hours = Math.floor(count % 1440 / 60), mins = count % 60;
  const labels = [days && `${days} j`, hours && `${hours} h`, mins && `${mins} min`].filter(Boolean).join(" ");
  return `${labels || "0 min"} de jeu`;
}
export function getKqCommerceWorkOrders(online: Pick<KqOnlineSnapshot, "workOrders">): KqOnlineWorkOrder[] {
  return Array.isArray(online.workOrders) ? online.workOrders.filter(order => order && typeof order.id === "string"
    && (order.kind === "pack" || order.kind === "studio" || order.kind === "merch")
    && typeof order.readyAt === "string" && Number.isFinite(Date.parse(order.readyAt))) : [];
}
/** Never claims completion before a new authoritative snapshot removes the order. */
export function formatKqCommerceWorkRemaining(order: KqOnlineWorkOrder, serverNow: string, cutoverAt?: string | null) {
  const now = Date.parse(serverNow), due = Date.parse(order.readyAt);
  if (!Number.isFinite(now) || !Number.isFinite(due)) return "Échéance à confirmer";
  if (due <= now) return "Échéance atteinte · actualisation nécessaire";
  const cut = cutoverAt ? Date.parse(cutoverAt) : Infinity;
  return `${formatKqCommerceGameMinutes(kqGameElapsedMs(now, due, Number.isFinite(cut) ? cut : Infinity) / 10_000)} restantes`;
}
