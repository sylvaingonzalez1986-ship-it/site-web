import { kqGameDeadlineMs, kqGameElapsedMs } from "./kanab-quest-game-clock";
import { calculateKqMarketReputation, getKqMarketReputationRule, type KqMarketQuote, type KqMarketRouteCode } from "./kanab-quest-market";
import { getKqMarketReputationProgress } from "./kanab-quest-market-demand";
import { getChanvrierSalesMultiplier, type ChanvrierStrength } from "./arena-chanvrier";
import { getKqAdvertisingMultiplier, isKqShopActive, type KqBusinessState } from "./kanab-quest-business";
import type { KqStorageProjection } from "./kanab-quest-storage";
import type { KqOnlineSnapshot } from "./kanab-quest-online";
import type { KqProcessingJob } from "./kanab-quest-processing-work";
import { getKqActiveCustomerDemand, getKqCustomerDemandPrice, isKqCustomerDemandProduct, KQ_INDOOR_SHOP_CENTS_PER_GRAM, KQ_INDOOR_WHOLESALE_CENTS_PER_GRAM,
  type KqAppliedCustomerDemand, type KqCustomerDemandSnapshot } from "./kanab-quest-customer-demand";

export const KQ_COMPUTER_PRICE_CENTS = 45000;
export const KQ_RAW_CLEARANCE_MAX_CENTS_PER_GRAM = 30;
/** Historical snapshots only; the live API requires the business calendar. */
export const KQ_INTERNET_PRICE_CENTS = 1500;
export const KQ_SALES_CHANNELS = ["online", "cbd-shop", "wholesale"] as const;
export type KqSalesChannel = typeof KQ_SALES_CHANNELS[number];
export type KqOnlinePrice = "discovery" | "advised" | "premium";
export const KQ_CHANNELS = {
  online: { name: "Vente en ligne", image: "/placard/channel-online-sylvain-v2.webp", promise: "Ta clientèle. Tes prix.", description: "Meilleure marge au gramme, commandes limitées. La qualité fidélise tes clients." },
  "cbd-shop": { name: "CBD shops", image: "/placard/channel-cbd-shop-sylvain-v2.webp", promise: "Du volume, tout de suite.", description: "Fleur indoor dès 6,5/10 : 3 €/g. Les arômes recherchés peuvent bonifier le prix ; ton réseau augmente les volumes achetés." },
  wholesale: { name: "Grossistes", image: "/placard/channel-wholesale-sylvain-v2.webp", promise: "Reprises dans la limite des commandes.", description: "Fleur indoor dès 6,5/10 : 2,10 €/g, soit 30 % sous le tarif shop. Les demandes du marché peuvent bonifier une quantité limitée. Sans réputation ; biomasse au tarif industriel." },
} as const;
export const KQ_COMMERCE_EVENTS: Record<string, string> = {
  normal: "Marché habituel", "spot-flower": "Les fleurs font parler d’elles", "spot-hash": "Le hash est à l’honneur",
  "spot-rosin": "Engouement pour le rosin", promotion: "Les concurrents font des promotions", restock: "Les boutiques refont leurs stocks",
};
export function getKqCommerceCapacity(reputation: number) {
  const thresholds = [0, 60, 200, 600, 1500, 3000];
  const index = Math.max(0, thresholds.findLastIndex(n => reputation >= n));
  return { baseUnits: [400, 600, 900, 1400, 2000, 2800][index], maxClients: [25, 40, 65, 100, 160, 240][index] };
}
export type KqCommerceCampaign = {
  id: string; revision: number; reputation: number; clientsStart: number; event: string; internetPaid: boolean;
  shopPartnersStart?: number; shopRecruitmentStart?: number; shopChurnStart?: number; shopGoodUnits?: number; shopBadUnits?: number;
  directUsed: number; shopUsed: number; goodUnits: number; disappointmentUnits: number;
};
export type KqCommerceStock = {
  /** The original flower's variety, preserved across every processing route. */
  varietyCode?: string;
  processingReadyAt?: string | null;
  processingWork?: KqProcessingJob;
  id: string; flowerId: string; name: string; route: KqMarketRouteCode; batchRoute: KqMarketRouteCode;
  juryScore: number; initialUnits: number; remainingUnits: number; equivalentUnits: number; originalUnits: number;
  baseUnitCents: number; payoutExact?: number; payoutRounded?: number; repExact: number; repRounded: number; professionalUnits: number; counted: boolean;
  storage?: KqStorageProjection; storageRevision?: number;
};
export const KQ_DEMAND_REFILL_MS = { online: 4 * 60 * 60 * 1000, "cbd-shop": 12 * 60 * 60 * 1000 } as const;
export type KqCommerceDemand = {
  serverNow: string; updatedAt: string; onlineDebt: number; shopDebt: number; growthResetsAt: string | null;
  onlineCapacityMultiplier?: number;
};
export type KqCommerceState = {
  gameClockCutoverAt?: string;
  processingWorkVersion?: 1;
  processingJobs?: KqProcessingJob[];
  customerDemand?: KqCustomerDemandSnapshot;
  /** A shared rolling allowance; splitting lots never creates extra buyers. */
  wholesale?: { remainingEquivalentUnits: number; capacityEquivalentUnits: number; resetsAt: string | null };
  online?: KqOnlineSnapshot;
  business?: KqBusinessState;
  demand?: KqCommerceDemand;
  strength?: ChanvrierStrength | null;
  shopPartners?: number; shopRecruitment?: number; shopChurn?: number;
  rawFlowerIds?: string[]; revision: number; cashCents: number; reputation: number; clients: number; computerOwned: boolean; internetRenew: boolean;
  campaign: KqCommerceCampaign | null; stocks: KqCommerceStock[]; receipts: KqCommerceReceipt[];
  marketVolumes: Partial<Record<KqMarketRouteCode, number>>; ownVolumes: Partial<Record<KqMarketRouteCode, number>>;
  routeSales: Partial<Record<KqMarketRouteCode, number>>;
};
export type KqCommerceReceipt = {
  action: string; stockId?: string; flowerId?: string; channel?: KqSalesChannel; units?: number; payoutCents?: number;
  electricityPaidCents?: number; netPayoutCents?: number; cashAfterCents: number; reputationGain?: number;
  vatCents?: number; labPaidCents?: number; supplierPaidCents?: number;
  lotName?: string; prospectedShopId?: string;
  /** Unpaid supplier, lab and energy invoices at the time of this sale. */
  remainingInvoiceCents?: number;
  satisfaction?: KqCustomerSatisfaction; clientsBefore?: number; shopPartnersBefore?: number; shopPartnersAfter?: number; shopPartnersDelta?: number; shopPricePercent?: number;
  expertiseBonus?: number; clientsAfter?: number; remainingUnits?: number; replayed?: boolean;
};
export type KqCommerceRawLot = { flowerId: string; varietyCode?: string; varietyName: string; juryScore: number; harvestGrams: number; options: KqMarketQuote[]; storage?: KqStorageProjection };
export type KqCommerceSnapshot = KqCommerceState & { prospectedShops?: import("./kanab-quest-prospected-shops").KqProspectedShop[]; shopPricingVersion?: 1; rawLots: KqCommerceRawLot[]; electricityOutstandingCents: number };
export type KqCustomerSatisfaction = "satisfied" | "neutral" | "disappointed" | "not-applicable";
export type KqCommerceOffer = {
  /** Negotiated price in cents TTC per gram, before any aroma premium. */
  shopAskCentsPerGram?: number;
  customerDemand?: KqAppliedCustomerDemand;
  /** Professional raw-flower tariff, in cents per kg; absent on legacy snapshots. */
  retailPriceCentsPerKg?: number;
  vatCents?: number; labPaidCents?: number; electricityPaidCents?: number; supplierPaidCents?: number; netPayoutCents?: number;
  satisfaction: KqCustomerSatisfaction; clientsBefore: number;
  shopPartnersBefore: number; shopPartnersAfter: number; shopRecruitmentAfter: number; shopChurnAfter: number; shopGoodUnitsAfter: number; shopBadUnitsAfter: number; shopPricePercent: number;
  channel: KqSalesChannel; policy: KqOnlinePrice; units: number; maxUnits: number; unitCents: number; payoutCents: number;
  payoutExactAfter: number; payoutRoundedAfter: number; directCost: number; shopCost: number; equivalentSold: number; repExactAfter: number; repRoundedAfter: number;
  reputationDelta: number; goodUnitsAfter: number; disappointmentAfter: number; clientsAfter: number;
  reason: string | null; message: string;
};
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
function professionalUnitCents(base: number, percent: number, salesMultiplier: number) {
  // Prices are stored with six decimals; NUMERIC rounds exact halves up.
  // The merchant multiplier is exactly 1.5 (otherwise 1).
  const micros = BigInt(Math.round(base * 1e6));
  const numerator = micros * BigInt(percent) * BigInt(salesMultiplier * 2);
  return Number((numerator + BigInt(100)) / BigInt(200)) / 1e6;
}
function accumulatePayoutExact(previous: number, units: number, unitCents: number) {
  const previousMicros = BigInt(Math.round(previous * 1e6));
  const priceMicros = BigInt(Math.round(unitCents * 1e6));
  return Number(previousMicros + (BigInt(units) * priceMicros + BigInt(5)) / BigInt(10)) / 1e6;
}
/** Match SQL sale validation: drying/curing gains and conservation losses both
 * change today's lot. The original verdict remains an archive. */
export function getKqCommerceStockQuality(stock: Pick<KqCommerceStock, "juryScore" | "storage">) {
  return Math.round(clamp(stock.juryScore + (stock.storage?.qualityDelta ?? 0), 0, 10) * 100) / 100;
}
export function isKqCommerceStockMature(stock: Pick<KqCommerceStock, "storage">, nowMs?: number) {
  if (!stock.storage) return true;
  const now = Math.max(Date.parse(stock.storage.serverNow), nowMs ?? Date.parse(stock.storage.serverNow));
  return Number.isFinite(now) && now >= Date.parse(stock.storage.readyAt);
}
export function getKqCommerceMinimumQuality(route: KqMarketRouteCode, channel: KqSalesChannel): number | null {
  if (channel === "wholesale") return null;
  return channel === "online" ? 5.8 : route === "raw" ? 6.5 : 7.5;
}
export const KQ_SHOP_PROGRESS_UNITS = 6000;
export const KQ_SHOP_QUALITY_BANDS = [
  { label: "Qualité limite", flowerMinimum: 6.5, extractMinimum: 7.5, pricePercent: 40, recruitmentWeight: 0, churnWeight: 6, satisfaction: "disappointed" },
  { label: "Qualité correcte", flowerMinimum: 7, extractMinimum: 8, pricePercent: 45, recruitmentWeight: 0, churnWeight: 0, satisfaction: "neutral" },
  { label: "Très bonne qualité", flowerMinimum: 8, extractMinimum: 9, pricePercent: 50, recruitmentWeight: 3, churnWeight: 0, satisfaction: "satisfied" },
  { label: "Qualité exceptionnelle", flowerMinimum: 9, extractMinimum: 9.5, pricePercent: 55, recruitmentWeight: 4, churnWeight: 0, satisfaction: "satisfied" },
] as const;
export function getKqShopQualityBand(route: KqMarketRouteCode, score: number) {
  return KQ_SHOP_QUALITY_BANDS.findLast(band => score >= (route === "raw" ? band.flowerMinimum : band.extractMinimum)) ?? KQ_SHOP_QUALITY_BANDS[0];
}
export function getKqShopNetworkBonus(partners: number) {
  return partners >= 12 ? 4 : partners >= 8 ? 3 : partners >= 4 ? 2 : partners >= 1 ? 1 : 0;
}
export function getKqShopBudget(partners: number, event: string = "normal") {
  return (4000 + Math.max(0, partners) * 250) * (event === "restock" ? 1.25 : event === "promotion" ? .75 : 1);
}
/** Commercial raw flowers cover a modest starter cycle; retail still pays more.
 * Emergency storage overflow has its own unchanged fixed clearance tariff.
 */
export function getKqWholesalePricePercent(route: KqMarketRouteCode, quality: number, event = "normal") {
  const commercialFlower = route === "raw" && quality >= 6.5;
  return event === "promotion" ? commercialFlower ? 35 : 25
    : event === "restock" ? commercialFlower ? 39 : 33
      : commercialFlower ? 38 : 30;
}
/** Indoor commercial flowers sell at 3 €/g. Acceptance is checked separately. */
export function getKqRawShopUnitCents() {
  return KQ_INDOOR_SHOP_CENTS_PER_GRAM;
}
export function quoteKqCommerce(state: KqCommerceState, stock: KqCommerceStock, channel: KqSalesChannel, policy: KqOnlinePrice = "advised", requestedUnits?: number, nowMs?: number, shopAskCentsPerGram?: number): KqCommerceOffer {
  const commercialQuality = getKqCommerceStockQuality(stock);
  const salesMultiplier = getChanvrierSalesMultiplier(state.strength);
  const campaign = state.campaign;
  const capacity = getKqCommerceCapacity(campaign?.reputation ?? state.reputation);
  const tier = getKqMarketReputationProgress(state.reputation).tier;
  const rule = getKqMarketReputationRule(stock.route);
  const salvage = stock.route === "biomass";
  const transformed = stock.route !== "raw" && !salvage;
  const family = stock.route.startsWith("rosin") ? "rosin" : transformed ? "hash" : "flower";
  const factorQuality = commercialQuality >= 9.5 ? 1.1 : commercialQuality >= rule.gainFrom ? 1 : commercialQuality >= rule.neutralFrom ? .75 : .4;
  const factorPrice = policy === "discovery" ? 1.2 : policy === "premium" ? .7 : 1;
  const eventFactor = campaign?.event === `spot-${family}` ? 1.25 : campaign?.event === "promotion" ? .75 : 1;
  const volumes = Object.values(state.marketVolumes).reduce((a, b) => a + (b ?? 0), 0);
  const saturation = Math.min(.35, (state.ownVolumes[stock.route] ?? 0) / 1000 * .2 + (volumes >= 100 ? Math.max(0, (state.marketVolumes[stock.route] ?? 0) / volumes - .3) * .3 : 0));
  const demandFactor = factorQuality * factorPrice * eventFactor * (1 - saturation);
  const directBudget = salesMultiplier * capacity.baseUnits * (1 + .25 * Math.min(1, (campaign?.clientsStart ?? 0) / capacity.maxClients))
    * getKqAdvertisingMultiplier(state.business, nowMs);
  const shopPartnersStart = campaign?.shopPartnersStart ?? 0;
  const shopBand = getKqShopQualityBand(stock.route, commercialQuality);
  const shopPricePercent = shopBand.pricePercent + getKqShopNetworkBonus(shopPartnersStart);
  const shopBudget = salesMultiplier * getKqShopBudget(shopPartnersStart, campaign?.event);
  let reason: string | null = null;
  if (channel !== "wholesale" && !campaign) reason = "Termine une culture pour ouvrir les commandes du cycle.";
  if (channel === "online" && !state.computerOwned) reason = "Achète un ordinateur dans la boutique pour vendre en ligne.";
  else if (channel === "online" && state.business) {
    if (!state.business.shop.createdAt) reason = "Économise 1 000 € et crée ton shop pour vendre en ligne.";
    else if (!isKqShopActive(state.business, nowMs)) reason = "Réactive ton site : 100 € pour 30 jours de jeu.";
  } else if (channel === "online" && !campaign?.internetPaid) reason = "Crée ton shop pour vendre en ligne.";
  if (channel === "online" && (salvage || commercialQuality < getKqCommerceMinimumQuality(stock.route, "online")!)) reason = "Qualité insuffisante pour la vente directe. Vérifie la reprise au grossiste.";
  if (channel === "cbd-shop" && (salvage || commercialQuality < getKqCommerceMinimumQuality(stock.route, "cbd-shop")!)) reason = "La boutique refuse cette qualité. Vérifie le quota et le tarif du grossiste.";
  const storageNow = nowMs ?? (state.business ? Date.parse(state.business.serverNow) : state.demand ? Date.parse(state.demand.serverNow) : undefined);
  if (!stock.processingWork && stock.processingReadyAt && (storageNow === undefined || Date.parse(stock.processingReadyAt) > storageNow)) reason = "Transformation en cours : ce stock sera disponible à la fin du travail de l’atelier.";
  if (stock.processingWork && stock.processingWork.status !== "completed") reason = stock.processingWork.status === "blocked"
    ? "Transformation en attente d’heures : reprends le lot dans l’Atelier."
    : "Transformation en cours : ce stock sera disponible après le travail et l’attente des machines.";
  if (channel !== "wholesale" && !isKqCommerceStockMature(stock, storageNow)) reason = "Curing en cours : seul le grossiste reprend ce lot avant sa maturité commerciale.";
  if (channel !== "wholesale" && (stock.storage?.capacity?.overflowUnits ?? 0) > 0) reason = "Une partie de ce lot manque de contenants : stocke-la ou vends le surplus au grossiste depuis l’entrepôt.";
  if (channel === "online" && state.online?.version === 1) reason = "Prépare des paquets et fixe leur prix dans ta boutique : les commandes arrivent automatiquement.";
  const eqPerUnit = stock.equivalentUnits / stock.initialUnits;
  const replenishment = getKqCommerceReplenishment(state, channel, nowMs);
  const availableEq = channel === "wholesale" && state.wholesale ? Math.max(0, state.wholesale.remainingEquivalentUnits)
    : replenishment ? (channel === "online" ? directBudget * demandFactor : shopBudget) * replenishment.availableFraction : channel === "online" ? Math.max(0, directBudget - (campaign?.directUsed ?? 0)) * demandFactor
    : channel === "cbd-shop" ? Math.max(0, shopBudget - (campaign?.shopUsed ?? 0)) : stock.remainingUnits * eqPerUnit;
  const maxUnits = reason ? 0 : Math.min(stock.remainingUnits, Math.max(0, Math.floor(availableEq / eqPerUnit + 1e-8)));
  if (!reason && maxUnits === 0) reason = channel === "wholesale" && state.wholesale
    ? "La capacité d’achat des grossistes est épuisée. Consulte la prochaine recharge au comptoir."
    : "Les commandes reviennent progressivement. Attends un peu ou choisis un autre circuit.";
  const units = clamp(Math.floor(Number.isFinite(requestedUnits) ? requestedUnits! : maxUnits), 0, maxUnits);
  const equivalentSold = round6(units * eqPerUnit);
  const protectedPrice = tier.guaranteedPolicy === "premium";
  const onlinePrice = Math.max(.6, (policy === "premium" ? 1.22 : policy === "discovery" ? .9 : 1) * (1 + tier.priceBonusPercent / 100)
    * (.7 + commercialQuality / 20) * (protectedPrice ? Math.max(1, eventFactor) : eventFactor * (1 - saturation)));
  const professionalPercent = channel === "cbd-shop" ? shopPricePercent
    : getKqWholesalePricePercent(stock.route, commercialQuality, campaign?.event);
  const boundedRawTariff = stock.route === "raw" && state.online?.version === 1 && channel !== "online";
  const oldUnitCents = salvage ? salesMultiplier * stock.baseUnitCents : channel === "online" ? salesMultiplier * stock.baseUnitCents * onlinePrice
    : professionalUnitCents(stock.baseUnitCents, professionalPercent, salesMultiplier);
  const baseUnitCents = round6(boundedRawTariff
    ? channel === "cbd-shop" ? shopAskCentsPerGram ?? getKqRawShopUnitCents()
      : commercialQuality >= 6.5 ? KQ_INDOOR_WHOLESALE_CENTS_PER_GRAM : Math.min(oldUnitCents, KQ_RAW_CLEARANCE_MAX_CENTS_PER_GRAM)
    : oldUnitCents);
  const customerRequest = state.online?.version === 1 && channel !== "online" && isKqCustomerDemandProduct(stock.route) && isKqCommerceStockMature(stock, storageNow)
    ? getKqActiveCustomerDemand(state.customerDemand, channel, stock.varietyCode, commercialQuality, storageNow) : null;
  const { unitCents, customerDemand } = getKqCustomerDemandPrice(baseUnitCents, units, customerRequest);
  // One cumulative ledger across all prices and channels prevents rounding arbitrage.
  const payoutExactAfter = accumulatePayoutExact(stock.payoutExact ?? 0, units, unitCents);
  const payoutRoundedAfter = Math.round(payoutExactAfter);
  const payoutCents = payoutRoundedAfter - (stock.payoutRounded ?? 0);
  const repExactAfter = round6(stock.repExact + calculateKqMarketReputation(stock.route, commercialQuality) * equivalentSold / stock.originalUnits * (channel === "online" ? 1 : channel === "cbd-shop" ? .5 : 0));
  const repRoundedAfter = Math.sign(repExactAfter) * Math.floor(Math.abs(repExactAfter) + .5);
  const reputationDelta = repRoundedAfter - stock.repRounded;
  const goodUnitsAfter = round6((campaign?.goodUnits ?? 0) + (channel === "online" && commercialQuality >= rule.gainFrom ? equivalentSold * salesMultiplier : 0));
  const disappointmentAfter = round6((campaign?.disappointmentUnits ?? 0) + (channel === "online" && commercialQuality < rule.neutralFrom
    ? equivalentSold * (commercialQuality < rule.neutralFrom - .5 ? .25 : .1) : 0));
  const clientsAfter = channel === "online" ? clamp((campaign?.clientsStart ?? 0) + Math.floor(Math.min(5 * salesMultiplier, goodUnitsAfter / capacity.baseUnits * 5))
    - Math.floor((campaign?.clientsStart ?? 0) * Math.min(.25, disappointmentAfter / capacity.baseUnits)), 0, capacity.maxClients) : state.clients;
  // Weighted equivalent mass has a common integer denominator: no per-sale rounding of partners.
  const shopGoodUnitsAfter = round6((campaign?.shopGoodUnits ?? 0) + (channel === "cbd-shop" ? equivalentSold * shopBand.recruitmentWeight * salesMultiplier : 0));
  const shopBadUnitsAfter = round6((campaign?.shopBadUnits ?? 0) + (channel === "cbd-shop" ? equivalentSold * shopBand.churnWeight : 0));
  const recruitment = round6((campaign?.shopRecruitmentStart ?? 0) + Math.min(KQ_SHOP_PROGRESS_UNITS * salesMultiplier, shopGoodUnitsAfter));
  const churn = round6((campaign?.shopChurnStart ?? 0) + Math.min(Math.max(1, Math.ceil(shopPartnersStart / 4)) * KQ_SHOP_PROGRESS_UNITS, shopBadUnitsAfter));
  const partnersGained = Math.floor(recruitment / KQ_SHOP_PROGRESS_UNITS);
  const partnersLost = Math.floor(churn / KQ_SHOP_PROGRESS_UNITS);
  const shopPartnersAfter = channel === "cbd-shop" ? Math.max(0, shopPartnersStart + partnersGained - partnersLost) : state.shopPartners ?? 0;
  const shopRecruitmentAfter = channel === "cbd-shop" ? round6(recruitment % KQ_SHOP_PROGRESS_UNITS) : state.shopRecruitment ?? 0;
  const shopChurnAfter = channel === "cbd-shop" ? round6(churn % KQ_SHOP_PROGRESS_UNITS) : state.shopChurn ?? 0;
  const satisfaction: KqCustomerSatisfaction = channel === "wholesale" ? "not-applicable"
    : channel === "cbd-shop" ? shopBand.satisfaction
    : commercialQuality >= rule.gainFrom ? "satisfied" : commercialQuality >= rule.neutralFrom ? "neutral" : "disappointed";
  const message = boundedRawTariff ? channel === "cbd-shop"
    ? `${shopBand.label} : reprise à ${(unitCents / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €/g${customerDemand ? `, dont ${customerDemand.units / 10} g à +${customerDemand.bonusPercent} %` : ""}. Le réseau augmente les volumes achetés. Paiement immédiat.`
    : `Reprise à ${(unitCents / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €/g${customerDemand ? `, dont ${customerDemand.units / 10} g à +${customerDemand.bonusPercent} %` : ""}, sans gain de réputation. Une vente en volume à tarif réduit.`
    : channel === "wholesale" ? salvage ? "Reprise au tarif industriel, sans gain de réputation."
    : `Reprise à ${getKqWholesalePricePercent(stock.route, commercialQuality, campaign?.event)} % du tarif de référence, sans gain de réputation. La fleur brute dès 6,5/10 bénéficie du tarif commercial.`
    : channel === "cbd-shop" ? `${shopBand.label} : reprise à ${shopPricePercent} % du tarif de référence. ${shopBand.churnWeight ? "Ces livraisons fragilisent tes partenariats." : shopBand.recruitmentWeight ? "Ces livraisons construisent ton réseau de boutiques." : "Ces livraisons maintiennent tes partenariats."}`
    : commercialQuality < rule.neutralFrom ? "Une livraison décevante peut faire partir des clients. La perte dépend du volume livré."
    : protectedPrice ? "Ta réputation protège le prix, mais les commandes restent limitées." : "Les bons lots fidélisent ta clientèle. Sa progression est limitée sur 24 heures.";
  return { ...(customerDemand ? { customerDemand } : {}), ...(boundedRawTariff ? { retailPriceCentsPerKg: Math.round(unitCents * 1000) } : {}), shopPartnersBefore: state.shopPartners ?? 0, shopPartnersAfter, shopRecruitmentAfter, shopChurnAfter, shopGoodUnitsAfter, shopBadUnitsAfter, shopPricePercent, satisfaction, clientsBefore: state.clients, channel, policy, units, maxUnits, unitCents, payoutCents, payoutExactAfter, payoutRoundedAfter, directCost: channel === "online" ? round6(equivalentSold / demandFactor) : 0,
    shopCost: channel === "cbd-shop" ? equivalentSold : 0, equivalentSold, repExactAfter, repRoundedAfter, reputationDelta,
    goodUnitsAfter, disappointmentAfter, clientsAfter, reason, message };
}

// Business demand is expressed in unboosted capacity units. Advertising increases
// capacity and refill speed but never deletes consumption already recorded.
// Callers advance the server snapshot with a monotonic clock, not the device date.
export function getKqCommerceReplenishment(state: KqCommerceState, channel: KqSalesChannel, nowMs?: number) {
  if (!state.demand || channel === "wholesale") return null;
  const at = Date.parse(state.demand.updatedAt);
  const now = Math.max(at, nowMs ?? Date.parse(state.demand.serverNow));
  const nominalMs = KQ_DEMAND_REFILL_MS[channel];
  const clock = state.gameClockCutoverAt ? Date.parse(state.gameClockCutoverAt) : NaN;
  const cutover = Number.isFinite(clock) ? clock : undefined;
  const elapsed = (from: number, to: number) => Number.isFinite(from) && Number.isFinite(to) ? kqGameElapsedMs(from, to, cutover) : 0;
  const wait = (from: number, gameMs: number) => kqGameDeadlineMs(from, gameMs, cutover) - from;
  const durationMs = wait(now, nominalMs);
  if (channel === "online" && state.business) {
    const multiplier = getKqAdvertisingMultiplier(state.business, now);
    const ad = state.business.advertising;
    const boostEnd = ad && state.business.shop.active
      ? Math.min(Date.parse(ad.endsAt), Date.parse(state.business.shop.paidUntil ?? "")) : at;
    const boostStart = ad ? Math.max(at, Date.parse(ad.startedAt)) : at;
    const extraRate = ad && state.business.shop.active ? ad.boostPercent / 100 : 0;
    const boostedElapsed = elapsed(boostStart, Math.min(now, boostEnd));
    const remainingDebt = Math.max(0, state.demand.onlineDebt - (elapsed(at, now) + boostedElapsed * extraRate) / nominalMs);
    const boostedTimeLeft = multiplier > 1 ? Math.max(0, boostEnd - now) : 0;
    const boostedRecovery = elapsed(now, now + boostedTimeLeft) * multiplier / nominalMs;
    const remainingMs = remainingDebt <= boostedRecovery ? wait(now, remainingDebt * nominalMs / multiplier)
      : boostedTimeLeft + wait(now + boostedTimeLeft, (remainingDebt - boostedRecovery) * nominalMs);
    return { availableFraction: clamp(1 - remainingDebt / multiplier, 0, 1), remainingMs, durationMs };
  }
  const initialDebt = clamp(channel === "online" ? state.demand.onlineDebt : state.demand.shopDebt, 0, 1);
  const remainingGameMs = Math.max(0, initialDebt * nominalMs - elapsed(at, now));
  return { availableFraction: clamp(1 - remainingGameMs / nominalMs, 0, 1), remainingMs: wait(now, remainingGameMs), durationMs };
}
