import { createHash, timingSafeEqual } from "node:crypto";

const hashPattern = /^[a-f0-9]{64}$/;
export const sattleRelayHosts = Object.freeze([
  "relay.nostr.net", "nostr.oxtr.dev", "relay.coinos.io", "nostr.nostrfeed.com", "no.str.cr",
]);
export const sattleRateSources = Object.freeze(["mempool", "coinbase"]);
const rates = new Set([
  "https://mempool.space/api/v1/prices", "https://api.coinbase.com/v2/exchange-rates?currency=BTC",
]);

export function isSattleRelay(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === "wss:" && !url.port && !url.username && !url.password &&
      !url.search && !url.hash && sattleRelayHosts.includes(url.hostname) &&
      url.pathname === "/";
  } catch { return false; }
}

export function isSattleHttp(raw, init, stage) {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash ||
      (init?.method && init.method !== "GET") || init?.body) return false;
    if (rates.has(url.href)) return stage === "create";
    // The pinned SDK can reserve an internal address when the integration has
    // an address pool. For that it reads the explorer; no on-chain URL or
    // address from the resulting invoice will be shown in our checkout.
    if (url.origin === "https://mempool.space") return stage === "create" && !url.search &&
      /^\/api\/address\/bc1p[a-z0-9]{58}\/txs$/.test(url.pathname);
    if (url.origin !== "https://breez.tips" || url.href.length > 2048) return false;
    // The pinned SDK validates the signed merchant address and enforces the same
    // host for callback and LUD-21 verification. Rate services never receive a ref.
    if (stage === "verify") return !url.searchParams.has("amount");
    if (stage === "merchant") return /^\/\.well-known\/lnurlp\/[a-zA-Z0-9._%-]+$/.test(url.pathname) && !url.search;
    return stage === "create";
  } catch { return false; }
}

export function toEuroPrice(minor) {
  if (!Number.isSafeInteger(minor) || minor <= 0) throw new Error("sattle_amount_invalid");
  return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
}

export function validateSattleInvoice(invoice, expected) {
  if (!invoice || invoice.ref !== expected.ref || invoice.fiat?.currency !== "EUR" ||
    invoice.fiat?.digits !== 2 || invoice.fiat?.minor !== String(expected.minor) ||
    invoice.fiat?.amount !== toEuroPrice(expected.minor) ||
    (invoice.onchainAddress !== null && !/^bc1p[a-z0-9]{58}$/.test(invoice.onchainAddress ?? "")) ||
    !/^lnbc[0-9]/i.test(invoice.bolt11 ?? "") || !hashPattern.test(invoice.paymentHash ?? "") ||
    !isSattleHttp(invoice.verifyUrl, null, "verify") ||
    !/^[1-9][0-9]{0,15}$/.test(invoice.sats ?? "") || !Number.isSafeInteger(Number(invoice.sats)) ||
    !Number.isSafeInteger(invoice.createdAt) || !Number.isSafeInteger(invoice.expiresAt) ||
    invoice.expiresAt <= invoice.createdAt || invoice.expiresAt - invoice.createdAt > 600) {
    throw new Error("sattle_invoice_mismatch");
  }
  return invoice;
}

export function verifySattleProof(invoice, status) {
  if (status?.state !== "paid" || status.method !== "lightning" || !hashPattern.test(status.preimage ?? "") ||
      !hashPattern.test(invoice?.paymentHash ?? "")) return false;
  return timingSafeEqual(
    createHash("sha256").update(Buffer.from(status.preimage, "hex")).digest(),
    Buffer.from(invoice.paymentHash, "hex"),
  );
}
