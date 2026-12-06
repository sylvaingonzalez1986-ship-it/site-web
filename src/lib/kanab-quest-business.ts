import type { KqOnlineSiteTier } from "./kanab-quest-online";
import { KQ_LEGACY_GAME_DAY_MS, kqGameDeadlineMs, kqGameElapsedMs } from "./kanab-quest-game-clock";

/** Legacy units for established contracts and unaccelerated saves. */
export const KQ_GAME_DAY_MS = KQ_LEGACY_GAME_DAY_MS;
export const KQ_GAME_MONTH_MS = 30 * KQ_GAME_DAY_MS;
/** Simulated supplier terms: 30 game days are 120 elapsed real hours. */
export const KQ_SUPPLIER_PAYMENT_TERM_GAME_DAYS = 30;
export const KQ_SUPPLIER_PAYMENT_TERM_MS = KQ_SUPPLIER_PAYMENT_TERM_GAME_DAYS * KQ_GAME_DAY_MS;
export const KQ_SHOP_CREATION_CENTS = 100_000;
export const KQ_SHOP_MONTHLY_CENTS = 10_000;
/** One analysis for each completed lot. Historical shared-tent runs produced one lot. */
export const KQ_LAB_ANALYSIS_CENTS = 4_500;

/** Reserve for a complete cycle. Optional care and sale charges are separate. */
export function getKqCultureBudget(energyCostCents: number, consumablesCostCents: number, lotCount: number) {
  const committedCents = energyCostCents + consumablesCostCents;
  const analysisCents = lotCount * KQ_LAB_ANALYSIS_CENTS;
  return { lotCount, energyCostCents, consumablesCostCents, committedCents, analysisCents, reserveCents: committedCents + analysisCents };
}

export type KqCultureBudget = ReturnType<typeof getKqCultureBudget>;
/** Historical culture modes stay readable; new cultures use the normal theft risk. */
export type KqDomiciliation = "home" | "external" | "retired";
export const KQ_VAT_PERCENT = 20;
export const KQ_ADVERTISING = {
  flyers: { name: "Prospectus chez les commerçants", costCents: 6_000, durationDays: 10, boostPercent: 20 },
  instagram: { name: "Instagram", costCents: 15_000, durationDays: 7, boostPercent: 50 },
  radio: { name: "Radio locale", costCents: 40_000, durationDays: 5, boostPercent: 100 },
} as const;
export type KqAdvertisingKind = keyof typeof KQ_ADVERTISING;
export type KqLabInvoice = {
  id: string; runId: string; issuedAt: string; dueAt: string; amountCents: number; remainingCents: number;
};
export type KqSupplierInvoice = KqLabInvoice;
export type KqStorageClimateBilling = {
  version: 1;
  code: string | null;
  areaM2: number;
  kwhPerM2Month: number;
  tariffCentsPerKwh: number;
  monthlyKwh: number;
  monthlyCostCents: number;
  periodStartedAt: string | null;
  nextBillingAt: string | null;
  accruedCents: number;
  outstandingCents: number;
  /** Electricity already committed by a culture running when monthly billing was introduced. */
  transitionCreditCents?: number;
  invoices: Array<{ id: string; periodStartedAt: string; periodEndedAt: string; amountCents: number; remainingCents: number }>;
};
export type KqBusinessState = {
  version: 1;
  serverNow: string;
  startedAt: string;
  domiciliation: { mode: Exclude<KqDomiciliation, "retired">; paidUntil: string | null; renew: boolean; active: boolean;
    /** Only the migrated authority or an isolated local simulation may assert retirement. */
    retired?: boolean };
  shop: { name: string | null; createdAt: string | null; paidUntil: string | null; renew: boolean; active: boolean;
    tier?: KqOnlineSiteTier; monthlyCents?: number };
  advertising: null | { id: string; kind: KqAdvertisingKind; startedAt: string; endsAt: string; boostPercent: number };
  vat: { ratePercent: number; reservedCents: number; paidCents: number; salesTtcCents: number; nextSettlementAt: string };
  lab: { outstandingCents: number; overdueCents: number; invoices: KqLabInvoice[] };
  /** Absent in historical snapshots and guided trials without supplier invoices. */
  suppliers?: { outstandingCents: number; overdueCents: number; invoices: KqSupplierInvoice[] };
  /** Monthly storage electricity, also included in the shared electricity balance. */
  storageClimate?: KqStorageClimateBilling;
  nextEventAt: string | null;
  ledger: Array<{ id: string; kind: string; amountCents: number; occurredAt: string }>;
};

export function isKqAdvertisingKind(value: unknown): value is KqAdvertisingKind {
  return typeof value === "string" && Object.hasOwn(KQ_ADVERTISING, value);
}

export function normalizeKqShopName(value: unknown): string {
  if (typeof value !== "string" || /[\p{Cc}\p{Cf}<>]/u.test(value)) throw new Error("Nom du shop invalide.");
  const name = value.normalize("NFC").trim().replace(/\s+/gu, " ");
  const length = [...name].length;
  if (length < 3 || length > 40) throw new Error("Le nom du shop doit contenir entre 3 et 40 caractères.");
  return name;
}

export function getKqBusinessClock(startedAt: string, nowMs: number, cutoverMs?: number) {
  const origin = Date.parse(startedAt);
  if (!Number.isFinite(origin) || !Number.isFinite(nowMs)) throw new Error("Horloge de jeu invalide.");
  const elapsedDays = Math.floor(kqGameElapsedMs(origin, nowMs, cutoverMs) / KQ_GAME_DAY_MS);
  return {
    day: elapsedDays + 1,
    month: Math.floor(elapsedDays / 30) + 1,
    dayOfMonth: elapsedDays % 30 + 1,
    nextDayAt: new Date(kqGameDeadlineMs(origin, (elapsedDays + 1) * KQ_GAME_DAY_MS, cutoverMs)).toISOString(),
  };
}

export function isKqShopActive(business: KqBusinessState, nowMs = Date.parse(business.serverNow)) {
  return Boolean(business.shop.createdAt && business.shop.active
    && Date.parse(business.shop.createdAt) <= nowMs
    && (business.shop.tier === "basic" || (business.shop.paidUntil && nowMs < Date.parse(business.shop.paidUntil))));
}

export function getKqAdvertisingMultiplier(business: KqBusinessState | undefined, nowMs?: number) {
  if (!business?.advertising) return 1;
  const now = nowMs ?? Date.parse(business.serverNow);
  const ad = business.advertising;
  return isKqShopActive(business, now) && Date.parse(ad.startedAt) <= now && now < Date.parse(ad.endsAt)
    ? 1 + KQ_ADVERTISING[ad.kind].boostPercent / 100 : 1;
}

function cents(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Montant de gestion invalide.");
  return value;
}

/** Cumulative TTC / 6, including across monthly remittances and sales channels. */
export function getKqSaleVatCents(payoutCents: number, previousSalesTtcCents: number) {
  cents(payoutCents); cents(previousSalesTtcCents);
  cents(payoutCents + previousSalesTtcCents);
  return Math.round((previousSalesTtcCents + payoutCents) / 6) - Math.round(previousSalesTtcCents / 6);
}

export function previewKqBusinessPayment(payoutCents: number, business: KqBusinessState, electricityOutstandingCents: number, transactionFeesCents = 0) {
  const vatCents = getKqSaleVatCents(payoutCents, business.vat.salesTtcCents);
  const afterCharges = cents(payoutCents - vatCents - cents(transactionFeesCents));
  const collectionBudget = Math.floor(afterCharges / 2);
  const labPaidCents = Math.min(cents(business.lab.overdueCents), collectionBudget);
  const electricityPaidCents = Math.min(cents(electricityOutstandingCents), collectionBudget - labPaidCents);
  const supplierPaidCents = Math.min(cents(business.suppliers?.overdueCents ?? 0), collectionBudget - labPaidCents - electricityPaidCents);
  return { vatCents, labPaidCents, electricityPaidCents, supplierPaidCents,
    netPayoutCents: afterCharges - labPaidCents - electricityPaidCents - supplierPaidCents,
    electricityRemainingCents: electricityOutstandingCents - electricityPaidCents };
}

/** Synthetic data for the isolated guided trial; never a player account. */
export function createKqBusinessPreview(nowMs: number): KqBusinessState {
  const now = new Date(nowMs).toISOString();
  return {
    version: 1, serverNow: now, startedAt: now,
    domiciliation: { mode: "home", paidUntil: null, renew: false, active: false, retired: true },
    shop: { name: null, createdAt: null, paidUntil: null, renew: false, active: false },
    advertising: null,
    vat: { ratePercent: KQ_VAT_PERCENT, reservedCents: 0, paidCents: 0, salesTtcCents: 0,
      nextSettlementAt: new Date(nowMs + KQ_GAME_MONTH_MS).toISOString() },
    lab: { outstandingCents: 0, overdueCents: 0, invoices: [] },
    nextEventAt: new Date(nowMs + KQ_GAME_MONTH_MS).toISOString(), ledger: [],
  };
}
