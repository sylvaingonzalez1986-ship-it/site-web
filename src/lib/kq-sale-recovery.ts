import type { KqCommerceReceipt } from "./kanab-quest-commerce";

type SaleCommand = { action: "sell"; quoteId: string; expectedPayoutCents: number; requestKey: string };
const id = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const saleKey = (owner: string) => "kq:sale:v1:" + encodeURIComponent(owner);

function command(value: Partial<SaleCommand>): SaleCommand {
  if (value?.action !== "sell" || typeof value.quoteId !== "string" || !id.test(value.quoteId)
    || typeof value.requestKey !== "string" || !id.test(value.requestKey)
    || typeof value.expectedPayoutCents !== "number" || !Number.isSafeInteger(value.expectedPayoutCents) || value.expectedPayoutCents < 0)
    throw new Error("Confirmation illisible. Aucune nouvelle vente envoyée.");
  const { action, quoteId, requestKey, expectedPayoutCents } = value;
  return { action, quoteId, requestKey, expectedPayoutCents };
}
export function readSale(owner: string): SaleCommand | null {
  const raw = localStorage.getItem(saleKey(owner));
  if (raw === null) return null;
  try { return command(JSON.parse(raw)); }
  catch { throw new Error("Confirmation conservée illisible. Vérifie le journal des ventes."); }
}

/** No quote contents, stock details or customer data. A retry can only reuse the original request. */
export async function recoverableSale(owner: string | undefined, body: Record<string, unknown>, retry: boolean,
  send: (body: Record<string, unknown>) => Promise<KqCommerceReceipt>) {
  if (!owner || !navigator.locks) throw new Error("Compte ou verrou indisponible. Recharge la page en connexion sécurisée. Vente non envoyée.");
  const key = saleKey(owner), current = command(body);
  return navigator.locks.request(key, { ifAvailable: true }, async lock => {
    if (!lock) throw new Error("Vente en cours dans un autre onglet. Attends son résultat.");
    const pending = readSale(owner);
    const raw = JSON.stringify(current);
    if (pending ? JSON.stringify(pending) !== raw : retry) throw new Error("La vente a changé dans un autre onglet. Actualise ton stock.");
    if (!pending) localStorage.setItem(key, raw);
    if (localStorage.getItem(key) !== raw) throw new Error("Impossible de conserver cette confirmation. Vente non envoyée.");
    const clear = () => { if (localStorage.getItem(key) === raw) localStorage.removeItem(key); };
    try {
      const result = await send({ ...current, expectedOwnerId: owner });
      if (result?.action !== "sell" || result.payoutCents !== current.expectedPayoutCents
        || !Number.isSafeInteger(result.units) || !(Number(result.units) > 0) || !result.stockId
        || !Number.isSafeInteger(result.cashAfterCents) || !Number.isSafeInteger(result.netPayoutCents))
        throw new Error("Reçu de vente incomplet. Vérifie la même demande.");
      clear();
      return result;
    } catch (error) {
      // Only a definitive rejection can release this key without a receipt.
      if (error instanceof Error && ("status" in error && error.status === 400 || error.name === "KqCommerceOfferChangedError")) clear();
      throw error;
    }
  });
}
