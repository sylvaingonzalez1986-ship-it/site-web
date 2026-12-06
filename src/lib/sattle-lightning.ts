import "server-only";
import { Sattleme, type DeclaredInvoice, type Invoice, type InvoiceToCheck } from "@sattleme/checkout";
import { WebSocket } from "ws";
import { isSattleHttp, isSattleRelay, validateSattleInvoice, toEuroPrice } from "./sattle-lightning-policy.mjs";

type Stage = "merchant" | "create" | "verify";

class SattleSocket extends WebSocket {
  constructor(target: string | URL) {
    if (!isSattleRelay(target.toString())) throw new Error("sattle_relay_refused");
    super(target, { followRedirects: false, maxPayload: 1024 * 1024, handshakeTimeout: 3500 });
  }
}

function sattle(stage: Stage) {
  const key = process.env.SATTLEME_INTEGRATION_KEY?.trim();
  if (!key) throw new Error("sattle_key_missing");
  const guarded: typeof fetch = async (target, init) => {
    if (target instanceof Request || !isSattleHttp(target.toString(), init ?? null, stage)) {
      throw new Error("sattle_destination_refused");
    }
    return fetch(target, { ...init, redirect: "error", cache: "no-store" });
  };
  return new Sattleme({
    key, fetch: guarded,
    WebSocket: SattleSocket as unknown as NonNullable<ConstructorParameters<typeof Sattleme>[0]["WebSocket"]>,
    rateSource: ["mempool", "coinbase"],
    relayTimeoutMs: 3500, httpTimeoutMs: 3500,
    logger: { warn() { /* provider details may contain financial identifiers */ } },
  });
}

export function wantsSattleShop() {
  return process.env.SATTLEME_CHECKOUT_ENABLED === "true";
}

export function isSattleShopEnabled() {
  return wantsSattleShop() && Boolean(process.env.SATTLEME_INTEGRATION_KEY?.trim() && process.env.CRON_SECRET?.trim());
}

export async function makeSattleShopInvoice(ref: string, minor: number): Promise<Invoice> {
  // The provider may lease an on-chain address for its records; request no
  // public hosted checkout, and serve only the validated Lightning invoice.
  const invoice = await sattle("create").createInvoice({
    ref, fiat: { amount: toEuroPrice(minor), currency: "EUR" }, checkout: false, durationSeconds: 600,
  }, { signal: AbortSignal.timeout(13_000) });
  validateSattleInvoice(invoice, { ref, minor });
  return invoice;
}

export async function findSattleShopInvoices(ref: string): Promise<DeclaredInvoice[]> {
  return sattle("merchant").findInvoices(ref, { signal: AbortSignal.timeout(10_000) });
}

export async function checkSattleShopInvoice(invoice: InvoiceToCheck) {
  if (invoice.onchainAddress !== null || !invoice.bolt11 || !invoice.verifyUrl) {
    throw new Error("sattle_lightning_invoice_required");
  }
  return sattle("verify").getStatus(invoice, { signal: AbortSignal.timeout(6_000) });
}
