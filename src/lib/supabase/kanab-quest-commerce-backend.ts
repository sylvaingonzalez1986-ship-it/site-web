import "server-only";
import { getKqProcessingWorkQuote } from "./kanab-quest-processing-work-backend";
import { isKqProcessingActorId, isKqProcessingJob } from "@/lib/kanab-quest-processing-work";
import { randomUUID } from "node:crypto";
import { createSupabaseServiceClient } from "./admin";
import { settleKqStaffIfAvailable } from "./kanab-quest-staff-backend";
import { getKqMarketSnapshot } from "./kanab-quest-market-backend";
import { getKqEnergySummary } from "./kanab-quest-energy-backend";
import { getKqCommerceStockQuality, KQ_SALES_CHANNELS, quoteKqCommerce, type KqCommerceState, type KqSalesChannel, type KqOnlinePrice } from "../kanab-quest-commerce";
import { getKqProspectedShops, isKqShopAskPrice, quoteKqProspectedShop } from "../kanab-quest-prospected-shops";
import { isKqAdvertisingKind, normalizeKqShopName, previewKqBusinessPayment } from "../kanab-quest-business";
import { isKqStorageLot, projectKqStorageLot } from "../kanab-quest-storage";
import { KQ_ONLINE_MARKETING_MISSIONS, KQ_ONLINE_PACKAGING, KQ_ONLINE_SITE_TIERS, KQ_ONLINE_UPGRADES } from "../kanab-quest-online";
import { KQ_MARKETING_BUDGETS } from "../kanab-quest-marketing";
import { KQ_MERCH_MODULES, KQ_MERCH_PRODUCTS } from "../kanab-quest-merch";
import { KQ_STUDIO_STYLES, KQ_STUDIO_TRACKS } from "../kanab-quest-studio";
import { isKqCommerceOfferChangedCode, KqCommerceOfferChangedError } from "../kanab-quest-commerce-errors";
import { normalizeKqShopLabel } from "../kq-shop-label";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function uuid(value: unknown) { if (typeof value !== "string" || !UUID.test(value)) throw new Error("Identifiant invalide. Actualise le marché."); return value; }
function integer(value: unknown) { if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Error("Montant ou quantité invalide."); return value; }
function boundedInteger(value: unknown, maximum: number) {
  const parsed = integer(value);
  if (parsed < 1 || parsed > maximum) throw new Error("Montant ou quantité hors limites.");
  return parsed;
}
function onlinePayload(command: unknown, value: unknown): { command: string; payload: Record<string, unknown> } {
  if (typeof command !== "string" || !value || typeof value !== "object" || Array.isArray(value)) throw new Error("Opération de boutique invalide.");
  const input = value as Record<string, unknown>;
  let payload: Record<string, unknown>;
  if (command === "buy-packaging") {
    if (!KQ_ONLINE_PACKAGING.some(item => item.code === input.code)) throw new Error("Emballage inconnu.");
    payload = { code: input.code, quantity: boundedInteger(input.quantity, 100_000) };
  } else if (command === "create-listing") {
    if (input.formatGrams !== 5 && input.formatGrams !== 10) throw new Error("Choisis un paquet de 5 g ou 10 g.");
    const packaging = KQ_ONLINE_PACKAGING.find(item => item.code === input.packagingCode);
    if (!packaging || packaging.formatGrams !== input.formatGrams) throw new Error("L’emballage ne correspond pas au format choisi.");
    payload = { stockId: uuid(input.stockId), formatGrams: input.formatGrams, packagingCode: packaging.code,
      packets: boundedInteger(input.packets, 100_000), packetPriceCents: boundedInteger(input.packetPriceCents, 1_000_000) };
    if (input.label != null) {
      const label = normalizeKqShopLabel(input.label);
      if (!label) throw new Error("Étiquette invalide.");
      payload.label = label;
    }
  } else if (command === "save-label") {
    const label = normalizeKqShopLabel(input.label);
    if (!label) throw new Error("Étiquette invalide.");
    payload = { label };
  } else if (command === "update-listing") {
    payload = { listingId: uuid(input.listingId), packetPriceCents: boundedInteger(input.packetPriceCents, 1_000_000) };
  } else if (["pause-listing", "resume-listing", "close-listing", "discard-listing"].includes(command)) {
    payload = { listingId: uuid(input.listingId) };
  } else if (command === "upgrade-site") {
    if (!KQ_ONLINE_SITE_TIERS.some(item => item.code === input.tier)) throw new Error("Formule de site inconnue.");
    payload = { tier: input.tier };
    if (input.name !== undefined) payload.name = normalizeKqShopName(input.name);
  } else if (command === "buy-upgrade") {
    if (!KQ_ONLINE_UPGRADES.some(item => item.code === input.code)) throw new Error("Amélioration inconnue.");
    payload = { code: input.code };
  } else if (command === "buy-studio-level") {
    if (!KQ_STUDIO_TRACKS.some(item => item.code === input.track)) throw new Error("Atelier créatif inconnu.");
    payload = { track: input.track, level: boundedInteger(input.level, 3) };
  } else if (command === "choose-studio-style") {
    if (!KQ_STUDIO_STYLES.some(item => item.code === input.style)) throw new Error("Direction artistique inconnue.");
    payload = { style: input.style };
  } else if (command === "buy-merch-module") {
    if (!KQ_MERCH_MODULES.some(item => item.code === input.code)) throw new Error("Atelier de merch inconnu.");
    payload = { code: input.code };
  } else if (command === "buy-merch-stock" || command === "update-merch") {
    if (!KQ_MERCH_PRODUCTS.some(item => item.code === input.code)) throw new Error("Article de merch inconnu.");
    if (command === "buy-merch-stock") payload = { code: input.code, quantity: boundedInteger(input.quantity, 500) };
    else {
      if (typeof input.active !== "boolean") throw new Error("Choisis si cet article est en vente.");
      payload = { code: input.code, priceCents: boundedInteger(input.priceCents, 100_000), active: input.active };
    }
  } else if (command === "start-marketing") {
    const mission = KQ_ONLINE_MARKETING_MISSIONS.find(item => item.code === input.code);
    if (input.version !== 2 || !mission || typeof input.angle !== "string" || !["value", "craft", "premium"].includes(input.angle)
      || !KQ_MARKETING_BUDGETS.some(item => item.code === input.budgetCode)) throw new Error("Choisis une campagne, un public et un budget valides.");
    payload = { version: 2, code: mission.code, angle: input.angle, listingId: uuid(input.listingId), budgetCode: mission.code === "introduction" ? "local" : input.budgetCode };
  } else throw new Error("Opération de boutique inconnue.");
  return { command, payload };
}
function databaseError(message: string, operation?: string): never {
  const errors: Record<string, string> = {
    processing_work_exhausted: "Les heures Transformation sont épuisées. Ajoute des heures dans Personnel ou attends le prochain jour travaillé. Le lot reste en attente.",
    processing_work_changed: "Le volume, les heures ou la prise en charge ont changé. Actualise le devis avant de confirmer.",
    processing_work_pending: "La tranche de transformation en cours doit se terminer avant la suivante.",
    processing_work_unavailable: "Ce lot de transformation n’est plus disponible. Actualise l’Atelier.",
    staff_trim_required: "Termine le trim de cette récolte dans l’Atelier avant de la transformer ou de la vendre.",
    online_label_invalid: "Étiquette invalide.",
    online_invalid_request: "Cette opération de boutique est invalide. Actualise ton commerce.",
    online_packaging_unknown: "Cet emballage n’existe pas dans le catalogue.",
    online_packaging_shortage: "Achète suffisamment d’emballages avant de conditionner ce lot.",
    online_stock_unavailable: "Ce stock n’est plus disponible. Actualise ton commerce.",
    online_storage_not_ready: "Termine le curing et range le surplus avant de proposer ce lot en ligne.",
    online_stock_reserved: "Une partie de ce lot est déjà conditionnée. Actualise le stock de vrac disponible.",
    online_price_invalid: "Choisis un prix par paquet compris entre 0,01 € et 10 000 €, avec deux décimales au maximum.",
    online_site_required: "Crée ou réactive ton site avant de publier tes produits.",
    online_computer_required: "Achète d’abord l’ordinateur dans la boutique.",
    online_cash: "Trésorerie insuffisante pour cette opération.",
    online_listing_unknown: "Cette annonce n’existe plus ou ne t’appartient pas.",
    online_work_pending: "Ce travail a été payé. Attends son échéance dans ton commerce avant de modifier cette opération.",
    online_listing_inactive: "Cette annonce ne peut pas être modifiée dans son état actuel.",
    online_tier_unknown: "Cette formule de site n’existe pas.",
    online_progression_required: operation === "start-marketing" ? "Cette campagne n’est pas encore disponible : respecte son délai et ses commandes requises. Une récolte et le lancement de marque se présentent une seule fois." : "Développe encore ton commerce avant cette amélioration.",
    online_branding_required: "Fais créer ton identité de marque avant d’utiliser cet emballage.",
    online_marketing_unknown: "Cette campagne ou ce budget n’existe pas.",
    online_marketing_version: "L’atelier de campagne a évolué. Actualise ta boutique pour préparer une campagne avec les règles actuelles.",
    online_marketing_active: "Une campagne occupe déjà ton atelier, en préparation ou en diffusion.",
    online_merch_unknown: "Cet atelier ou cet article de merch n’existe pas.",
    online_merch_module_owned: "Cet atelier de merch est déjà installé.",
    online_merch_progression_required: "Développe le niveau de ton site, tes commandes et la confiance avant d’installer cet atelier.",
    online_merch_module_required: "Installe l’atelier correspondant avant de commander ces articles.",
    online_merch_stock_limit: "Tu peux garder au maximum 500 exemplaires de chaque article.",
    online_merch_stock_required: "Commande du stock avant de mettre cet article en vente.",
    online_merch_slots: "Tous les emplacements du rayon sont occupés. Retire un article ou améliore ton site.",
    online_studio_unknown: "Cet atelier ou cette direction artistique n’existe pas.",
    online_studio_sequence: "Installe le niveau précédent de cet atelier avant de poursuivre.",
    online_studio_progression_required: "Développe ton site, tes commandes et les ateliers requis avant cet investissement.",
    online_studio_style_required: "Installe une identité de marque ou l’atelier éditorial pour choisir une direction artistique.",
    online_request_mismatch: "Cette demande a déjà servi pour une autre opération. Actualise ton commerce.",
    online_legacy_sale: "La vente en ligne passe désormais par les annonces : conditionne tes paquets et choisis leur prix.",
    commerce_storage_overflow: "Une partie de cette récolte manque de contenants. Achète du stockage ou vends son surplus aux grossistes avant de la préparer.",
    commerce_curing_required: "Ce lot termine son curing. Les grossistes restent disponibles avant son échéance.",
    commerce_storage_changed: "La conservation de ce lot a évolué. Recalcule l’offre.",
    commerce_machine_maintenance: "Une machine de cette filière doit être réparée dans ton entrepôt.",
    commerce_demand_exhausted: "Ces commandes viennent d’être prises. Actualise l’offre ou attends leur renouvellement.",
    warehouse_wholesale_exhausted: "Le volume de reprise des grossistes est épuisé pour cette période. Attends son renouvellement ou développe tes autres débouchés.",
    warehouse_processing_pending: "La transformation est en cours. Ce stock sera disponible à la fin du travail de l’atelier.",
    warehouse_drying_required: "Séchage et maturation en cours : attends la fin de cette étape dans Séchage et stockage avant de transformer ce lot.",
    commerce_offer_changed: "Les conditions ont changé. Recalcule l’offre avant de confirmer.",
    commerce_cash: "Trésorerie insuffisante. Les grossistes restent disponibles pour vendre ton stock.",
    commerce_lot_unavailable: "Ce lot a déjà été préparé ou vendu. Actualise le stock.",
    commerce_route_unavailable: "Cette transformation n’est plus accessible avec ton atelier actuel.",
    commerce_computer_owned: "Tu possèdes déjà cet ordinateur.",
    commerce_computer_required: "Achète d’abord l’ordinateur dans la boutique.",
    commerce_internet_required: "Internet doit être actif pour vendre en ligne.",
    commerce_cycle_required: "Termine une culture pour ouvrir les commandes de ton premier cycle.",
    commerce_request_mismatch: "Cette demande a déjà servi pour une autre opération. Actualise le marché.",
    commerce_shop_required: "Crée gratuitement ta boutique de base avant de vendre en ligne.",
    commerce_shop_exists: "Ton site existe déjà. Tu peux modifier son nom dans Mon commerce.",
    commerce_shop_inactive: "Ton site est suspendu. Réactive-le au tarif de ta formule pour reprendre les ventes en ligne.",
    commerce_shop_active: "La période actuelle de ton site est déjà payée.",
    commerce_shop_name: "Le nom du shop doit contenir entre 3 et 40 caractères visibles.",
    commerce_ad_active: "Une campagne publicitaire est déjà en cours.",
    commerce_ad_kind: "Cette campagne publicitaire n’existe pas.",
    commerce_lab_unavailable: "Cette analyse est déjà réglée ou ne t’appartient pas.",
    commerce_supplier_unavailable: "Cette facture fournisseur est déjà réglée ou ne t’appartient pas.",
    commerce_supplier_cash: "Trésorerie insuffisante pour solder cette facture. Le solde échu sera réglé progressivement sur les ventes.",
    commerce_invoices_changed: "Le total des factures a changé. Actualise le récapitulatif avant de confirmer.",
    commerce_invoices_cash: "Trésorerie insuffisante pour régler toutes les factures. Aucun règlement n’a été effectué.",
    commerce_legacy_internet: "L’accès en ligne passe désormais par la création de ton shop.",
    commerce_domiciliation_retired: "La domiciliation a été retirée du jeu.",
    commerce_legacy_sale: "Actualise le marché pour choisir ton circuit de vente.",
  };
  for (const [code, explanation] of Object.entries(errors)) if (message.includes(code)) {
    if (isKqCommerceOfferChangedCode(code)) throw new KqCommerceOfferChangedError(explanation, code);
    throw new Error(explanation);
  }
  throw new Error(`[supabase:commerce] ${message}`);
}
async function state(userId: string): Promise<KqCommerceState> {
  const result = await createSupabaseServiceClient().rpc("rpc_kq_commerce_state", { p_user_id: uuid(userId) });
  if (result.error) databaseError(result.error.message);
  const current = result.data as KqCommerceState;
  if ((current.processingWorkVersion === 1 || current.processingJobs !== undefined)
    && (!Array.isArray(current.processingJobs) || !current.processingJobs.every(isKqProcessingJob))) throw new Error("[supabase:commerce] invalid processing jobs snapshot");
  if (current.business?.version !== 1) throw new Error("[supabase:commerce] business_calendar_migration_required");
  if (current.online && current.online.version !== 1) throw new Error("[supabase:commerce] online_migration_required");
  const nowMs = Date.parse(current.business.serverNow);
  current.stocks = current.stocks.map(stock => {
    const { storageState, ...publicStock } = stock as typeof stock & { storageState?: unknown };
    if (!isKqStorageLot(storageState) || !Number.isSafeInteger(stock.storageRevision)) throw new Error("[supabase:commerce] storage_migration_required");
    const processingWork = current.processingJobs?.find(job => job.flowerId === stock.flowerId && job.route === stock.route);
    return { ...publicStock, ...(processingWork ? { processingWork } : {}), storage: projectKqStorageLot(storageState, nowMs, stock.juryScore, current.gameClockCutoverAt ? Date.parse(current.gameClockCutoverAt) : undefined) };
  });
  return current;
}
/** Quote the same mature stock, channel and units as a sale, without creating a sale receipt. */
export async function quoteKqKorriganShopValue(userId: string, stockId: string, grams: number) {
  await settleKqStaffIfAvailable(userId);
  const current = await state(userId);
  const stock = current.stocks.find(item => item.id === stockId);
  if (!stock || stock.route !== "raw") return null;
  const units = grams * 10;
  const offer = quoteKqCommerce(current, stock, "cbd-shop", "advised", units);
  return offer.units === units ? offer.payoutCents : null;
}

const isMissingShopRpc = (code?: string) => code === "PGRST202";
async function getProspectedShops(userId: string) {
  const result = await createSupabaseServiceClient().rpc("rpc_kq_prospected_shop_snapshot", { p_user_id: userId });
  if (result.error) {
    if (isMissingShopRpc(result.error.code)) return undefined;
    databaseError(result.error.message);
  }
  const value = result.data;
  if (!value || typeof value.prospecting !== "object" || !value.prospecting || !Array.isArray(value.used)
    || !value.used.every((id: unknown) => typeof id === "string")) return undefined;
  return { contacts: getKqProspectedShops(value.prospecting, value.used, value.relationVersion === 1 && value.relations && typeof value.relations === "object" ? value.relations : undefined), pricing: value.pricingVersion === 1 };
}

export async function getKqCommerceSnapshot(userId: string, shopOnly = false, villageContacts = false) {
  uuid(userId);
  await settleKqStaffIfAvailable(userId);
  // Settle elapsed billing periods before reading the spendable wallet.
  const initial = await state(userId);
  const ids = initial.rawFlowerIds ?? [];
  const rawLots = [];
  if (!shopOnly) for (let offset = 0; offset < ids.length; offset += 100) {
    const market = await getKqMarketSnapshot(userId, ids.slice(offset, offset + 100), { previewOnly: true });
    rawLots.push(...market.lots.filter(lot => lot.status === "ready"));
  }
  // Previewing raw lots does not change the account, so reuse its fresh snapshot.
  const energy = await getKqEnergySummary(userId);
  // Village requests keep the lightweight shop snapshot. A failed decorative
  // contact reading must not hide the independently confirmed finance/client data.
  const prospectedShops = !shopOnly ? await getProspectedShops(userId)
    : villageContacts ? await getProspectedShops(userId).catch(() => undefined) : undefined;
  return { ...initial, rawLots, electricityOutstandingCents: energy.outstandingCents, ...(prospectedShops ? { prospectedShops: prospectedShops.contacts, ...(prospectedShops.pricing ? { shopPricingVersion: 1 as const } : {}) } : {}) };
}
export async function handleKqCommerceAction(userId: string, body: Record<string, unknown>) {
  uuid(userId);
  const action = String(body.action ?? "");
  const actorId = body.actorId;
  if (["processing-quote", "processing-work", "prepare"].includes(action)
    && actorId !== undefined && !isKqProcessingActorId(actorId)) throw new Error("Choix de personne invalide. Actualise l’Atelier.");
  const db = createSupabaseServiceClient();
  if (action === "processing-quote") {
    const flowerId = uuid(body.flowerId);
    await settleKqStaffIfAvailable(userId);
    try {
      if (body.route !== undefined) {
        if (typeof body.route !== "string" || !body.route) throw new Error("Filière invalide.");
        const market = await getKqMarketSnapshot(userId, [flowerId], { previewOnly: true, ...(actorId === undefined ? {} : { processingActorId: actorId as string }) });
        const preparation = market.lots.find(lot => lot.flowerId === flowerId && lot.status === "ready")?.options.find(option => option.route === body.route);
        if (!preparation?.processingWork?.quote) throw new Error("processing_work_unavailable");
        return { quote: preparation.processingWork.quote, preparation };
      }
      return { quote: await getKqProcessingWorkQuote(userId, flowerId, null, actorId as string | undefined) };
    }
    catch (error) { databaseError(error instanceof Error ? error.message : "processing_work_unavailable"); }
  }
  if (action === "quote") {
    const stockId = uuid(body.stockId);
    if (!KQ_SALES_CHANNELS.includes(body.channel as KqSalesChannel) || !["discovery", "advised", "premium"].includes(String(body.policy))) throw new Error("Circuit ou prix invalide.");
    const units = body.units === undefined ? undefined : integer(body.units);
    await settleKqStaffIfAvailable(userId);
    const current = await state(userId);
    // A newer app must not store new indoor prices against an older SQL tariff.
    if (current.online?.version === 1 && current.customerDemand?.version !== 1) throw new Error("[supabase:commerce] customer_demand_migration_required");
    if (body.channel === "online" && current.online?.version === 1) databaseError("online_legacy_sale");
    const stock = current.stocks.find(s => s.id === stockId);
    if (!stock) throw new Error("Ce stock n’est plus disponible.");
    const wantsNamedShop = body.prospectedShopId !== undefined;
    if (wantsNamedShop && (body.channel !== "cbd-shop" || typeof body.prospectedShopId !== "string" || body.prospectedShopId.length > 40)) throw new Error("Choisis une boutique de ton réseau.");
    const network = wantsNamedShop ? await getProspectedShops(userId) : undefined;
    const partner = network?.contacts.find(shop => shop.id === body.prospectedShopId);
    const ask = body.shopAskCentsPerGram;
    if (ask !== undefined && (!partner || !network?.pricing || !isKqShopAskPrice(ask))) {
      throw new Error("Choisis un contact et un prix compris entre 2,10 € et 5,00 € TTC/g.");
    }
    if (wantsNamedShop && !partner) throw new Error("Cette boutique n’est pas dans tes contacts de prospection.");
    const offer = partner
      ? { ...quoteKqProspectedShop(current, stock, partner, units, undefined, ask), prospectedShopId: partner.id }
      : quoteKqCommerce(current, stock, body.channel as KqSalesChannel, body.policy as KqOnlinePrice, units);
    const quoteId = randomUUID();
    const business = current.business!;
    const serverNow = Date.parse(business.serverNow);
    const growthReset = current.demand?.growthResetsAt ? Date.parse(current.demand.growthResetsAt) : Infinity;
    const businessDeadline = business.nextEventAt ? Date.parse(business.nextEventAt) : Infinity;
    const storageDeadline = stock.storage ? Date.parse(stock.storage.nextChangeAt) : Infinity;
    const customerDemandDeadline = current.customerDemand ? Date.parse(current.customerDemand.endsAt) : Infinity;
    const expiresAt = new Date(Math.min(serverNow + 10 * 60 * 1000, growthReset, businessDeadline, storageDeadline, customerDemandDeadline)).toISOString();
    const energy = await getKqEnergySummary(userId);
    const payment = previewKqBusinessPayment(offer.payoutCents, business, energy.outstandingCents);
    Object.assign(offer, payment);
    if (!offer.reason && offer.units > 0) {
      const stored = await db.from("kq_commerce_quotes").insert({ id: quoteId, user_id: userId, stock_id: stock.id,
        account_revision: current.revision, campaign_id: current.campaign?.id ?? null, campaign_revision: current.campaign?.revision ?? null,
        stock_units: stock.remainingUnits, reputation: current.reputation, energy_outstanding_cents: energy.outstandingCents,
        storage_revision: stock.storageRevision, offer, expires_at: expiresAt });
      if (stored.error) databaseError(stored.error.message);
    }
    return { quoteId, offer, expiresAt, ...payment, ...(partner ? { partner } : {}),
      stock: { name: stock.name, route: stock.route, remainingUnits: stock.remainingUnits, quality: getKqCommerceStockQuality(stock) } };
  }
  const requestKey = uuid(body.requestKey);
  if (action === "online") {
    const operation = onlinePayload(body.command, body.payload);
    if (operation.command === "save-label") {
      const result = await db.rpc("rpc_kq_online_save_label", { p_user_id: userId,
        p_label: operation.payload.label, p_request_key: requestKey });
      if (result.error) databaseError(result.error.message, operation.command);
      return result.data;
    }
    await settleKqStaffIfAvailable(userId);
    const result = await db.rpc("rpc_kq_online_command", { p_user_id: userId, p_action: operation.command,
      p_payload: operation.payload, p_request_key: requestKey });
    if (result.error) databaseError(result.error.message, operation.command);
    return result.data;
  }
  let payload: Record<string, unknown>;
  if (action === "prepare") {
    payload = { flowerId: uuid(body.flowerId), route: String(body.route ?? ""), expectedCostCents: integer(body.expectedCostCents) };
    if (body.expectedWork !== undefined) {
      if (typeof body.expectedWork !== "string" || !/^[0-9a-f]{32}$/.test(body.expectedWork)) throw new Error("Devis de travail invalide. Actualise l’Atelier.");
      payload.expectedWork = body.expectedWork;
    }
    if (actorId !== undefined) {
      if (actorId !== "auto" && !payload.expectedWork) throw new Error("Devis de travail invalide. Actualise l’Atelier.");
      payload.actorId = actorId;
    }
  } else if (action === "processing-work") {
    if (typeof body.expectedWork !== "string" || !/^[0-9a-f]{32}$/.test(body.expectedWork)) throw new Error("Devis de travail invalide. Actualise l’Atelier.");
    payload = { flowerId: uuid(body.flowerId), expectedWork: body.expectedWork };
    if (actorId !== undefined) payload.actorId = actorId;
  } else if (action === "sell") {
    payload = { quoteId: uuid(body.quoteId), expectedPayoutCents: integer(body.expectedPayoutCents) };
  } else if (action === "create-shop" || action === "rename-shop") {
    payload = { name: normalizeKqShopName(body.name) };
  } else if (action === "shop-renewal") {
    if (typeof body.enabled !== "boolean") throw new Error("Réglage de reconduction invalide.");
    payload = { enabled: body.enabled };
  } else if (action === "advertise") {
    if (!isKqAdvertisingKind(body.kind)) throw new Error("Campagne publicitaire invalide.");
    payload = { kind: body.kind };
  } else if (action === "pay-lab" || action === "pay-supplier") {
    payload = { invoiceId: uuid(body.invoiceId) };
  } else if (action === "pay-all-invoices") {
    payload = { expectedCents: boundedInteger(body.expectedCents, 2_147_483_647) };
  } else if (action === "domiciliation") {
    throw new Error("La domiciliation a été retirée du jeu.");
  } else if (action === "internet") {
    throw new Error("L’accès en ligne passe désormais par la création de ton shop.");
  } else if (action === "buy-computer" || action === "renew-shop") payload = {};
  else throw new Error("Opération commerciale inconnue.");
  await settleKqStaffIfAvailable(userId);
  if (action === "prepare") {
    if (actorId === undefined) await getKqMarketSnapshot(userId, [String(payload.flowerId)]);
    else await getKqMarketSnapshot(userId, [String(payload.flowerId)], { processingActorId: actorId as string });
  }
  if (action === "sell") {
    const named = await db.rpc("rpc_kq_sell_with_prospected_shop", { p_user_id: userId, p_payload: payload, p_request_key: requestKey });
    if (!named.error) return named.data;
    if (!isMissingShopRpc(named.error.code)) databaseError(named.error.message);
    // A cold schema cache must never route a named quote through the legacy sale.
    const existingQuote = await db.from("kq_commerce_quotes").select("offer")
      .eq("user_id", userId).eq("id", String(payload.quoteId)).maybeSingle();
    if (existingQuote.error) databaseError(existingQuote.error.message);
    if (existingQuote.data?.offer?.prospectedShopId) throw new KqCommerceOfferChangedError(
      "La vente à cette boutique est temporairement indisponible. Actualise le devis.", "commerce_offer_changed");

  }
  const result = await db.rpc("rpc_kq_commerce_command", { p_user_id: userId, p_action: action, p_payload: payload, p_request_key: requestKey });
  if (result.error) databaseError(result.error.message);
  return result.data;
}
