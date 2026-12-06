import { readRequestBody } from "@/lib/body-size-guard";
import { NextResponse } from "next/server";
import {
  beginCheckoutAttempt,
  completeCheckoutAttempt,
  createCheckoutFingerprint,
  failCheckoutAttempt,
  findRecordedSwissBitcoinCheckout,
  swissBitcoinOrderPath,
} from "@/lib/checkout-attempt";
import {
  getCurrentCustomerSessionByBackend,
  previewPromoCodeByBackend,
} from "@/lib/customer-backend";
import { getCustomerCheckoutEligibility } from "@/lib/customer-checkout-eligibility";
import { readPublicStoreByBackend } from "@/lib/data-backend";
import { INVOICE_SETTINGS } from "@/lib/invoice-config";
import { buildLoyaltySummaryWithBonus } from "@/lib/loyalty";
import {
  getBadgeDiscountPercent,
  getBadgeHomeDeliveryFeeEur,
  getBadgeRelayFreeShippingThreshold,
} from "@/lib/loyalty-tier-benefits";
import { computeLotteryTicketBreakdown } from "@/lib/lottery-ticket-calculations";
import {
  getRedeemableLotteryRewardClaimBenefitByBackend,
  getLotteryConfigByBackend,
  reserveLotteryRewardClaimForOrderByBackend,
} from "@/lib/lottery-backend";
import {
  appendOrderByBackend,
  archiveIncompleteOrderByBackend,
  getCustomerOrdersForLoyaltyByBackend,
} from "@/lib/order-backend";
import type { AppendOrderInput } from "@/lib/orders-types";
import { getAvailableQuantity } from "@/lib/product-stock";
import {
  computeReferralFirstOrderDiscountAmount,
  REFERRAL_FIRST_ORDER_AUTO_DISCOUNT_CODE,
  REFERRAL_FIRST_ORDER_AUTO_DISCOUNT_PERCENT,
} from "@/lib/referral-first-order-discount";
import { isReferralFirstOrderDiscountEligibleByBackend } from "@/lib/referral-backend";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import {
  computeShippingFee,
  getShippingPricingConfig,
  type DeliveryMethod,
} from "@/lib/shipping";
import { normalizeShippingCountryCode } from "@/lib/shipping-country";
import { normalizeShippingPhone } from "@/lib/shipping-phone";
import { applyDiscountOnLines, computeFromTtc, computeOrderTaxTotals, distributePackDiscount, sanitizeOrderVatRate } from "@/lib/tax";
import { isSwissBitcoinPayEnabled } from "@/lib/swiss-bitcoin-pay";
import { isSattleShopEnabled, wantsSattleShop } from "@/lib/sattle-lightning";
import { prepareSwissBitcoinPayment } from "@/lib/swiss-bitcoin-pay-service";
import {
  buildVivaCheckoutUrl,
  createVivaCheckoutOrder,
  getVivaAccessToken,
  getVivaConfig,
} from "@/lib/viva-payment";
import type { CmsStore } from "@/types/store";

type CheckoutItemPayload = {
  id: string;
  quantity: number;
  name?: string;
  price?: number;
};

function checkoutMethodConflict(orderId: string, recordedBitcoin: boolean) {
  const resumeUrl = recordedBitcoin
    ? swissBitcoinOrderPath(orderId)
    : `/api/account/orders/${encodeURIComponent(orderId)}/resume-payment`;
  return NextResponse.json({
    code: "checkout_method_conflict",
    orderId,
    resumeUrl,
    error: "Une session est déjà ouverte avec un autre moyen de paiement.",
  }, { status: 409 });
}

type CheckoutPayload = {
  action?: "checkout" | "validate_promo" | "validate_reward_claim";
  paymentMethod?: "card" | "bitcoin_lightning";
  amount?: number;
  itemsCount?: number;
  items?: CheckoutItemPayload[];
  shippingName?: string;
  shippingEmail?: string;
  shippingPhone?: string;
  shippingAddress?: string;
  shippingCity?: string;
  shippingPostalCode?: string;
  shippingCountry?: string;
  deliveryMethod?: DeliveryMethod;
  deliveryFeeEur?: number;
  relayId?: string;
  relayName?: string;
  relayAddress?: string;
  relayPostalCode?: string;
  relayCity?: string;
  relayCountry?: string;
  promoCode?: string;
  lotteryRewardClaimId?: string;
  checkoutAttemptId?: string;
};

type VivaSummaryItem = {
  name: string;
  quantity: number;
};

function buildVivaItemSummary(items: VivaSummaryItem[]): {
  customerTrns: string;
  merchantTrns: string;
} {
  const lines = items
    .map((item) => `${Math.max(1, item.quantity)}x ${sanitizeText(item.name, 80) || "Article"}`)
    .filter(Boolean);

  const joined = lines.join(" | ");
  const customerTrns = `Articles: ${joined}`.slice(0, 255);
  const merchantTrns = `Panier: ${joined}`.slice(0, 512);

  return {
    customerTrns: customerTrns || "Articles boutique",
    merchantTrns: merchantTrns || "Commande boutique",
  };
}

type ResolvedCheckoutItem = {
  id: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  vatRate: 5.5 | 20;
  bonusPoints?: number;
  parentPackId?: string;
  parentPackName?: string;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function resolveCheckoutItems(
  items: CheckoutItemPayload[],
  storeOverride?: Pick<CmsStore, "products">,
): Promise<ResolvedCheckoutItem[]> {
  if (items.length > 50) {
    throw new Error("Le panier contient trop de lignes.");
  }

  const seenItemIds = new Set<string>();
  const normalizedPayloadItems = items
    .map((item) => ({
      id: sanitizeText(item.id, 120),
      quantity:
        Number.isFinite(item.quantity) && Number(item.quantity) > 0 && Number(item.quantity) <= 99
          ? Math.floor(Number(item.quantity))
          : 0,
    }))
    .filter((item) => item.id && item.quantity > 0)
    .map((item) => {
      if (seenItemIds.has(item.id)) {
        throw new Error(`Ligne dupliquee dans le panier: ${item.id}`);
      }
      seenItemIds.add(item.id);
      return item;
    });

  if (normalizedPayloadItems.length === 0) {
    return [];
  }

  const store = storeOverride ?? (await readPublicStoreByBackend());
  const productsById = new Map(store.products.map((product) => [product.id, product]));

  const resolvedItems: ResolvedCheckoutItem[] = [];
  for (const item of normalizedPayloadItems) {
    const parts = item.id.split("::");
    const [baseProductIdRaw, variantIdRaw] = parts;
    const baseProductId = sanitizeText(baseProductIdRaw, 120);
    const selectedVariantId = sanitizeText(variantIdRaw, 120);
    if (parts.length > 2 || (parts.length === 2 && !selectedVariantId)
      || item.id !== `${baseProductId}${selectedVariantId ? `::${selectedVariantId}` : ""}`) {
      throw new Error("Reference produit invalide.");
    }
    const product = productsById.get(baseProductId);
    if (!product) {
      throw new Error(`Produit inconnu: ${item.id}`);
    }

    if (Array.isArray(product.variantOptions) && product.variantOptions.length > 0 && !selectedVariantId) {
      throw new Error(`Selectionne une variante pour le produit: ${product.name}`);
    }

    const selectedVariant =
      selectedVariantId && Array.isArray(product.variantOptions)
        ? product.variantOptions.find((variant) => variant.id === selectedVariantId)
        : undefined;

    if (selectedVariantId && !selectedVariant) {
      throw new Error(`Variante inconnue pour le produit: ${product.name}`);
    }

    if (selectedVariant && (selectedVariant.enabled === false || selectedVariant.inStock === false)) {
      throw new Error(`Variante en rupture pour le produit: ${product.name}`);
    }

    const unitPrice = selectedVariant
      ? Number(selectedVariant.price)
      : Number.isFinite(product.price)
        ? Number(product.price)
        : 0;
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      throw new Error(`Prix invalide pour le produit: ${product.name}`);
    }

    if (product.isPack && Array.isArray(product.packProductIds) && product.packProductIds.length > 0) {
      const components = product.packProductIds
        .map((componentId) => productsById.get(componentId))
        .filter((component): component is NonNullable<typeof component> => Boolean(component && !component.isPack));

      if (components.length > 0) {
        const distributedComponents = distributePackDiscount(
          components.map((component) => ({
            price: component.price,
            vatRate: sanitizeOrderVatRate(component.vatRate),
          })),
          unitPrice,
        );

        for (let componentIndex = 0; componentIndex < components.length; componentIndex += 1) {
          const component = components[componentIndex];
          // Packs currently store component product IDs, without a variant choice.
          // Never silently sell/decrement a different SKU at the base price.
          if (component.variantOptions?.length) {
            throw new Error(`Ce pack contient un produit necessitant une variante: ${component.name}`);
          }
          const distributed = distributedComponents[componentIndex];
          if (!distributed || distributed.priceTtc <= 0) {
            continue;
          }

          const availableComponentQuantity = getAvailableQuantity(component, "");
          if (availableComponentQuantity !== null && availableComponentQuantity < item.quantity) {
            throw new Error(`Stock insuffisant pour ${component.name}.`);
          }

          const safeComponentUnitPrice = Number(distributed.priceTtc.toFixed(2));
          resolvedItems.push({
            id: component.id,
            name: sanitizeText(component.name, 120) || "Produit",
            unitPrice: safeComponentUnitPrice,
            quantity: item.quantity,
            lineTotal: Number((safeComponentUnitPrice * item.quantity).toFixed(2)),
            vatRate: sanitizeOrderVatRate(distributed.vatRate),
            bonusPoints: component.bonusPoints,
            parentPackId: product.id,
            parentPackName: sanitizeText(product.name, 120) || "Pack",
          });
        }
        continue;
      }
    }

    const availableQuantity = getAvailableQuantity(product, selectedVariantId);
    if (availableQuantity !== null && availableQuantity < item.quantity) {
      throw new Error(`Stock insuffisant pour ${product.name}.`);
    }

    resolvedItems.push({
      id: selectedVariantId ? `${product.id}::${selectedVariantId}` : product.id,
      name: sanitizeText(
        selectedVariant ? `${product.name} - ${selectedVariant.label}` : product.name,
        120,
      ) || "Produit",
      unitPrice,
      quantity: item.quantity,
      lineTotal: Number((unitPrice * item.quantity).toFixed(2)),
      vatRate: sanitizeOrderVatRate(product.vatRate),
      bonusPoints: product.bonusPoints,
    });
  }

  return resolvedItems;
}

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().slice(0, maxLength);
}

function sanitizePhone(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .trim()
    .replace(/[^\d+().\-\s]/g, "")
    .slice(0, 40);
}

function sanitizePromoCode(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().toUpperCase().slice(0, 24);
}

function sanitizeLotteryRewardClaimId(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  const claimId = value.trim();
  return UUID_PATTERN.test(claimId) ? claimId : "";
}

function sanitizeDeliveryMethod(value: unknown): DeliveryMethod {
  return value === "relay" ? "relay" : "home";
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "Format de requete invalide." }, { status: 415 });
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > 65_536) {
    return NextResponse.json({ error: "Requete trop volumineuse." }, { status: 413 });
  }

  let payload: CheckoutPayload;
  try {
    const boundedBody = await readRequestBody(request);
    if (!boundedBody.ok) return boundedBody.response;
    const rawBody = await boundedBody.body.text();
    if (rawBody.length > 65_536) {
      return NextResponse.json({ error: "Requete trop volumineuse." }, { status: 413 });
    }
    payload = JSON.parse(rawBody) as CheckoutPayload;
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const action = payload.action ?? "checkout";
  if (action !== "checkout" && action !== "validate_promo" && action !== "validate_reward_claim") {
    return NextResponse.json({ error: "Action checkout invalide." }, { status: 400 });
  }
  const isTaxable = INVOICE_SETTINGS.vatMode === "taxable";
  const session = await getCurrentCustomerSessionByBackend();
  const customerId = session?.customerId;
  const customer = session?.customer ?? null;
  const promoCode = sanitizePromoCode(payload.promoCode);
  const lotteryRewardClaimId = sanitizeLotteryRewardClaimId(payload.lotteryRewardClaimId);
  const checkoutAttemptId = sanitizeText(payload.checkoutAttemptId, 64);
  const ip = getRequestIp(request);

  const validationRateLimit = await hitRateLimit({
    key: `checkout_validation:${customerId ?? ip}:${ip}`,
    windowSeconds: 60,
    maxHits: 30,
  });
  if (!validationRateLimit.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Reessaie dans un instant." },
      {
        status: 429,
        headers: { "Retry-After": String(validationRateLimit.retryAfterSeconds) },
      },
    );
  }

  if (action === "validate_promo") {
    if (!promoCode) {
      return NextResponse.json({ error: "Code promo manquant." }, { status: 400 });
    }
    if (!customerId) {
      return NextResponse.json(
        { error: "Connecte-toi pour utiliser un code promo personnel." },
        { status: 401 },
      );
    }

    const promo = await previewPromoCodeByBackend(customerId, promoCode);
    if (!promo) {
      return NextResponse.json({ error: "Code promo invalide ou déjà utilisé." }, { status: 400 });
    }

    const store = await readPublicStoreByBackend();
    const customerOrders = await getCustomerOrdersForLoyaltyByBackend({
      customerId,
      customerEmail: customer?.email ?? "",
    });
    const loyaltySummary = buildLoyaltySummaryWithBonus(
      customerOrders,
      customer?.loyaltyPoints ?? 0,
      customer?.loyaltyPointsSpent ?? 0,
    );
    const badgeDiscountPercent = loyaltySummary.currentBadge.unlocked
      ? getBadgeDiscountPercent(store.content.profile, loyaltySummary.currentBadge.id)
      : 0;

    const payloadItems = Array.isArray(payload.items) ? payload.items : [];
    let subtotal = Number.isFinite(payload.amount) ? Number(payload.amount) : 0;

    if (payloadItems.length > 0) {
      try {
        const resolvedItems = await resolveCheckoutItems(payloadItems, store);
        subtotal = resolvedItems.reduce((total, item) => total + item.lineTotal, 0);
      } catch (error) {
        return NextResponse.json(
          { error: error instanceof Error ? error.message : "Panier invalide." },
          { status: 400 },
        );
      }
    }

    if (!Number.isFinite(subtotal) || subtotal <= 0) {
      return NextResponse.json({ error: "Montant invalide." }, { status: 400 });
    }

    const safeSubtotal = Number(subtotal.toFixed(2));
    const badgeDiscountAmount = Number(((safeSubtotal * badgeDiscountPercent) / 100).toFixed(2));
    const subtotalAfterBadge = Number(Math.max(safeSubtotal - badgeDiscountAmount, 0).toFixed(2));
    const promoDiscountAmount = Number(((subtotalAfterBadge * promo.discountPercent) / 100).toFixed(2));
    const discountedTotal = Number(Math.max(subtotalAfterBadge - promoDiscountAmount, 0).toFixed(2));

    return NextResponse.json({
      valid: true,
      code: promo.code,
      promoDiscountPercent: promo.discountPercent,
      promoDiscountAmount,
      badgeDiscountPercent,
      badgeDiscountAmount,
      discountPercent: promo.discountPercent,
      discountAmount: Number((promoDiscountAmount + badgeDiscountAmount).toFixed(2)),
      discountedTotal,
    });
  }

  if (action === "validate_reward_claim") {
    if (!customerId) {
      return NextResponse.json(
        { error: "Connecte-toi pour utiliser cette récompense." },
        { status: 401 },
      );
    }

    if (!lotteryRewardClaimId) {
      return NextResponse.json({ error: "Lot manquant." }, { status: 400 });
    }

    const store = await readPublicStoreByBackend();
    const customerOrders = await getCustomerOrdersForLoyaltyByBackend({
      customerId,
      customerEmail: customer?.email ?? "",
    });
    const loyaltySummary = buildLoyaltySummaryWithBonus(
      customerOrders,
      customer?.loyaltyPoints ?? 0,
      customer?.loyaltyPointsSpent ?? 0,
    );
    const badgeDiscountPercent = loyaltySummary.currentBadge.unlocked
      ? getBadgeDiscountPercent(store.content.profile, loyaltySummary.currentBadge.id)
      : 0;

    const payloadItems = Array.isArray(payload.items) ? payload.items : [];
    let subtotal = Number.isFinite(payload.amount) ? Number(payload.amount) : 0;

    if (payloadItems.length > 0) {
      try {
        const resolvedItems = await resolveCheckoutItems(payloadItems, store);
        subtotal = resolvedItems.reduce((total, item) => total + item.lineTotal, 0);
      } catch (error) {
        return NextResponse.json(
          { error: error instanceof Error ? error.message : "Panier invalide." },
          { status: 400 },
        );
      }
    }

    if (!Number.isFinite(subtotal) || subtotal <= 0) {
      return NextResponse.json({ error: "Montant invalide." }, { status: 400 });
    }

    const rewardClaimBenefit = await getRedeemableLotteryRewardClaimBenefitByBackend({
      userId: customerId,
      claimId: lotteryRewardClaimId,
    });
    if (!rewardClaimBenefit) {
      return NextResponse.json({ error: "Récompense invalide ou déjà utilisée." }, { status: 400 });
    }

    const safeSubtotal = Number(subtotal.toFixed(2));
    const badgeDiscountAmount = Number(((safeSubtotal * badgeDiscountPercent) / 100).toFixed(2));
    const subtotalAfterBadge = Number(Math.max(safeSubtotal - badgeDiscountAmount, 0).toFixed(2));
    const isDiscount = rewardClaimBenefit.rewardType === "discount";
    const lotteryDiscountPercent = isDiscount
      ? (rewardClaimBenefit.discountPercent ?? 0)
      : 0;
    const lotteryDiscountAmount = Number(
      ((subtotalAfterBadge * lotteryDiscountPercent) / 100).toFixed(2),
    );
    const discountedTotal = Number(Math.max(subtotalAfterBadge - lotteryDiscountAmount, 0).toFixed(2));

    return NextResponse.json({
      valid: true,
      claimId: rewardClaimBenefit.claimId,
      rewardType: rewardClaimBenefit.rewardType,
      rewardTitle: rewardClaimBenefit.title,
      rewardDescription: rewardClaimBenefit.description,
      generatedCode: rewardClaimBenefit.generatedCode,
      giftLabel:
        rewardClaimBenefit.rewardType === "gift"
          ? rewardClaimBenefit.giftLabel
          : undefined,
      lotteryDiscountPercent,
      lotteryDiscountAmount,
      badgeDiscountPercent,
      badgeDiscountAmount,
      discountedTotal,
    });
  }

  const payloadItems = Array.isArray(payload.items) ? payload.items : [];
  if (payloadItems.length === 0) {
    return NextResponse.json({ error: "Panier invalide." }, { status: 400 });
  }
  if (!customerId || !customer) {
    return NextResponse.json({ error: "Connexion requise pour commander." }, { status: 401 });
  }
  if (!UUID_PATTERN.test(checkoutAttemptId)) {
    return NextResponse.json(
      { error: "Session de paiement invalide. Recharge la page puis reessaie." },
      { status: 400 },
    );
  }

  const rateLimitKey = `checkout_viva:${customerId}:${ip}`;
  const rl = await hitRateLimit({ key: rateLimitKey, windowSeconds: 60, maxHits: 5 });
  if (!rl.allowed) {
    logRateLimitRejection({
      endpoint: "POST /api/checkout/viva",
      key: rateLimitKey,
      ip,
      actorEmail: customer.email,
      retryAfterSeconds: rl.retryAfterSeconds,
      maxHits: 5,
      windowSeconds: 60,
    });

    return NextResponse.json({ error: "Trop de requetes." }, { status: 429 });
  }

  const checkoutEligibility = getCustomerCheckoutEligibility(customer);
  if (!checkoutEligibility.allowed) {
    return NextResponse.json(
      { error: checkoutEligibility.error },
      { status: 403 },
    );
  }

  const paymentMethod = payload.paymentMethod ?? "card";
  if (paymentMethod !== "card" && paymentMethod !== "bitcoin_lightning") {
    return NextResponse.json({ error: "Moyen de paiement invalide." }, { status: 400 });
  }
  const wantsBitcoin = paymentMethod === "bitcoin_lightning";
  const bitcoinEnabled = wantsSattleShop() ? isSattleShopEnabled() : isSwissBitcoinPayEnabled();
  try {
    const saved = await findRecordedSwissBitcoinCheckout(checkoutAttemptId, customerId);
    if (saved) {
      return wantsBitcoin
        ? NextResponse.json({ orderId: saved.orderId, redirectUrl: saved.checkoutUrl, resumed: true })
        : checkoutMethodConflict(saved.orderId, true);
    }
  } catch {
    return NextResponse.json({ error: "Session de paiement temporairement indisponible." }, { status: 503 });
  }
  if (wantsBitcoin && !bitcoinEnabled) {
    return NextResponse.json(
      { error: "Le paiement Bitcoin est indisponible. Tu peux régler ta commande par carte." },
      { status: 503 },
    );
  }

  const store = await readPublicStoreByBackend();

  let resolvedItems: ResolvedCheckoutItem[];
  try {
    resolvedItems = await resolveCheckoutItems(payloadItems, store);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Panier invalide." },
      { status: 400 },
    );
  }

  if (resolvedItems.length === 0) {
    return NextResponse.json({ error: "Panier invalide." }, { status: 400 });
  }

  const customerOrders = await getCustomerOrdersForLoyaltyByBackend({
    customerId,
    customerEmail: customer.email,
  });
  const loyaltySummary = buildLoyaltySummaryWithBonus(
    customerOrders,
    customer.loyaltyPoints ?? 0,
    customer.loyaltyPointsSpent ?? 0,
  );
  const badgeDiscountPercent = loyaltySummary.currentBadge.unlocked
    ? getBadgeDiscountPercent(store.content.profile, loyaltySummary.currentBadge.id)
    : 0;
  const badgeRelayFreeShippingThreshold = getBadgeRelayFreeShippingThreshold(
    loyaltySummary.currentBadge.id,
    loyaltySummary.currentBadge.unlocked,
  );
  const badgeHomeDeliveryFeeEur = getBadgeHomeDeliveryFeeEur(
    loyaltySummary.currentBadge.id,
    loyaltySummary.currentBadge.unlocked,
  );

  const preDiscountSubtotal = Number(
    resolvedItems.reduce((total, item) => total + item.lineTotal, 0).toFixed(2),
  );
  const serverItemsCount = resolvedItems.reduce((total, item) => total + item.quantity, 0);

  if (preDiscountSubtotal <= 0 || serverItemsCount <= 0) {
    return NextResponse.json({ error: "Panier invalide." }, { status: 400 });
  }

  const shippingName =
    sanitizeText(payload.shippingName, 120) ||
    (customer ? `${customer.firstName} ${customer.lastName}`.trim() : "");
  const shippingEmail = sanitizeText(payload.shippingEmail, 120) || customer?.email || "";
  const shippingPhoneInput = sanitizeText(payload.shippingPhone, 40);
  const requestedDeliveryMethod = sanitizeDeliveryMethod(payload.deliveryMethod);
  const shippingAddressInput = sanitizeText(payload.shippingAddress, 180) || customer?.address || "";
  const shippingCity = sanitizeText(payload.shippingCity, 120) || customer?.city || "";
  const shippingPostalCode =
    sanitizeText(payload.shippingPostalCode, 16) || customer?.postalCode || "";
  const shippingCountry = normalizeShippingCountryCode(
    sanitizeText(payload.shippingCountry, 80) || customer?.country || "France",
  );
  const relayId = sanitizeText(payload.relayId, 120);
  const relayName = sanitizeText(payload.relayName, 180);
  const relayAddress = sanitizeText(payload.relayAddress, 200);
  const relayCity = sanitizeText(payload.relayCity, 120);
  const relayPostalCode = sanitizeText(payload.relayPostalCode, 16);
  const relayCountry = normalizeShippingCountryCode(
    sanitizeText(payload.relayCountry, 80) || shippingCountry,
  );
  const shippingCountryCode = shippingCountry;
  const shippingPhoneRaw = shippingPhoneInput || customer?.phone || "";
  const shippingPhoneCountry = shippingPhoneInput
    ? shippingCountry
    : normalizeShippingCountryCode(customer?.country) || shippingCountry;
  const shippingPhone = shippingCountry === "FR" || shippingCountry === "BE"
    ? normalizeShippingPhone(shippingPhoneRaw, shippingPhoneCountry)
    : sanitizePhone(shippingPhoneRaw);

  if (
    !shippingName ||
    !shippingEmail ||
    !shippingPhoneRaw ||
    (requestedDeliveryMethod === "home" &&
      (!shippingCity || !shippingPostalCode || !shippingCountry))
  ) {
    return NextResponse.json(
      { error: "Informations de livraison manquantes." },
      { status: 400 },
    );
  }

  if (
    !EMAIL_PATTERN.test(shippingEmail) ||
    shippingPhone.replace(/\D/g, "").length < 8 ||
    !/^[A-Za-z0-9 -]{3,16}$/.test(
      requestedDeliveryMethod === "relay" ? relayPostalCode : shippingPostalCode,
    ) ||
    !shippingCountryCode ||
    (requestedDeliveryMethod === "relay" && !relayCountry)
  ) {
    return NextResponse.json(
      { error: "Email, telephone, code postal ou pays invalide." },
      { status: 400 },
    );
  }

  if (requestedDeliveryMethod === "relay" && relayCountry !== shippingCountryCode) {
    return NextResponse.json(
      { error: "Le Point Relais doit se trouver dans le pays de livraison sélectionné." },
      { status: 400 },
    );
  }

  if (requestedDeliveryMethod === "home" && !shippingAddressInput) {
    return NextResponse.json(
      { error: "Adresse de livraison manquante." },
      { status: 400 },
    );
  }

  if (
    requestedDeliveryMethod === "relay" &&
    (!relayId || !relayName || !relayAddress || !relayCity || !relayPostalCode)
  ) {
    return NextResponse.json(
      { error: "Point Relais incomplet. Selectionne un relais avant paiement." },
      { status: 400 },
    );
  }

  const shippingAddress =
    requestedDeliveryMethod === "relay" ? relayAddress : shippingAddressInput;

  const config = wantsBitcoin ? null : getVivaConfig();
  const basicAuthConfigured = Boolean(
    process.env.VIVA_MERCHANT_ID?.trim() && process.env.VIVA_API_KEY?.trim(),
  );

  if (config && !config.isConfigured) {
    const message = basicAuthConfigured
      ? "Les identifiants Merchant/API Viva servent a l'annulation mais ne suffisent pas au paiement. Configure aussi VIVA_CLIENT_ID, VIVA_CLIENT_SECRET et VIVA_SOURCE_CODE."
      : "Paiement carte temporairement indisponible: configuration securisee incomplete.";
    console.error("Viva configuration error:", config.configurationError);
    return NextResponse.json({ error: message }, { status: 503 });
  }

  if (promoCode && lotteryRewardClaimId) {
    return NextResponse.json(
      { error: "Le code promo et la récompense ne sont pas cumulables." },
      { status: 400 },
    );
  }

  let appliedPromo:
    | {
        code: string;
        discountPercent: number;
        discountAmount: number;
        consumeCode?: boolean;
      }
    | null = null;
  let appliedRewardClaim:
    | {
        claimId: string;
        title: string;
        description: string;
        rewardType: "discount" | "gift";
        discountPercent: number;
        discountAmount: number;
        giftLabel?: string;
      }
    | null = null;
  let requestedDiscountAmount = 0;
  const requestedBadgeDiscountAmount = Number(
    ((preDiscountSubtotal * badgeDiscountPercent) / 100).toFixed(2),
  );
  requestedDiscountAmount = requestedBadgeDiscountAmount;
  const subtotalAfterBadge = Number(
    Math.max(preDiscountSubtotal - requestedBadgeDiscountAmount, 0).toFixed(2),
  );

  if (promoCode) {
    if (!customerId) {
      return NextResponse.json(
        { error: "Connecte-toi pour utiliser un code promo personnel." },
        { status: 401 },
      );
    }

    const promo = await previewPromoCodeByBackend(customerId, promoCode);
    if (!promo) {
      return NextResponse.json(
        { error: "Code promo invalide ou déjà utilisé." },
        { status: 400 },
      );
    }

    const discountAmount = Number(((subtotalAfterBadge * promo.discountPercent) / 100).toFixed(2));
    appliedPromo = {
      code: promo.code,
      discountPercent: promo.discountPercent,
      discountAmount,
    };
    requestedDiscountAmount = Number((requestedBadgeDiscountAmount + discountAmount).toFixed(2));
  }

  if (lotteryRewardClaimId) {
    if (!customerId) {
      return NextResponse.json(
        { error: "Connecte-toi pour utiliser cette récompense." },
        { status: 401 },
      );
    }

    const rewardClaimBenefit = await getRedeemableLotteryRewardClaimBenefitByBackend({
      userId: customerId,
      claimId: lotteryRewardClaimId,
    });
    if (!rewardClaimBenefit) {
      return NextResponse.json(
        { error: "Récompense invalide ou déjà utilisée." },
        { status: 400 },
      );
    }

    const isDiscount = rewardClaimBenefit.rewardType === "discount";
    const discountPercent = isDiscount
      ? (rewardClaimBenefit.discountPercent ?? 0)
      : 0;
    const discountAmount = Number(((subtotalAfterBadge * discountPercent) / 100).toFixed(2));
    appliedRewardClaim = {
      claimId: rewardClaimBenefit.claimId,
      title: rewardClaimBenefit.title,
      description: rewardClaimBenefit.description,
      rewardType: rewardClaimBenefit.rewardType,
      discountPercent,
      discountAmount,
      giftLabel: rewardClaimBenefit.rewardType === "gift"
        ? rewardClaimBenefit.giftLabel
        : undefined,
    };
    requestedDiscountAmount = Number((requestedBadgeDiscountAmount + discountAmount).toFixed(2));
  }

  if (!appliedPromo && !appliedRewardClaim && customerId) {
    const isReferralAutoDiscountEligible = await isReferralFirstOrderDiscountEligibleByBackend({
      userId: customerId,
      hasManualDiscount: false,
    });

    if (isReferralAutoDiscountEligible) {
      const discountAmount = computeReferralFirstOrderDiscountAmount(
        subtotalAfterBadge,
        REFERRAL_FIRST_ORDER_AUTO_DISCOUNT_PERCENT,
      );
      appliedPromo = {
        code: REFERRAL_FIRST_ORDER_AUTO_DISCOUNT_CODE,
        discountPercent: REFERRAL_FIRST_ORDER_AUTO_DISCOUNT_PERCENT,
        discountAmount,
        consumeCode: false,
      };
      requestedDiscountAmount = Number((requestedBadgeDiscountAmount + discountAmount).toFixed(2));
    }
  }

  let finalizedItems = resolvedItems;
  if (requestedDiscountAmount > 0) {
    const discountedLineTotals = applyDiscountOnLines(
      resolvedItems.map((item) => ({ lineTotal: item.lineTotal })),
      requestedDiscountAmount,
    );
    finalizedItems = resolvedItems.map((item, index) => {
      const lineTotal = discountedLineTotals[index] ?? item.lineTotal;
      return {
        ...item,
        lineTotal,
        unitPrice: Number((lineTotal / item.quantity).toFixed(4)),
      };
    });
  }

  const itemsTotalAmount = Number(
    finalizedItems.reduce((total, item) => total + item.lineTotal, 0).toFixed(2),
  );
  const effectiveDiscountAmount = Number(
    Math.max(preDiscountSubtotal - itemsTotalAmount, 0).toFixed(2),
  );
  const shippingPricingConfig = getShippingPricingConfig();
  const shippingFee = computeShippingFee({
    method: requestedDeliveryMethod,
    subtotalAfterDiscount: itemsTotalAmount,
    config: shippingPricingConfig,
    badgeRelayFreeShippingThresholdEur: badgeRelayFreeShippingThreshold,
    badgeHomeFeeEur: badgeHomeDeliveryFeeEur,
  });
  const totalAmount = Number((itemsTotalAmount + shippingFee).toFixed(2));
  if (wantsBitcoin && totalAmount <= 0) {
    return NextResponse.json({ error: "Le montant à payer en Bitcoin doit être supérieur à zéro." }, { status: 400 });
  }
  const lotteryConfig = await getLotteryConfigByBackend();
  const ticketBreakdown = computeLotteryTicketBreakdown({
    orderAmount: totalAmount,
    config: lotteryConfig,
    badgeId: loyaltySummary.currentBadge.id,
    badgeUnlocked: loyaltySummary.currentBadge.unlocked,
  });
  if (appliedPromo) {
    appliedPromo = {
      ...appliedPromo,
      discountAmount: effectiveDiscountAmount,
    };
  }
  if (appliedRewardClaim && appliedRewardClaim.rewardType === "discount") {
    appliedRewardClaim = {
      ...appliedRewardClaim,
      discountAmount: effectiveDiscountAmount,
    };
  }

  const finalizedItemsWithTax = finalizedItems.map((item) => {
    const taxSplit = computeFromTtc(item.lineTotal, item.vatRate, { taxable: isTaxable });
    return {
      ...item,
      unitPriceHt: Number((taxSplit.ht / item.quantity).toFixed(4)),
      lineTotalHt: taxSplit.ht,
      lineVatAmount: taxSplit.vat,
    };
  });
  if (appliedRewardClaim && appliedRewardClaim.rewardType === "gift") {
    finalizedItemsWithTax.push({
      id: `gift-reward-${appliedRewardClaim.claimId}`,
      name: `Récompense client: ${appliedRewardClaim.giftLabel ?? appliedRewardClaim.title}`,
      unitPrice: 0,
      quantity: 1,
      lineTotal: 0,
      vatRate: 20,
      unitPriceHt: 0,
      lineTotalHt: 0,
      lineVatAmount: 0,
    });
  }

  const taxComputationItems = [...finalizedItemsWithTax];
  if (shippingFee > 0) {
    const shippingTaxSplit = computeFromTtc(shippingFee, 20, { taxable: isTaxable });
    taxComputationItems.push({
      id: "delivery-fee",
      name: requestedDeliveryMethod === "relay" ? "Livraison point relais" : "Livraison domicile",
      unitPrice: shippingFee,
      quantity: 1,
      lineTotal: shippingFee,
      vatRate: 20,
      unitPriceHt: shippingTaxSplit.ht,
      lineTotalHt: shippingTaxSplit.ht,
      lineVatAmount: shippingTaxSplit.vat,
    });
  }

  const taxTotals = computeOrderTaxTotals(
    taxComputationItems.map((item) => ({
      productId: item.id,
      name: item.name,
      unitPrice: item.unitPrice,
      unitPriceHt: item.unitPriceHt,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
      lineTotalHt: item.lineTotalHt,
      lineVatAmount: item.lineVatAmount,
      vatRate: item.vatRate,
      parentPackId: item.parentPackId,
      parentPackName: item.parentPackName,
    })),
    { taxable: isTaxable },
  );
  const taxConsistentTotal = Number((taxTotals.totalHt + taxTotals.totalVat).toFixed(2));
  if (Math.abs(taxConsistentTotal - totalAmount) > 0.01) {
    return NextResponse.json(
      { error: "Incoherence fiscale sur le total de commande." },
      { status: 500 },
    );
  }

  const cartFingerprint = createCheckoutFingerprint({
    items: finalizedItemsWithTax
      .map((item) => ({ id: item.id, quantity: item.quantity, lineTotal: item.lineTotal }))
      .sort((left, right) => left.id.localeCompare(right.id)),
    totalAmount,
    deliveryMethod: requestedDeliveryMethod,
    shippingAddress,
    shippingCity: requestedDeliveryMethod === "relay" ? relayCity : shippingCity,
    shippingPostalCode:
      requestedDeliveryMethod === "relay" ? relayPostalCode : shippingPostalCode,
    shippingCountryCode,
    relayId: requestedDeliveryMethod === "relay" ? relayId : undefined,
    promoCode: appliedPromo?.code,
    rewardClaimId: appliedRewardClaim?.claimId,
  });

  let attempt;
  try {
    attempt = await beginCheckoutAttempt({
      attemptId: checkoutAttemptId,
      customerId,
      cartFingerprint,
    });
  } catch (error) {
    console.error("Unable to begin checkout attempt:", error);
    return NextResponse.json(
      { error: "La session de paiement ne peut pas etre preparee pour le moment." },
      { status: 503 },
    );
  }

  if (attempt.action === "resume") {
    const recordedBitcoin = attempt.checkoutUrl === swissBitcoinOrderPath(attempt.orderId);
    if (recordedBitcoin !== wantsBitcoin) return checkoutMethodConflict(attempt.orderId, recordedBitcoin);
    return NextResponse.json({
      message: "Reprise de la session de paiement existante.",
      orderId: attempt.orderId,
      redirectUrl: attempt.checkoutUrl,
      resumed: true,
    });
  }
  if (attempt.action === "busy") {
    return NextResponse.json(
      { code: "checkout_attempt_busy", error: "Le paiement se prépare encore. Réessaie dans un instant pour reprendre la même tentative." },
      { status: 409, headers: { "Retry-After": "3" } },
    );
  }
  if (attempt.action === "restart") {
    return NextResponse.json(
      { code: "checkout_attempt_archived", error: "La commande précédente a été archivée. Réessaie pour lancer un nouveau paiement." },
      { status: 409 },
    );
  }
  if (attempt.action === "completed") {
    return NextResponse.json(
      {
        error: "Cette tentative a deja ete payee. Le panier va creer une nouvelle session.",
        code: "checkout_attempt_completed",
      },
      { status: 409 },
    );
  }

  const orderInput: AppendOrderInput = {
      items: finalizedItemsWithTax.map((item) => ({
        productId: item.id,
        name: item.name,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
        vatRate: item.vatRate,
        unitPriceHt: item.unitPriceHt,
        lineTotalHt: item.lineTotalHt,
        lineVatAmount: item.lineVatAmount,
        bonusPoints: item.bonusPoints,
        parentPackId: item.parentPackId,
        parentPackName: item.parentPackName,
        quantity: item.quantity,
      })),
      totalAmount,
      itemsCount: serverItemsCount,
      totalHt: taxTotals.totalHt,
      totalVat: taxTotals.totalVat,
      vatBreakdown: taxTotals.vatBreakdown,
      paymentState: "pending",
      status: "pending_payment",
      customer: {
        id: customer?.id,
        email: shippingEmail,
        name: shippingName,
      },
      shipping: {
        address: shippingAddress,
        city: requestedDeliveryMethod === "relay" ? relayCity : shippingCity,
        postalCode:
          requestedDeliveryMethod === "relay" ? relayPostalCode : shippingPostalCode,
        country: requestedDeliveryMethod === "relay" ? relayCountry : shippingCountry,
        phone: shippingPhone,
        deliveryMethod: requestedDeliveryMethod,
        deliveryFee: shippingFee,
        relayProvider:
          requestedDeliveryMethod === "relay" ? "mondial_relay" : undefined,
        relayId: requestedDeliveryMethod === "relay" ? relayId : undefined,
        relayName: requestedDeliveryMethod === "relay" ? relayName : undefined,
        relayAddress:
          requestedDeliveryMethod === "relay" ? relayAddress : undefined,
        relayPostalCode:
          requestedDeliveryMethod === "relay" ? relayPostalCode : undefined,
        relayCity: requestedDeliveryMethod === "relay" ? relayCity : undefined,
        relayCountry: requestedDeliveryMethod === "relay" ? relayCountry : undefined,
      },
      promo: appliedPromo,
      loyaltySnapshot: {
        badgeId: loyaltySummary.currentBadge.id,
        extraLotteryTickets: ticketBreakdown.bonusTickets,
      },
  };

  if (!config) {
    let orderId: string;
    try {
      const order = await appendOrderByBackend({
        ...orderInput,
        bitcoinCheckout: { attemptId: checkoutAttemptId, rewardClaimId: appliedRewardClaim?.claimId, ...(wantsSattleShop() ? {network: "sattle" as const} : {}) },
      });
      orderId = order.id;
    } catch {
      // The commit may have succeeded even if its response was interrupted.
      // Only the checkout lease may be retried, and no invoice has been asked for here.
      const saved = await findRecordedSwissBitcoinCheckout(checkoutAttemptId, customerId).catch(() => null);
      if (!saved) {
        return NextResponse.json({ error: "La commande n’a pas pu être préparée. Ton panier est conservé." }, { status: 503 });
      }
      orderId = saved.orderId;
    }
    try {
      await prepareSwissBitcoinPayment(orderId);
    } catch {
      console.warn("[swiss-bitcoin-pay] Préparation à reprendre", orderId);
    }
    return NextResponse.json({ orderId, redirectUrl: swissBitcoinOrderPath(orderId), resumed: false });
  }

  let createdOrderId = "";
  try {
    const vivaSummary = buildVivaItemSummary(
      finalizedItemsWithTax.map((item) => ({ name: item.name, quantity: item.quantity })),
    );
    const accessToken = await getVivaAccessToken(config);
    const orderCode = await createVivaCheckoutOrder({
      config,
      accessToken,
      amount: totalAmount,
      customerName: shippingName,
      customerEmail: shippingEmail,
      customerPhone: shippingPhone,
      customerCountryCode: shippingCountryCode,
      merchantTrns: `${vivaSummary.merchantTrns} - tentative ${checkoutAttemptId}`.slice(0, 512),
      customerTrns: vivaSummary.customerTrns,
    });
    const checkoutUrl = buildVivaCheckoutUrl(orderCode, config);
    if (!checkoutUrl) {
      throw new Error("URL de paiement Viva invalide.");
    }
    const order = await appendOrderByBackend({ ...orderInput, viva: { orderCode } });
    createdOrderId = order.id;

    if (appliedRewardClaim && customerId) {
      await reserveLotteryRewardClaimForOrderByBackend({
        userId: customerId,
        claimId: appliedRewardClaim.claimId,
        orderId: order.id,
      });
    }

    await completeCheckoutAttempt({
      attemptId: checkoutAttemptId,
      customerId,
      orderId: order.id,
      orderCode,
      checkoutUrl,
    });

    return NextResponse.json({
      message: "Commande enregistrée. Redirection vers Viva.",
      orderId: order.id,
      redirectUrl: checkoutUrl,
      resumed: false,
    });
  } catch (error) {
    const supportReference = checkoutAttemptId.slice(0, 8).toUpperCase();
    console.error(`Checkout Viva error [${supportReference}]:`, error);
    if (createdOrderId) {
      try {
        await archiveIncompleteOrderByBackend({
          orderId: createdOrderId,
          reason: "checkout_initialization_failed",
        });
      } catch (archiveError) {
        console.error(`Checkout archive error [${supportReference}]:`, archiveError);
      }
    }
    try {
      await failCheckoutAttempt({
        attemptId: checkoutAttemptId,
        customerId,
        reason: error instanceof Error ? error.message : "checkout_failed",
      });
    } catch (attemptError) {
      console.error(`Checkout attempt failure update [${supportReference}]:`, attemptError);
    }
    return NextResponse.json(
      {
        error: `Le paiement n'a pas pu etre initialise. Reessaie sans recreer ton panier (ref. ${supportReference}).`,
      },
      { status: 502 },
    );
  }
}
