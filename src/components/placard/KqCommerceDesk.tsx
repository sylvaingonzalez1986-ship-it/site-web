"use client";
import { hasWorkPending } from "./kq-commerce-workspace";
import { measureKqGameMilestone } from "@/lib/kq-first-session-measurement";
import { KqGameLoading } from "./KqGameLoading";
import Image from "next/image";
import { KqCounterArt, KqLotSeal } from "./KqCounterArt";
import Link from "next/link";
import { getKqProspectedShopName, KQ_SHOP_PRICE_REFERENCE_CENTS, parseKqShopAskPrice, previewKqShopNetwork, quoteKqProspectedShop } from "@/lib/kanab-quest-prospected-shops";
import { isKqProcessingWorkQuote, type KqProcessingPlan, type KqProcessingWorkQuote } from "@/lib/kanab-quest-processing-work";
import { KqProcessingWorkSummary } from "./KqProcessingWorkSummary";
import { KqProcessingActorSelector } from "./KqProcessingActorSelector";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { ArrowRight, Check, ChevronDown, Clock3, Frown, Leaf, LoaderCircle, Meh, Minus, PackageOpen, Smile, Sparkles, X } from "lucide-react";
import { KQ_CHANNELS, KQ_COMMERCE_EVENTS, KQ_COMPUTER_PRICE_CENTS, KQ_SHOP_QUALITY_BANDS, getKqShopNetworkBonus, getKqShopQualityBand, getKqCommerceMinimumQuality, getKqCommerceReplenishment, getKqCommerceStockQuality, isKqCommerceStockMature, quoteKqCommerce,
  type KqCommerceOffer, type KqCommerceReceipt, type KqCommerceSnapshot, type KqCommerceStock, type KqOnlinePrice, type KqSalesChannel } from "@/lib/kanab-quest-commerce";
import { useKqStaffRecoveryOwner } from "./KqStaffRecoveryContext";
import { readSale, recoverableSale, saleKey } from "@/lib/kq-sale-recovery";
import { formatKqCash, KQ_EQUIPMENT_CATALOG } from "@/lib/kanab-quest-equipment";
import { KqOfferComparison } from "./KqOfferComparison";
import { previewKqBusinessPayment } from "@/lib/kanab-quest-business";
import { kqCustomerDemandPreviewAt, getKqCustomerDemandFlavorMatch, isKqCustomerDemandProduct } from "@/lib/kanab-quest-customer-demand";
import { getKqCommerceFlowerSelection } from "@/lib/kanab-quest-commerce-lot-selection";
import { parseKqSaleQuantity } from "@/lib/kanab-quest-sale-quantity";
import { isKqCommerceOfferChangedCode, KqCommerceOfferChangedError } from "@/lib/kanab-quest-commerce-errors";
import { KQ_MARKET_ROUTES, type KqMarketQuote, type KqMarketRouteCode } from "@/lib/kanab-quest-market";
import { KqCommerceOverview } from "./KqCommerceOverview";
import { KqSaleOutlook } from "./KqSaleOutlook";
import { kqDeadlineLabel } from "./kq-duration-label";
import { KqSaleReceiptAmounts } from "./KqSaleReceiptAmounts";
import { KqCommerceEmptyState } from "./KqCommerceEmptyState";
import { KqEarnedMission } from "./KqEarnedMission";
import { KqCommerceWorkshopScene } from "./KqCommerceWorkshopScene";
import { KqCustomerDemandDashboard } from "./KqCustomerDemandDashboard";
import { KqShopOverview } from "./KqShopOverview";
import { KqOnlineDashboard, KqOnlineStore, type KqListingChange } from "./KqOnlineStore";
import { KqShopWorkspace } from "./KqShopWorkspace";
import { kqOnlineLabelDraftKey, writeKqOnlineLabelDraft } from "./kq-online-label-draft";
import { isKqRecoverableOnlineOrder, persistKqOnlinePendingOrder, readKqOnlinePendingOrder, type KqOnlinePendingOrder } from "./kq-online-pending-order";
import type { KqShopLabel } from "@/lib/kq-shop-label";
import { KqStorageStatus } from "./KqStorageStatus";
import { KqLotSummary } from "./KqLotSummary";
import { getKqLotSummary } from "@/lib/kanab-quest-lot-summary";
import { KqPreparationSummary, type KqPreparationReview } from "./KqPreparationSummary";
import { postHarvestPassport, postHarvestReference } from "@/lib/kq-postharvest-passport";
import { KqPostHarvestPending, KqPostHarvestRibbon } from "./KqPostHarvestRibbon";
import { KqNetworkProgress, knownCount } from "./KqCommercialProgress";
import { KqPostHarvestActionScene } from "./KqPostHarvestActionScene";
import { KqLotOffers } from "./KqLotOffers";
import { KqShopPrice } from "./KqShopPrice";
import { KqAllocationBar, KqBarChart } from "./KqVisuals";
import { KqHelpDashboard, KqHelpGrid, KqHelpNote, KqHelpSteps } from "./KqHelpDashboard";
import { createClientRequestKey } from "@/lib/client-request-key";
import styles from "./KqCommerceDesk.module.css";
import channelStyles from "./KqSalesChannels.module.css";
import offerStyles from "./KqSaleOffer.module.css";
import { useKqTutorialApi, type KqTutorialApi } from "./KqTutorialApiContext";
function KqProductRoutes({ options, selected, disabled, onPick }: {
  options: KqMarketQuote[]; selected: KqMarketRouteCode; disabled: boolean; onPick: (route: KqMarketRouteCode) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  function close() {
    setChoosing(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  if (!choosing) return <div className={styles.productLine}>
    <strong>{productName(selected)}</strong>
    {options.length > 1 && <button type="button" className={styles.back} ref={trigger} disabled={disabled}
      onClick={() => { setChoosing(true); requestAnimationFrame(() => panel.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()); }}>
      Changer de produit
    </button>}
  </div>;
  return <div role="group" aria-label="Produit à préparer" className={styles.productRoutes} ref={panel}
    onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); } }}>
    {options.map(q => <button key={q.route} type="button" data-product-route={q.route} disabled={disabled} aria-pressed={q.route === selected}
      onClick={() => { onPick(q.route); close(); }}>{productName(q.route)}{q.available || q.route === "raw" || q.route === "biomass" ? "" : " · verrouillé"}</button>)}
    <button type="button" onClick={close}>Annuler</button>
  </div>;
}
function ReturnToBed({ flowerId }: { flowerId: string }) {
  const api = useKqTutorialApi();
  const [zoneId, setZoneId] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ layout: "lot-origin", flower: flowerId });
    void api.request(`/api/arena/placard/warehouse?${params}`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok || controller.signal.aborted) return;
        const body = await response.json() as { zoneId?: unknown };
        if (!controller.signal.aborted && typeof body.zoneId === "string" && body.zoneId) setZoneId(body.zoneId);
      }).catch(() => { /* The receipt and back-to-lots action stay usable. */ });
    return () => controller.abort();
  }, [api, flowerId]);
  if (!zoneId) return null;
  return <Link className={styles.primary} prefetch={false} data-commerce-return-bed data-sylvain-target="return-bed"
    href={`/arene/placard?${new URLSearchParams({ view: "workshop", zone: zoneId })}`}>
    <Leaf size={17} aria-hidden="true" /> Revenir au bac
  </Link>;
}
const grams = (units: number) => `${(units / 10).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g`;
const productName = (route: string) => route === "raw" ? "Fleurs entières" : KQ_MARKET_ROUTES.find(r => r.code === route)?.name ?? route;
const qualityScore = (score: number) => `${score.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}/10`;
function DemandStatus({ data, channel, offer, now, compact = false }: { data: KqCommerceSnapshot; channel: KqSalesChannel; offer: KqCommerceOffer; now?: number; compact?: boolean }) {
  if (channel === "wholesale" && data.wholesale) return <span className={styles.demandStatus}><span><Clock3 size={16} aria-hidden="true" /><strong>{grams(offer.maxUnits)} achetables maintenant</strong></span><small>Quota commun : {grams(data.wholesale.remainingEquivalentUnits)} équivalent fleurs disponibles. {data.wholesale.resetsAt && <>Prochaine recharge le <time dateTime={data.wholesale.resetsAt}>{kqDeadlineLabel(data.wholesale.resetsAt, now)}</time>.</>}</small></span>;
  const refill = getKqCommerceReplenishment(data, channel, now);
  if (!refill) return channel === "wholesale" ? <span className={styles.demandStatus}><Check size={16} /> {grams(offer.maxUnits)} achetables maintenant</span> : null;
  const minutes = Math.ceil(refill.remainingMs / 60000);
  const wait = minutes >= 60 ? `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}` : `${minutes} min`;
  return <span className={styles.demandStatus}>
    <span><Clock3 size={16} aria-hidden="true" /><strong>{grams(offer.maxUnits)} achetables maintenant</strong></span>
    {!compact ? <progress max={1} value={refill.availableFraction} aria-label={`Commandes disponibles : ${KQ_CHANNELS[channel].name}`} /> : null}
    <small>{minutes ? `Commandes au maximum dans ${wait}` : "Commandes au maximum"} · renouvellement en {(refill.durationMs / 3600000).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} h réelles</small>
  </span>;
}
function ChannelQuality({ stock, channel, now }: { stock: KqCommerceStock; channel: KqSalesChannel; now?: number }) {
  if (stock.processingWork && stock.processingWork.status !== "completed") return <span className={styles.qualityFit} data-tone="warning"><Clock3 size={15} aria-hidden="true" /><span>{stock.processingWork.status === "blocked" ? "Transformation en attente d’heures" : stock.processingWork.status === "passive" ? "Attente autonome en cours" : "Transformation en cours"} · vente après la fin du lot</span></span>;
  if (!stock.processingWork && stock.processingReadyAt && (now === undefined || Date.parse(stock.processingReadyAt) > now)) return <span className={styles.qualityFit} data-tone="warning"><Clock3 size={15} aria-hidden="true" /><span>Transformation en cours{new Date(stock.processingReadyAt).getUTCFullYear() < 9999 ? ` · disponible le ${new Date(stock.processingReadyAt).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : " · disponibilité à confirmer"}</span></span>;
  if (channel !== "wholesale" && !isKqCommerceStockMature(stock, now)) return <span className={styles.qualityFit} data-tone="warning"><Clock3 size={15} aria-hidden="true" /><span>Affinage en cours · circuit disponible à maturité</span></span>;
  const minimum = getKqCommerceMinimumQuality(stock.route, channel);
  const quality = getKqCommerceStockQuality(stock);
  const accepted = minimum === null || (stock.route !== "biomass" && quality >= minimum);
  const risky = accepted && channel === "cbd-shop" && getKqShopQualityBand(stock.route, quality).churnWeight > 0;
  return <span className={styles.qualityFit} data-tone={!accepted || risky ? "warning" : "good"}>
    {accepted && !risky ? <Check size={15} aria-hidden="true" /> : <Minus size={15} aria-hidden="true" />}
    <span>{minimum === null ? "Toute qualité acceptée" : stock.route === "biomass" ? "Biomasse non acceptée" : `${!accepted ? "Qualité refusée" : risky ? channel === "cbd-shop" ? "Partenaires à risque" : "Clients à risque" : "Qualité suffisante"} · min. ${qualityScore(minimum)}`}</span>
  </span>;
}
async function request<T>(api: KqTutorialApi, body?: Record<string, unknown>, shopOnly = false, signal?: AbortSignal): Promise<T> {
  const response = await api.request(`/api/arena/placard/commerce${shopOnly ? "?shop=1" : ""}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal } : { cache: "no-store", signal });
  const payload = await response.json();
  if (!response.ok) {
    if (isKqCommerceOfferChangedCode(payload.code)) throw new KqCommerceOfferChangedError(payload.error, payload.code);
    throw Object.assign(new Error(payload.error ?? "Le comptoir ne répond pas. Réessaie."), { status: response.status });
  }
  return payload as T;
}
type ShopContact = import("@/lib/kanab-quest-prospected-shops").KqProspectedShop;
type PreparedOffer = { partner?: ShopContact; quoteId: string; offer: KqCommerceOffer; vatCents?: number; labPaidCents?: number; supplierPaidCents?: number; electricityPaidCents: number; netPayoutCents: number; expiresAt: string; stock?: Pick<KqCommerceStock, "name" | "route" | "remainingUnits"> & { quality: number } };
type SaleQuoteRequest = { stockId: string; channel: KqSalesChannel; policy: KqOnlinePrice; units: number; prospectedShopId?: string; shopAskCentsPerGram?: number };
type Confirmation = { title: string; description: string; body: Record<string, unknown>; offer?: PreparedOffer; cost?: number; preparation?: KqPreparationReview; processingWork?: { plan: KqProcessingPlan; quote: KqProcessingWorkQuote }; saleQuoteRequest?: SaleQuoteRequest; requoteRequired?: boolean; retrySameSale?: boolean; retrySameWork?: boolean; returnFocus?: HTMLElement };
type SaleResult = KqCommerceReceipt & { readyAt?: string; feedback?: { satisfaction: KqCommerceOffer["satisfaction"]; clientsDelta: number } };
function CustomerFeedback({ receipt, growthResetsAt, animate }: { receipt: SaleResult; growthResetsAt?: string | null; animate: boolean }) {
  const satisfaction = receipt.satisfaction ?? receipt.feedback?.satisfaction;
  if (!satisfaction) return null;
  const direct = receipt.channel === "online";
  const shops = receipt.channel === "cbd-shop";
  const clientsBefore = knownCount(receipt.clientsBefore), clientsAfter = knownCount(receipt.clientsAfter);
  const partnerBefore = knownCount(receipt.shopPartnersBefore), partnerAfter = knownCount(receipt.shopPartnersAfter);
  const clientsDelta = clientsBefore !== undefined && clientsAfter !== undefined ? clientsAfter - clientsBefore : receipt.feedback?.clientsDelta;
  const partnersDelta = partnerBefore !== undefined && partnerAfter !== undefined ? partnerAfter - partnerBefore : receipt.shopPartnersDelta;
  const delta = shops ? partnersDelta : direct ? clientsDelta : undefined;
  const Icon = satisfaction === "satisfied" ? Smile : satisfaction === "disappointed" ? Frown : satisfaction === "neutral" ? Meh : PackageOpen;
  const label = satisfaction === "not-applicable" ? "Reprise sans évaluation qualité"
    : direct ? satisfaction === "satisfied" ? "Clients satisfaits" : satisfaction === "disappointed" ? "Clients déçus" : "Clients mitigés"
    : satisfaction === "satisfied" ? "Boutiques satisfaites" : satisfaction === "disappointed" ? "Boutiques déçues" : "Boutiques mitigées";
  const change = delta === undefined ? "Variation non renseignée" : shops ? delta > 0 ? `+${delta} boutique${delta > 1 ? "s" : ""} partenaire${delta > 1 ? "s" : ""}` : delta < 0 ? `${Math.abs(delta)} boutique${delta < -1 ? "s" : ""} perdue${delta < -1 ? "s" : ""}` : "Réseau de boutiques inchangé"
    : delta > 0 ? `+${delta} client${delta > 1 ? "s" : ""} fidèle${delta > 1 ? "s" : ""}` : delta < 0 ? `${Math.abs(delta)} client${delta < -1 ? "s" : ""} perdu${delta < -1 ? "s" : ""}` : satisfaction === "disappointed" ? "Aucun client perdu cette fois" : "Aucun nouveau client cette fois";
  return <section className={styles.customerFeedback} aria-label="Bilan clientèle" data-satisfaction={satisfaction}>
    <div><Icon size={28} aria-hidden="true" /><strong>{label}</strong></div>
    {shops || direct ? <>
      <KqNetworkProgress kind={shops ? "shops" : "clients"} label={shops ? "Boutiques partenaires" : "Clients fidèles"} total={shops ? partnerAfter : clientsAfter} delta={delta} deltaLabel={change} animate={animate} />
    </> : <small>Clientèle directe inchangée</small>}
    {shops && partnersDelta !== undefined && partnersDelta !== 0 ? <details><summary>Effet sur le réseau</summary><small>Ton nouveau réseau ajustera la capacité de vente au prochain bilan{growthResetsAt && <> le {kqDeadlineLabel(growthResetsAt)}</>}.</small></details> : null}
  </section>;
}
function SaleQuote({ quote, expired }: { quote: PreparedOffer; expired: boolean }) {
  const { offer } = quote;
  const price = offer.shopAskCentsPerGram ?? Math.round(offer.unitCents);
  const premium = offer.customerDemand;
  const deductions = Math.max(0, offer.payoutCents - quote.netPayoutCents);
  const warning = offer.channel !== "wholesale" && offer.satisfaction !== "satisfied";
  return <>
    <KqPostHarvestActionScene action="sale" shopId={quote.partner?.id} channel={offer.channel} phase="preview" label="Aperçu" />
    <dl className={styles.quoteHighlights} data-sale-quote-summary>
      <div><dt>Quantité</dt><dd>{grams(offer.units)}</dd></div>
      {Number.isFinite(price) && <div>
        <dt>{premium && offer.shopAskCentsPerGram === undefined ? "Moy. TTC/g" : "Prix TTC/g"}</dt>
        <dd>{formatKqCash(price)}{premium && offer.shopAskCentsPerGram !== undefined ? " hors prime" : ""}</dd>
      </div>}
      <div><dt>Recette TTC</dt><dd>{formatKqCash(offer.payoutCents)}</dd></div>
    </dl>
    {premium && <p>Prime de {premium.bonusPercent.toLocaleString("fr-FR")} % incluse sur {grams(premium.units)}.</p>}
    <details className={styles.quoteBreakdown} data-sale-quote-breakdown>
      <summary>Retenues et factures <strong>{deductions > 0 ? "−" : ""}{formatKqCash(deductions)}</strong></summary>
      <dl>
        <div><dt>TVA mise de côté</dt><dd>{quote.vatCents === undefined ? "Non renseignée" : formatKqCash(quote.vatCents)}</dd></div>
        <div><dt>Analyses échues réglées</dt><dd>{quote.labPaidCents === undefined ? "Non renseigné" : formatKqCash(quote.labPaidCents)}</dd></div>
        <div><dt>Électricité et soins réglés</dt><dd>{formatKqCash(quote.electricityPaidCents)}</dd></div>
        {quote.supplierPaidCents !== undefined && quote.supplierPaidCents > 0 && <div><dt>Fournisseurs échus réglés</dt><dd>{formatKqCash(quote.supplierPaidCents)}</dd></div>}
      </dl>
      {!warning && <p>{offer.message}</p>}
    </details>
    {warning && <p>{offer.message}</p>}
    {offer.channel === "wholesale" && <small>Aucun gain de réputation. </small>}
    {!expired && <small>Offre valable jusqu’à {new Date(quote.expiresAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}.</small>}
  </>;
}

function Confirm({ confirmation, busy, error, now, onRequote, onActorChange, onClose, onConfirm }: { confirmation: Confirmation; busy: boolean; error: string; now?: number; onRequote: () => void; onActorChange: (id: string) => void; onClose: () => void; onConfirm: () => void }) {
  // A lost receipt may hide a completed sale. Retry its key even after expiry;
  // only an authoritative rejection permits replacing that request.
  const expired = Boolean(confirmation.offer && !confirmation.retrySameSale && now && now >= Date.parse(confirmation.offer.expiresAt));
  const needsRequote = expired || confirmation.requoteRequired;
  const confirmedWork = confirmation.processingWork?.quote ?? confirmation.preparation?.quote.processingWork?.quote;
  const blockedWork = confirmedWork?.source === "blocked" || confirmedWork?.bookedHours === 0;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    const trigger = confirmation.returnFocus ?? document.activeElement;
    node?.showModal();
    return () => { node?.close(); if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true }); };
  }, [confirmation.returnFocus]);
  return <dialog ref={dialog} className={styles.confirm} data-sale-dialog={!!confirmation.offer || undefined} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }} aria-labelledby="commerce-confirm-title">
    <header className={styles.confirmHeading}><h2 id="commerce-confirm-title">{confirmation.title}</h2>{!confirmation.offer && <button className={styles.close} type="button" onClick={onClose} disabled={busy} aria-label="Fermer la confirmation"><X /></button>}</header>
    <div className={styles.confirmBody} role="region" aria-label="Détails de l’opération" tabIndex={0}><p>{confirmation.description}</p>
    {confirmation.processingWork ? <><KqProcessingActorSelector quote={confirmation.processingWork.quote} actorId={String(confirmation.body.actorId ?? "auto")} disabled={busy || confirmation.retrySameWork} onChange={onActorChange} /><KqProcessingWorkSummary {...confirmation.processingWork} /></> : null}
    {confirmation.preparation ? <><KqPreparationSummary {...confirmation.preparation} /><p>La vente sera choisie à l’étape suivante{confirmation.preparation.quote.family === "hash" || confirmation.preparation.quote.family === "rosin" ? ", et ne pourra avoir lieu qu’après la transformation" : ""}.</p></> : confirmation.offer ? <SaleQuote quote={confirmation.offer} expired={!!needsRequote || !!confirmation.retrySameSale} /> : confirmation.body.command === "discard-listing" ? null : <strong className={styles.total}>{confirmation.cost ? formatKqCash(confirmation.cost) : confirmation.body.command === "buy-packaging" ? "Achat à vérifier au montant indiqué ci-dessus" : "Aucun débit immédiat"}</strong>}
    {expired ? <p className={styles.error}>Cette offre a expiré. Recalcule-la pour voir les commandes actuelles.</p> : null}
    {confirmation.retrySameSale && !needsRequote ? <p role="status">Le résultat de cette vente reste à vérifier. Confirmer à nouveau vérifie la même demande.</p> : null}
    {busy && !needsRequote && <KqPostHarvestPending />}
    {error ? <p role="alert" className={styles.error}>{error}</p> : null}
    {confirmation.retrySameWork ? <p role="status">Le reçu reste à vérifier. Confirme à nouveau la même demande avant de changer de personne ; les heures déjà comptées ne seront pas débitées deux fois.</p> : null}
    </div><footer className={styles.confirmFooter}>
      {confirmation.offer ? <p className={styles.confirmAmount}>{needsRequote ? "Offre à recalculer" : confirmation.retrySameSale ? "Montant de la demande à vérifier" : "Net prévu"}{!needsRequote ? <strong>{formatKqCash(confirmation.offer.netPayoutCents)}</strong> : null}</p> : null}
      <div className={styles.confirmActions}><button type="button" onClick={onClose} disabled={busy}>Revenir</button>{confirmation.processingWork || confirmation.preparation?.quote.processingWork ? <button type="button" disabled={busy || confirmation.retrySameWork} onClick={onRequote}>Actualiser les heures</button> : null}<button type="button" className={styles.primary} disabled={busy || blockedWork && !needsRequote} onClick={needsRequote ? onRequote : onConfirm}>{busy ? <LoaderCircle className={styles.spin} /> : <Check />} {busy ? needsRequote ? "Recalcul…" : "Validation…" : needsRequote ? "Recalculer l’offre" : confirmation.retrySameSale ? "Vérifier la vente" : confirmation.offer && confirmation.body.action === "sell" ? <span>Confirmer · <span className={styles.confirmQuantity}>{grams(confirmation.offer.offer.units)}</span></span> : "Confirmer"}</button></div></footer>
  </dialog>;
}

export function KqCommerceComputer({ onBusyChange }: { onBusyChange?: (busy: boolean) => void } = {}) {
  const api = useKqTutorialApi();
  const [data, setData] = useState<KqCommerceSnapshot | null>(null);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [confirm, setConfirm] = useState(false);
  const key = useRef("");
  const load = useCallback(() => { void request<KqCommerceSnapshot>(api, undefined, true).then(setData).catch(e => setError(e.message)); }, [api]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { onBusyChange?.(busy); return () => onBusyChange?.(false); }, [busy, onBusyChange]);
  async function buy() {
    setBusy(true); setError("");
    try { await request(api, { action: "buy-computer", requestKey: key.current }); setConfirm(false); load(); api.notify("kq:equipment-updated"); }
    catch (e) { setError(e instanceof Error ? e.message : "Achat indisponible."); } finally { setBusy(false); }
  }
  return <section className={styles.computer} aria-label="Matériel de vente en ligne">
    <KqCounterArt computer active={data?.online?.site.active}/>
    <div><h3>L’ordinateur de Kanab Quest</h3><p>Le matériel pour gérer ta boutique. Achat permanent : <strong>{formatKqCash(KQ_COMPUTER_PRICE_CENTS)}</strong>. Ouvre ensuite ton site de base gratuitement dans Commerce → Développer, sans abonnement, avec 2,5 % de frais sur les ventes. Tu pourras améliorer le site au fil de tes commandes.</p>
      {error ? <p role="alert" className={styles.error}>{error}</p> : null}
      {data?.computerOwned ? <strong><Check size={18} /> Ordinateur déjà acheté</strong> : confirm ? <div className={styles.actions}><span>Confirmer l’achat à 450 € ?</span><button disabled={busy} onClick={() => void buy()} className={styles.primary}>{busy ? "Achat…" : "Confirmer l’achat"}</button><button disabled={busy} onClick={() => setConfirm(false)}>Annuler</button></div>
        : <button className={styles.primary} disabled={!data || data.cashCents < KQ_COMPUTER_PRICE_CENTS} onClick={() => { key.current = createClientRequestKey(); setConfirm(true); }}>{!data ? "Chargement…" : data.cashCents < KQ_COMPUTER_PRICE_CENTS ? "Trésorerie insuffisante · 450 €" : "Acheter l’ordinateur · 450 €"}</button>}
    </div>
  </section>;
}

const channelTradeoffs: Record<KqSalesChannel, { advantage: string; drawback: string }> = {
  online: { advantage: "Prix libres · ventes hors connexion", drawback: "Audience à construire · qualité-prix décisif" },
  "cbd-shop": { advantage: "Gros volumes · paiement immédiat", drawback: "Qualité : fidélité · arômes recherchés : prime possible sur les fleurs" },
  wholesale: { advantage: "Toute qualité · quota disponible", drawback: "Prix bas · aucun gain de réputation" },
};

export type KqCommerceMode = "overview" | "demands" | "sales" | "dashboard";

export function KqCommerceDesk({ onOpenShop, onOpenTreasury, onOpenBusiness, onOpenProspecting, onOpenMerch, onOpenStorage, onOpenCulture, onOpenHarvests, mode, onModeChange, initialFlowerId, initialLotId, onLotSelectionChange, initialReceipt, initialListingId, initialContactId, initialShowcase = false, workshop = false, onBusyChange }: { onOpenShop: (equipmentCode?: string, flowerId?: string, lotId?: string) => void; onOpenTreasury?: () => void; onOpenBusiness?: () => void; onOpenProspecting?: () => void; onOpenMerch?: () => void; onOpenStorage?: (flowerId?: string, lotId?: string) => void; onOpenCulture?: () => void; onOpenHarvests?: () => void; mode?: KqCommerceMode; onModeChange?: (mode: KqCommerceMode, listingId?: string) => void; initialFlowerId?: string; initialLotId?: string; onLotSelectionChange?: (selectedId: string | undefined, flowerId?: string) => void; initialReceipt?: KqCommerceReceipt; initialListingId?: string; initialContactId?: string; initialShowcase?: boolean; workshop?: boolean; onBusyChange?: (busy: boolean) => void }) {
  const api = useKqTutorialApi();
  const heading = useRef<HTMLHeadingElement>(null);
  const focusMode = useRef(false);
  const focusListings = useRef(false);
  const clock = useRef<{ server: number; received: number } | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const refreshedPeriods = useRef(new Set<string>());
  const initialLot = useRef({ flowerId: initialFlowerId, lotId: initialLotId, resolved: false });
  const selectionEntry = useRef({ flowerId: initialFlowerId, lotId: initialLotId });
  const restoredReceipt = useRef(initialReceipt);
  const [lotNotice, setLotNotice] = useState("");
  const [liveNow, setLiveNow] = useState<number | undefined>(undefined);
  const [localMode, setLocalMode] = useState<KqCommerceMode>(initialFlowerId || initialLotId ? "sales" : "demands");
  const activeMode = workshop ? "sales" : mode ?? localMode;
  const dashboard = activeMode === "dashboard";
  const demands = activeMode === "demands";
  const sales = activeMode === "sales";
  const [data, setData] = useState<KqCommerceSnapshot | null>(null);
  const [loading, setLoading] = useState(true); const [refreshing, setRefreshing] = useState(false); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [contactSelection, setContactSelection] = useState({ entry: initialContactId, value: initialContactId ?? "" });
  if (contactSelection.entry !== initialContactId) setContactSelection({ entry: initialContactId, value: initialContactId ?? "" });
  const prospectedShopId = contactSelection.entry === initialContactId ? contactSelection.value : initialContactId ?? "";
  const setProspectedShopId = (value: string) => setContactSelection({ entry: initialContactId, value });
  const [channel, setChannel] = useState<KqSalesChannel | null>(null); const [policy, setPolicy] = useState<KqOnlinePrice>("advised");
  const [shopPrice, setShopPrice] = useState("3,00");
  const [selectedId, setSelectedId] = useState(""); const [quantity, setQuantity] = useState<string | null>(null); const [route, setRoute] = useState<KqMarketRouteCode>("raw");
  const [publishedCount, setPublishedCount] = useState(0);
  const [listingChange, setListingChange] = useState<KqListingChange | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null); const [receipt, setReceipt] = useState<SaleResult | null>(initialReceipt ?? null);
  const [pendingSale, setPendingSale] = useState<Confirmation | null>(null);
  const owner = useKqStaffRecoveryOwner();
  const saleBusy = useRef(false);
  const commandBusy = useRef(false);
  const [unconfirmedOnline, setUnconfirmedOnline] = useState<KqOnlinePendingOrder | null>(null);
  useEffect(() => {
    if (!owner || api.isTutorial || workshop) return;
    const frame = requestAnimationFrame(() => setUnconfirmedOnline(readKqOnlinePendingOrder(owner)));
    return () => cancelAnimationFrame(frame);
  }, [owner, api.isTutorial, workshop]);
  useEffect(() => {
    if (api.isTutorial || !owner || workshop) return;
    function sync(event?: StorageEvent) {
      if (!owner || saleBusy.current || (event?.key && event.key !== saleKey(owner))) return;
      try {
        const body = readSale(owner);
        setPendingSale(body ? { title: "Vérifier la vente", description: `Montant brut demandé : ${formatKqCash(body.expectedPayoutCents)}. Aucune nouvelle offre ne sera créée.`, retrySameSale: true, body } : null);
        if (event) setConfirmation(previous => previous?.body.action === "sell" ? null : previous);
      } catch (cause) { setError(cause instanceof Error ? cause.message : "Vente à vérifier."); }
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [api, owner, workshop]);
  const [pendingWork, setPendingWork] = useState<Confirmation | null>(null);
  const workshopBusy = busy || !!confirmation || !!pendingWork;
  useEffect(() => { onBusyChange?.(workshopBusy); }, [onBusyChange, workshopBusy]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);
  const [processingChoice, setProcessingChoice] = useState<{ scope: string; actorId: string } | null>(null);
  const [processingPreview, setProcessingPreview] = useState<{ source: KqMarketQuote; actorId: string; preparation?: KqMarketQuote; error: string } | null>(null);
  const load = useCallback(() => {
    if (inFlight.current) return inFlight.current;
    const pending = (async () => {
      setRefreshing(true);
      try {
        const result = await request<KqCommerceSnapshot>(api);
        if (!Array.isArray(result?.rawLots) || !Array.isArray(result?.stocks)) throw new Error("Le stock du comptoir est incomplet. Actualise pour retrouver ton lot.");
        if (result.customerDemand || result.business || result.demand) {
          const server = Date.parse(result.customerDemand?.serverNow ?? result.business?.serverNow ?? result.demand!.serverNow);
          clock.current = { server, received: performance.now() }; setLiveNow(server);
        }
        setData(result); setLoadError("");
      } catch (e) { setLoadError(e instanceof Error ? e.message : "Marché indisponible."); }
      finally { setLoading(false); setRefreshing(false); }
    })();
    inFlight.current = pending;
    void pending.finally(() => { if (inFlight.current === pending) inFlight.current = null; });
    return pending;
  }, [api]);
  const saveShopLabel = useCallback(async (label: KqShopLabel, requestKey: string) => {
    if (api.isTutorial || commandBusy.current) throw new Error("Une autre opération est en cours.");
    commandBusy.current = true;
    setBusy(true);
    try {
      const saved = await request<{ labelAlbum: KqShopLabel[] }>(api, { action: "online", command: "save-label", payload: { label }, requestKey }, false, AbortSignal.timeout(20_000));
      if (!Array.isArray(saved.labelAlbum)) throw new Error("L’enregistrement de l’étiquette n’a pas été confirmé.");
      setData(previous => previous?.online ? { ...previous, online: { ...previous.online, labelAlbum: saved.labelAlbum } } : previous);
    } finally { commandBusy.current = false; setBusy(false); }
  }, [api]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const changed = selectionEntry.current.flowerId !== initialFlowerId || selectionEntry.current.lotId !== initialLotId;
      if (changed) {
        selectionEntry.current = { flowerId: initialFlowerId, lotId: initialLotId };
        const ownSelection = initialLot.current.resolved && initialLot.current.lotId === initialLotId
          && initialLot.current.flowerId === initialFlowerId;
        if (!ownSelection) {
          initialLot.current = { flowerId: initialFlowerId, lotId: initialLotId, resolved: false };
          setChannel(null); setQuantity(null); setRoute("raw"); setPolicy("advised"); setShopPrice("3,00"); setReceipt(null); setConfirmation(null);
        }
      }
      if (!data || initialLot.current.resolved) return;
      initialLot.current.resolved = true;
      const target = getKqCommerceFlowerSelection(workshop ? { ...data, stocks: data.stocks.filter(stock => stock.route !== "raw" && stock.route !== "biomass") } : data,
        initialLot.current.flowerId, initialLot.current.lotId);
      focusMode.current = target.status !== "none";
      setSelectedId(target.status === "selected" ? target.selectedId : "");
      if (initialContactId && target.status === "selected" && data.stocks.some(stock => stock.id === target.selectedId && stock.route === "raw")
        && data.prospectedShops?.some(shop => shop.id === initialContactId && !shop.served)) setChannel("cbd-shop");
      setLotNotice(target.status === "missing" ? "Ce lot n’est pas disponible dans le stock confirmé. Il a pu être vendu ou transformé. Aucun autre produit n’a été sélectionné." : "");
    });
    return () => cancelAnimationFrame(frame);
  }, [data, initialFlowerId, initialLotId, initialContactId, workshop]);
  useEffect(() => {
    const tick = () => {
      if (!document.hidden && clock.current) setLiveNow(clock.current.server + Math.max(0, performance.now() - clock.current.received));
    };
    const resume = () => { tick(); if (!document.hidden && clock.current) void load(); };
    const timer = window.setInterval(tick, confirmation?.offer ? 1000 : 15000);
    document.addEventListener("visibilitychange", resume);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", resume); };
  }, [load, confirmation?.offer]);
  useEffect(() => {
    if (!data?.online && !data?.customerDemand) return;
    const timer = window.setInterval(() => { if (!document.hidden && !busy && !confirmation) void load(); }, 60000);
    return () => window.clearInterval(timer);
  }, [data?.online, data?.customerDemand, busy, confirmation, load]);
  useEffect(() => {
    const demandPreviewAt = data?.customerDemand ? kqCustomerDemandPreviewAt(data.customerDemand.endsAt, data.gameClockCutoverAt) : undefined;
    const workOrders = data?.online && "workOrders" in data.online && Array.isArray(data.online.workOrders) ? data.online.workOrders : [];
    const workDeadlines = workOrders.flatMap((order: unknown) => order && typeof order === "object" && "readyAt" in order && typeof order.readyAt === "string" && Number.isFinite(Date.parse(order.readyAt)) ? [order.readyAt] : []);
    const events = [...workDeadlines,data?.wholesale?.resetsAt, data?.customerDemand?.endsAt, demandPreviewAt, data?.demand?.growthResetsAt, data?.business?.nextEventAt, ...(data?.rawLots ?? []).map(lot => lot.storage?.nextChangeAt), ...(data?.stocks ?? []).flatMap(lot => [lot.storage?.nextChangeAt, lot.processingWork?.readyAt, lot.processingWork?.finalReadyAt, lot.processingWork ? null : lot.processingReadyAt])].filter((value): value is string => Boolean(value) && !refreshedPeriods.current.has(value!));
    const reset = events.sort((a, b) => Date.parse(a) - Date.parse(b))[0];
    if (reset && liveNow && liveNow >= Date.parse(reset) && !busy && !confirmation) {
      refreshedPeriods.current.add(reset); void load();
    }
  }, [data, liveNow, busy, confirmation, load]);
  useEffect(() => { void load(); return api.subscribe(["kq:equipment-updated", "kq:storage-updated", "kq:staff-updated"], () => { void load(); }); }, [load, api]);
  const stock = data?.stocks.find(s => s.id === selectedId);
  const raw = data?.rawLots.find(l => `raw:${l.flowerId}` === selectedId);
  const saleComplete = sales && receipt?.action === "sell";
  const saleReceiptComplete = !!(saleComplete && (receipt.flowerId?.trim() || receipt.stockId?.trim()) && typeof receipt.units === "number" && Number.isFinite(receipt.units) && receipt.units > 0);
  const salePaid = !!(saleComplete && Number.isSafeInteger(receipt.netPayoutCents) && receipt.netPayoutCents! > 0);
  const soldStock = saleComplete ? data?.stocks.find(item => item.id === receipt.stockId) : undefined;
  const canSellRemaining = soldStock && !loadError && receipt?.remainingUnits !== 0 && soldStock.remainingUnits > 0;
  const onlineScreen = sales && channel === "online" && Boolean(data?.online) && Boolean(stock);
  const compactSales = sales && !workshop && !api.isTutorial && data?.online?.version === 1;
  const showOffers = compactSales && !!stock && !onlineScreen && !saleComplete;
  const startingWithoutEquipment = sales && !!data && !data.computerOwned && data.shopPartners === 0;
  const starterPath = !compactSales && startingWithoutEquipment && data && stock && !channel
    ? (["cbd-shop", "wholesale"] as const).find(code =>
        quoteKqCommerce(data, stock, code, "advised", undefined, liveNow).units > 0)
    : undefined;
  const channelOrder = starterPath === "wholesale" ? (["wholesale", "cbd-shop", "online"] as const) : (["cbd-shop", "wholesale", "online"] as const);
  const missingRequestedLot = sales && !saleComplete && ((Boolean(lotNotice) && !selectedId) || Boolean(selectedId && data && !raw && !stock));
  const screen = activeMode === "overview" ? "overview" : demands ? "demands" : dashboard ? "dashboard" : missingRequestedLot ? "missing-lot" : saleComplete ? "receipt" : onlineScreen ? "online" : stock ? showOffers ? "distribution" : channel ? "offer" : "distribution" : raw ? "preparation" : "lots";
  useEffect(() => {
    if (focusMode.current && heading.current) {
      // The targeted listing owns focus when opening its price editor.
      if (!dashboard || !initialListingId) heading.current?.focus({ preventScroll: false });
      focusMode.current = false;
    }
  }, [screen, selectedId, saleComplete, dashboard, initialListingId]);
  useEffect(() => {
    if (dashboard && focusListings.current) {
      document.querySelector<HTMLElement>("[data-online-listings-heading]")?.focus();
      focusListings.current = false;
    }
  }, [dashboard]);
  const productOptions = workshop ? raw?.options.filter(quote => quote.family === "hash" || quote.family === "rosin") : raw?.options;
  const sourceProduct = productOptions?.find(q => q.route === route) ?? (workshop
    ? productOptions?.find(q => q.available) ?? productOptions?.[0]
    : productOptions?.find(q => q.route === "raw"));
  const processingScope = `${raw?.flowerId ?? ""}:${sourceProduct?.route ?? ""}`;
  const processingActorId = processingChoice?.scope === processingScope ? processingChoice.actorId : "auto";
  const selectedProcessingPreview = processingPreview && processingPreview.source === sourceProduct && processingPreview.actorId === processingActorId ? processingPreview : null;
  const processingQuotePending = processingActorId !== "auto" && !!sourceProduct?.processingWork && !selectedProcessingPreview;
  const processingQuoteError = selectedProcessingPreview?.error ?? "";
  const activeProduct = processingActorId !== "auto" && sourceProduct?.processingWork
    ? selectedProcessingPreview?.preparation ?? { ...sourceProduct, available: false, processingWork: { ...sourceProduct.processingWork, quote: undefined } }
    : sourceProduct;
  useEffect(() => {
    if (processingActorId === "auto" || !sourceProduct?.processingWork || !raw?.flowerId) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const result = await request<{ quote: KqProcessingWorkQuote; preparation: KqMarketQuote }>(api,
          { action: "processing-quote", flowerId: raw.flowerId, route: sourceProduct.route, actorId: processingActorId }, false, controller.signal);
        if (!isKqProcessingWorkQuote(result.quote) || result.quote.flowerId !== raw.flowerId || result.quote.actorId !== processingActorId
          || result.preparation?.route !== sourceProduct.route || result.preparation.processingWork?.quote?.token !== result.quote.token) throw new Error("Le devis de travail est indisponible. Actualise les heures.");
        if (!controller.signal.aborted) setProcessingPreview({ source: sourceProduct, actorId: processingActorId, preparation: result.preparation, error: "" });
      } catch (cause) {
        if (!controller.signal.aborted) setProcessingPreview({ source: sourceProduct, actorId: processingActorId, error: cause instanceof Error ? cause.message : "Devis indisponible." });
      }
    })();
    return () => controller.abort();
  }, [api, sourceProduct, raw?.flowerId, processingActorId]);
  const selectedContact = data?.prospectedShops?.find(shop => shop.id === prospectedShopId);
  function remainingContactUnits(shop: NonNullable<typeof selectedContact>) {
    return "remainingUnits" in shop && typeof shop.remainingUnits === "number" && Number.isSafeInteger(shop.remainingUnits) && shop.remainingUnits >= 0 ? Math.min(shop.capacityUnits, shop.remainingUnits) : shop.capacityUnits;
  }
  function contactUnavailable(shop: NonNullable<typeof selectedContact>) {
    const next = "nextAvailableAt" in shop && typeof shop.nextAvailableAt === "string" && Number.isFinite(Date.parse(shop.nextAvailableAt)) ? shop.nextAvailableAt : null;
    return next && (liveNow === undefined || Date.parse(next) > liveNow) ? `à recontacter le ${new Date(next).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} (heure réelle)` : "déjà livrée sur ce cycle";
  }
  const contact = channel === "cbd-shop" && stock?.route === "raw" ? selectedContact : undefined;
  const contactMissing = !!(sales && !workshop && prospectedShopId && data && !selectedContact);
  const cannotQuoteContact = contactMissing && channel === "cbd-shop";
  const negotiate = !showOffers && !!(channel === "cbd-shop" && stock?.route === "raw" && data?.online?.version === 1
    && data.shopPricingVersion === 1 && data.prospectedShops?.length);
  const shopAsk = negotiate ? parseKqShopAskPrice(shopPrice) : undefined;
  const shopNetwork = data && stock && shopAsk !== undefined
    ? previewKqShopNetwork(data, stock, data.prospectedShops ?? [], shopAsk, liveNow) : undefined;
  const willingShopIds = shopNetwork ? new Set(shopNetwork.interested.map(shop => shop.id)) : null;
  const needsNamedBuyer = negotiate && !contact && shopAsk !== undefined && shopAsk !== KQ_SHOP_PRICE_REFERENCE_CENTS;
  const priceInvalid = negotiate && shopAsk === undefined;
  const saleQuantity = parseKqSaleQuantity(quantity);
  const offer = data && stock && channel && !showOffers ? (contact
    ? quoteKqProspectedShop(data, stock, contact, saleQuantity.units, liveNow, shopAsk)
    : quoteKqCommerce(data, stock, channel, policy, saleQuantity.units, liveNow)) : null;
  const flavorRequest = data?.customerDemand?.requests.find(request => request.channel === channel);
  const flavorMatch = flavorRequest && stock ? getKqCustomerDemandFlavorMatch(flavorRequest, stock.varietyCode) : null;
  const unappliedFlavorReason = stock && isKqCustomerDemandProduct(stock.route) && offer && !offer.customerDemand && !offer.reason && flavorRequest && flavorMatch?.matchedFlavorCount
    ? (liveNow ?? Date.parse(data!.customerDemand!.serverNow)) >= Date.parse(data!.customerDemand!.endsAt) ? "Cette demande est terminée : actualise les offres."
      : flavorRequest.remainingUnits <= 0 ? "Le volume bonifié de cette demande est épuisé."
        : getKqCommerceStockQuality(stock) < flavorRequest.minimumQuality ? `Cette demande exige une qualité d’au moins ${qualityScore(flavorRequest.minimumQuality)}.`
          : !isKqCommerceStockMature(stock, liveNow) ? "Le curing doit être terminé pour recevoir la prime de goûts." : null
    : null;
  const inputInvalid = !saleQuantity.valid || (saleQuantity.units !== undefined && saleQuantity.units > (offer?.maxUnits ?? 0));
  const cost = activeProduct?.market?.processingCostCents ?? 0;
  const overflowUnits = raw?.storage?.capacity?.overflowUnits ?? 0;
  const workQuote = activeProduct?.processingWork?.quote;
  const processingQuoteUnavailable = !!activeProduct?.processingWork && (!isKqProcessingWorkQuote(workQuote) || workQuote.source === "blocked" || workQuote.bookedHours <= 0);
  const canPrepare = !overflowUnits && !processingQuoteUnavailable && activeProduct && (activeProduct.route === "raw" || activeProduct.route === "biomass" || activeProduct.available);
  const rawSummary = raw ? getKqLotSummary({ kind: "raw", lot: raw }) : null;
  // A locked route legitimately has no work quote yet. Show the real prerequisite first.
  const routeBlock = (workshop || compactSales) && activeProduct && !activeProduct.available && activeProduct.route !== "raw" && activeProduct.route !== "biomass"
    && !workQuote && !processingQuotePending && !processingQuoteError && !api.isTutorial ? activeProduct.blockedReason : null;
  const processingQuality = raw?.storage?.conditionScore ?? raw?.juryScore;
  const needsQuality = !!(routeBlock && activeProduct && processingQuality != null
    && processingQuality < activeProduct.minimumJuryScore && (!raw?.storage || raw.storage.stage === "ready"));
  const hasAlternative = productOptions?.some(q => q.available || q.route === "raw" || q.route === "biomass");
  // Only link the catalogue for an equipment lock. Repairs, progression and storage have different remedies.
  const missingMachine = workshop && !needsQuality && activeProduct && routeBlock === "Équipement de transformation manquant ou non installé."
    ? KQ_EQUIPMENT_CATALOG.find(item => item.category === "processing" && item.purchasable
      && item.unlocks.includes(activeProduct.missingUnlocks[0])) : undefined;
  const lotFlowerId = raw?.flowerId ?? stock?.flowerId;
  const storageHref = lotFlowerId ? `/arene/placard?view=harvests&section=storage&flower=${encodeURIComponent(lotFlowerId)}&from=market&fromSection=sales&fromFlower=${encodeURIComponent(lotFlowerId)}&fromLot=${encodeURIComponent(selectedId)}` : "/arene/placard?view=harvests&section=storage";
  function choose(id: string) {
    const pickedStock = data?.stocks.find(item => item.id === id);
    const flowerId = pickedStock?.flowerId ?? data?.rawLots.find(item => `raw:${item.flowerId}` === id)?.flowerId;
    initialLot.current = { flowerId, lotId: id || undefined, resolved: true };
    focusMode.current = true; setSelectedId(id); setQuantity(null); setRoute("raw"); setChannel(pickedStock?.route === "raw" && selectedContact && !selectedContact.served ? "cbd-shop" : null); setPolicy("advised"); setShopPrice("3,00"); setReceipt(null); setError(""); setLotNotice("");
    onLotSelectionChange?.(id || undefined, flowerId);
  }
  function changeMode(next: KqCommerceMode, listingId?: string) { focusMode.current = true; setListingChange(null); setLocalMode(next); onModeChange?.(next, listingId); }
  function chooseChannel(code: KqSalesChannel | null) {
    focusMode.current = true; setChannel(code); setPolicy("advised"); setError("");
    if (!compactSales) { setQuantity(null); setShopPrice("3,00"); }
  }
  function chooseDemandLot(id: string, code: KqSalesChannel) {
    if (!sales) {
      focusMode.current = true;
      setLocalMode("sales");
      if (!onLotSelectionChange) onModeChange?.("sales");
    }
    choose(id);
    if (!id.startsWith("raw:")) chooseChannel(code);
  }
  function openDemandListings() {
    if (dashboard) document.querySelector<HTMLElement>("[data-online-listings-heading]")?.focus();
    else {
      focusListings.current = true;
      changeMode("dashboard");
    }
  }
  function browseDemandLots() {
    choose("");
    if (!sales && !onLotSelectionChange) changeMode("sales");
    else heading.current?.focus();
  }
  function ask(title: string, description: string, body: Record<string, unknown>, cost?: number) {
    if (unconfirmedOnline && body.action === "online" && (body.command === "create-listing" || body.command === "buy-packaging")) {
      setError("Vérifie d’abord la demande en attente.");
      return;
    }
    setError(""); setListingChange(null); setConfirmation({ title, description, body: { ...body, requestKey: createClientRequestKey() }, cost });
  }
  function askPreparation() {
    if (pendingWork) { setConfirmation(pendingWork); return; }
    if (!raw || !activeProduct || !canPrepare || busy || loadError || !data || cost > data.cashCents) return;
    setError("");
    setConfirmation({
      title: activeProduct.family === "hash" || activeProduct.family === "rosin" ? "Lancer la transformation" : "Préparer ce lot",
      description: `${raw.varietyName} · Lot ${raw.flowerId.slice(0, 8)} · ${productName(activeProduct.route)}`,
      body: { action: "prepare", flowerId: raw.flowerId, route: activeProduct.route, expectedCostCents: cost, ...(workQuote ? { expectedWork: workQuote.token, ...(processingActorId === "auto" ? {} : { actorId: processingActorId }) } : {}), requestKey: createClientRequestKey() },
      cost, preparation: { quote: activeProduct, costCents: cost },
    });
  }
  async function askProcessingWork(previous?: Confirmation, actorId?: string) {
    if (pendingWork) { setConfirmation(pendingWork); return; }
    const plan = previous?.processingWork?.plan ?? previous?.preparation?.quote.processingWork ?? stock?.processingWork?.plan;
    const flowerId = previous?.body.flowerId ?? stock?.flowerId;
    if (!plan || !flowerId || busy || loadError) return;
    const chosenActor = actorId ?? (typeof previous?.body.actorId === "string" ? previous.body.actorId : "auto");
    const preparationRoute = previous?.preparation?.quote.route;
    const trigger = previous?.returnFocus ?? document.activeElement;
    setBusy(true); setError("");
    if (previous) setConfirmation({ ...previous, requoteRequired: true, body: { ...previous.body, actorId: chosenActor } });
    try {
      const result = await request<{ quote: KqProcessingWorkQuote; preparation?: KqMarketQuote }>(api, { action: "processing-quote", flowerId, ...(chosenActor === "auto" ? {} : { actorId: chosenActor }), ...(preparationRoute ? { route: preparationRoute } : {}) });
      if (!isKqProcessingWorkQuote(result.quote) || result.quote.flowerId !== flowerId || chosenActor !== "auto" && result.quote.actorId !== chosenActor) throw new Error("Le devis de travail est indisponible. Actualise les heures.");
      if (preparationRoute && previous) {
        if (result.preparation?.route !== preparationRoute || result.preparation.processingWork?.quote?.token !== result.quote.token) throw new Error("Le devis de préparation est indisponible. Actualise les heures.");
        const costCents = result.preparation.market?.processingCostCents ?? 0;
        setConfirmation({ ...previous, requoteRequired: false, preparation: { quote: result.preparation, costCents }, cost: costCents,
          body: { ...previous.body, actorId: chosenActor, expectedCostCents: costCents, expectedWork: result.quote.token, requestKey: createClientRequestKey() } });
        return;
      }
      setConfirmation({ title: "Reprendre la transformation", description: previous?.description ?? `${stock?.name ?? "Lot"} · vérifie le travail couvert par les heures disponibles.`, processingWork: { plan, quote: result.quote }, cost: 0,
        returnFocus: trigger instanceof HTMLElement ? trigger : undefined,
        body: { action: "processing-work", flowerId, ...(chosenActor === "auto" ? {} : { actorId: chosenActor }), expectedWork: result.quote.token, requestKey: createClientRequestKey() } });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Devis indisponible."); }
    finally { setBusy(false); }
  }
  function openBusiness(event: MouseEvent<HTMLAnchorElement>) {
    if (onOpenBusiness) { event.preventDefault(); onOpenBusiness(); }
  }
  function openStorage(event: MouseEvent<HTMLAnchorElement>) {
    if (onOpenStorage) { event.preventDefault(); onOpenStorage(raw?.flowerId ?? stock?.flowerId, selectedId || undefined); }
  }
  async function examineSale(previous?: Confirmation, explicit?: SaleQuoteRequest) {
    if (busy) return;
    if (pendingSale) { setConfirmation(pendingSale); setError(""); return; }
    if (!previous && (loadError || (!explicit && (cannotQuoteContact || needsNamedBuyer || priceInvalid)))) return;
    if (explicit && (!showOffers || explicit.stockId !== stock?.id || explicit.units <= 0 || !saleQuantity.valid
      || (saleQuantity.units !== undefined && explicit.units !== saleQuantity.units))) return;
    const saleQuoteRequest: SaleQuoteRequest | undefined = previous?.saleQuoteRequest ?? explicit ?? (stock && offer && channel && !offer.reason && !inputInvalid
      ? { stockId: stock.id, channel, policy, units: offer.units, ...(contact ? { prospectedShopId: contact.id, ...(shopAsk !== undefined ? { shopAskCentsPerGram: shopAsk } : {}) } : {}) } : undefined);
    if (!saleQuoteRequest) return;
    // Capture before disabling the trigger for the asynchronous quote request.
    const trigger = previous?.returnFocus ?? document.activeElement;
    if (previous) setConfirmation({ ...previous, requoteRequired: true });
    setBusy(true); setError("");
    try {
      const prepared = await request<PreparedOffer>(api, { action: "quote", ...saleQuoteRequest });
      if (prepared.offer.reason || prepared.offer.units <= 0) {
        if (compactSales) { if (previous) setConfirmation(null); await load(); }
        throw new Error(prepared.offer.reason ?? "Aucune commande disponible.");
      }
      if (compactSales && (prepared.offer.units !== saleQuoteRequest.units
        || prepared.partner?.id !== saleQuoteRequest.prospectedShopId || prepared.offer.channel !== saleQuoteRequest.channel)) {
        if (previous) setConfirmation(null);
        await load();
        throw new Error("Cette offre a changé. Vérifie la quantité et choisis à nouveau ton acheteur.");
      }
      const quotedStock = prepared.stock ?? (stock ? { ...stock, quality: getKqCommerceStockQuality(stock) } : undefined);
      const description = quotedStock
        ? `${quotedStock.name} · ${productName(quotedStock.route)} · Qualité ${qualityScore(quotedStock.quality)} · ${grams(quotedStock.remainingUnits - prepared.offer.units)} après vente.`
        : previous?.description ?? "Vérifie le nouveau montant avant de confirmer.";
      setConfirmation({ title: `Devis · ${prepared.partner?.name ?? (compactSales && saleQuoteRequest.channel === "cbd-shop" && stock?.route === "raw" ? "Réseau général" : KQ_CHANNELS[saleQuoteRequest.channel].name)}`, description, offer: prepared, saleQuoteRequest, returnFocus: trigger instanceof HTMLElement ? trigger : undefined,
        body: { action: "sell", quoteId: prepared.quoteId, expectedPayoutCents: prepared.offer.payoutCents, requestKey: createClientRequestKey() } });
    } catch (e) { setError(e instanceof Error ? e.message : "Offre indisponible."); } finally { setBusy(false); }
  }
  async function commit() {
    if (!confirmation || confirmation.requoteRequired || busy || saleBusy.current || commandBusy.current) return;
    commandBusy.current = true;
    const recoverable = !api.isTutorial && isKqRecoverableOnlineOrder(confirmation.body)
      ? { title: confirmation.title, description: confirmation.description, body: confirmation.body } : null;
    if (recoverable) {
      setUnconfirmedOnline(recoverable);
      if (owner) persistKqOnlinePendingOrder(owner, recoverable);
    }
    const sale = confirmation.body.action === "sell";
    saleBusy.current = sale;
    setBusy(true); setError("");
    try {
      const result = sale && !api.isTutorial
        ? await recoverableSale(owner, confirmation.body, !!confirmation.retrySameSale,
          body => request<KqCommerceReceipt>(api, body, false, AbortSignal.timeout(20_000)))
        : await request<KqCommerceReceipt & { listingId?: string; readyAt?: string }>(api, confirmation.body);
      if (sale) {
        setPendingSale(null);
        if (compactSales) setProspectedShopId("");
      }
      if (recoverable) {
        setUnconfirmedOnline(null);
        if (owner) persistKqOnlinePendingOrder(owner, null);
      }
      if (confirmation.processingWork || confirmation.preparation?.quote.processingWork) setPendingWork(null);
      // Use the server quote's starting clientele and the committed receipt's final value.
      // Keeping the quote through retries avoids attributing a later sale's gains to this one.
      const quoted = confirmation.offer?.offer;
      const satisfaction = result.satisfaction ?? quoted?.satisfaction;
      const clientsBefore = result.clientsBefore ?? quoted?.clientsBefore;
      const feedback = result.action === "sell" && satisfaction && Number.isFinite(clientsBefore) && Number.isFinite(result.clientsAfter)
        ? { satisfaction, clientsDelta: result.clientsAfter! - clientsBefore! } : undefined;
      focusMode.current = true;
      setConfirmation(null); setReceipt({ ...result, feedback }); setQuantity(null);
      if (sale && !sales) changeMode("sales");
      if (!api.isTutorial && result.action === "sell" && !result.replayed
        && result.flowerId && typeof result.units === "number" && Number.isSafeInteger(result.units) && result.units > 0
        && Number.isSafeInteger(result.cashAfterCents) && typeof confirmation.body.requestKey === "string") {
        void measureKqGameMilestone("jeu_vente_confirmee", confirmation.body.requestKey);
      }
      if (result.action === "prepare" && result.stockId) {
        const flowerId = result.flowerId ?? raw?.flowerId;
        initialLot.current = { flowerId, lotId: result.stockId, resolved: true };
        setSelectedId(result.stockId); setChannel(null);
        onLotSelectionChange?.(result.stockId, flowerId);
      }
      await load(); api.notify("kq:equipment-updated");
      const { action, command, payload } = confirmation.body;
      const listingId = payload && typeof payload === "object" && "listingId" in payload ? payload.listingId : undefined;
      if (action === "online" && (command === "pause-listing" || command === "resume-listing" || command === "discard-listing") && typeof listingId === "string") {
        setListingChange({ listingId, status: command === "discard-listing" ? "discarded" : command === "pause-listing" ? "paused" : "active" });
      }
      if (confirmation.body.action === "processing-work" || confirmation.preparation?.quote.processingWork) api.notify("kq:staff-updated");
      if (action === "online" && command === "create-listing") {
        if (!api.isTutorial && payload && typeof payload === "object" && "stockId" in payload && typeof payload.stockId === "string" && "packagingCode" in payload && typeof payload.packagingCode === "string") {
          writeKqOnlineLabelDraft(kqOnlineLabelDraftKey(owner, payload.stockId, payload.packagingCode), null);
        }
        const published = "listingId" in result && typeof result.listingId === "string" ? result.listingId : undefined;
        // Some receipts omit the listing ID. Close the packing form only after a successful creation.
        setPublishedCount(value => value + 1);
        changeMode("dashboard", published);
      }
    } catch (e) {
      if (recoverable && e instanceof Error && "status" in e && (e.status === 400 || e.status === 422)) {
        // A business refusal did not consume stock; refresh what is already owned before a new quote.
        setUnconfirmedOnline(null);
        if (owner) persistKqOnlinePendingOrder(owner, null);
        setConfirmation(null);
        await load();
      }
      if (sale && (e instanceof KqCommerceOfferChangedError || (e instanceof Error && "status" in e && e.status === 400))) {
        setPendingSale(null);
        setConfirmation(confirmation.saleQuoteRequest ? { ...confirmation, requoteRequired: true, retrySameSale: false } : null);
      } else if (sale) {
        if (!api.isTutorial) {
          let saved = null;
          try { saved = owner ? readSale(owner) : null; } catch { /* No new request without a readable key. */ }
          if (!saved || saved.requestKey !== confirmation.body.requestKey) {
            setConfirmation(null);
            setPendingSale(saved ? { title: "Vérifier la vente", description: `Montant brut demandé : ${formatKqCash(saved.expectedPayoutCents)}.`, retrySameSale: true, body: saved } : null);
            setError(e instanceof Error ? e.message : "Vente à vérifier.");
            return;
          }
        }
        const pending = { ...confirmation, retrySameSale: true };
        setPendingSale(pending); setConfirmation(pending);
      } else if (confirmation.processingWork || confirmation.preparation?.quote.processingWork) {
        const rejected = e instanceof Error && "status" in e && typeof e.status === "number" && e.status >= 400 && e.status < 500;
        if (rejected) { setPendingWork(null); setConfirmation({ ...confirmation, requoteRequired: true, retrySameWork: false }); }
        else { const pending = { ...confirmation, retrySameWork: true }; setPendingWork(pending); setConfirmation(pending); }
      }
      setError(e instanceof Error ? e.message : "Opération indisponible.");
    } finally { commandBusy.current = false; saleBusy.current = false; setBusy(false); }
  }
  const emptyComptoir = Boolean(data && !data.rawLots.length && !data.stocks.length);
  const title = workshop ? missingRequestedLot ? "Lot indisponible" : stock ? "Suivi de la transformation" : raw ? "Préparer une extraction" : "Extractions de l’atelier"
    : showOffers ? "Voir les devis" : compactSales && screen === "lots" && !emptyComptoir ? "Mes lots"
    : dashboard ? "Mon stock en vente" : missingRequestedLot ? "Lot indisponible" : saleComplete ? "Vente terminée" : onlineScreen ? "Préparer une annonce en ligne" : stock ? channel ? KQ_CHANNELS[channel].name : "Choisir où vendre" : raw ? "Préparer ma récolte" : emptyComptoir ? "Préparer une vente" : "Quelle récolte veux-tu vendre ?";
  const currentStep = saleComplete ? 4 : stock ? channel ? 3 : 2 : raw ? 1 : 0;
  const extracts = workshop ? data?.stocks.filter(item => item.route !== "raw" && item.route !== "biomass") ?? [] : [];
  const extractionLots = workshop && data && <div className={styles.extractionGuide}>
    <p>Choisis une récolte pour voir les produits possibles, le coût et la durée avant de confirmer.</p>
    <section aria-label="Récoltes à transformer" data-workshop-ready>
      <h4>À transformer <small>{data.rawLots.length}</small></h4>
      {!data.rawLots.length ? <><p>Aucune récolte disponible. Un lot doit passer au jury avant de pouvoir être transformé.</p>
        {onOpenHarvests ? <button className={styles.back} type="button" onClick={onOpenHarvests}>Voir mes récoltes <ArrowRight size={16} aria-hidden="true" /></button> : null}
      </> : <div className={styles.lotList}>
        {data.rawLots.map(item => <button type="button" key={item.flowerId} disabled={workshopBusy} onClick={() => choose(`raw:${item.flowerId}`)}>
          <span className={styles.lotIcon}><Leaf size={20} aria-hidden="true" /></span><span className={styles.lotText}><strong>{item.varietyName}</strong><small>{item.harvestGrams.toLocaleString("fr-FR")} g · Jury {qualityScore(item.juryScore)}</small></span>
          <span>Choisir <ArrowRight size={16} aria-hidden="true" /></span>
        </button>)}
      </div>}
    </section>
    <section aria-label="Suivre mes transformations" data-workshop-tracking>
      <h4>Suivre mes transformations <small>{extracts.length}</small></h4>
      {!extracts.length ? <p>Une fois lancée, ta transformation apparaîtra ici.</p> : <div className={styles.lotList}>
        {extracts.map(item => {
          const status = item.processingWork?.status;
          const readyAt = item.processingReadyAt ? Date.parse(item.processingReadyAt) : null;
          const completed = status === "completed" || (!status && (readyAt === null || (liveNow !== undefined && readyAt <= liveNow)));
          const label = completed ? "Terminé" : status === "blocked" ? "Heures à attribuer" : "En cours";
          return <button type="button" key={item.id} disabled={workshopBusy} onClick={() => choose(item.id)}>
            <span className={styles.lotIcon}>{completed ? <Check size={20} aria-hidden="true" /> : <Clock3 size={20} aria-hidden="true" />}</span>
            <span className={styles.lotText}><strong>{item.name}</strong><small>{productName(item.route)} · {label}</small></span>
            <span>{completed ? "Résultat" : "Suivre"} <ArrowRight size={16} aria-hidden="true" /></span>
          </button>;
        })}
      </div>}
    </section>
  </div>;
  const commercialLotSheet = stock ? <div className={styles.lotSheet}><KqLotSummary source={{ kind: "product", stock }} compact={screen === "distribution" || screen === "offer"}>
        <Link prefetch={false} data-commerce-open-lot-storage className={styles.back} href={storageHref} onClick={openStorage}>Stockage de cette récolte <ArrowRight size={16} aria-hidden="true" /></Link>
      </KqLotSummary></div> : null;
  if (activeMode === "overview") return <><KqShopOverview data={data} loading={loading} refreshing={refreshing} error={error || loadError} now={liveNow} headingRef={heading} onRefresh={() => void load()} onPrepareStock={browseDemandLots} onViewSales={listingId => changeMode("dashboard", listingId)} onViewDemands={() => changeMode("demands")} onOpenBusiness={onOpenBusiness} onOpenProspecting={onOpenProspecting} onOpenMerch={onOpenMerch} onOpenTreasury={onOpenTreasury} onOpenCulture={onOpenCulture} />
    {!api.isTutorial && data?.online?.version === 1 && <KqCommerceOverview data={data} onOpenShop={() => onOpenShop()} secondary />}
  </>;
  return <section className={styles.page} data-compact-sales={compactSales || undefined} data-screen={screen} data-warehouse-extracts={workshop || undefined} data-commerce-flower={raw?.flowerId ?? stock?.flowerId} data-commerce-lot={raw || stock ? selectedId : undefined} data-commerce-missing-flower={missingRequestedLot ? initialFlowerId : undefined} data-commerce-missing-lot={missingRequestedLot ? initialLotId ?? selectedId : undefined}
    data-sylvain-target={workshop ? "processing" : "commerce"} data-sylvain-seen={!api.isTutorial && !loading && !refreshing && !error && !loadError && (raw || stock) ? workshop ? "processing" : "commerce" : undefined} tabIndex={-1}
    data-guide-sale-confirmed={saleComplete && typeof receipt.flowerId === "string" && receipt.flowerId.trim().length > 0
      && typeof receipt.units === "number" && Number.isFinite(receipt.units) && receipt.units > 0 || undefined}
    data-guide-flower-id={saleComplete ? receipt.flowerId : undefined}>
    {!compactSales && !workshop && !dashboard && mode === undefined && <div className={styles.scenery} aria-hidden="true"><Image key={channel ?? "workshop"} src={channel ? KQ_CHANNELS[channel].image : "/placard/market-workshop-sylvain-v2.webp"} alt="" fill sizes="(max-width: 1200px) 100vw, 1120px" priority /></div>}
    {!workshop && <h1 className="sr-only" ref={!sales || loading || !data ? heading : undefined} data-commerce-view-heading={!sales || loading || !data || undefined} tabIndex={-1}>{demands ? "Demandes du moment" : dashboard ? "Mon stock en vente" : "Vendre"}</h1>}
    {!workshop && mode === undefined && (!compactSales || screen === "lots") ? <nav className={styles.standaloneNav} data-kq-palette="choices" aria-label="Mon commerce"><button type="button" aria-pressed={demands} onClick={() => changeMode("demands")}>Demandes du moment</button><button type="button" aria-pressed={sales} onClick={() => changeMode("sales")}>Vendre</button><button type="button" aria-pressed={dashboard} onClick={() => changeMode("dashboard")}>Mon stock en vente</button>{onOpenBusiness ? <button type="button" onClick={onOpenBusiness}>Développer</button> : null}</nav> : null}
    {(error || loadError) && !confirmation ? <p className={styles.error} role="alert">{error || loadError} <button onClick={() => void load()}>Actualiser</button></p> : null}
    {!workshop && dashboard && receipt?.readyAt && Number.isFinite(Date.parse(receipt.readyAt)) && (!liveNow || liveNow < Date.parse(receipt.readyAt)) ? <p role="status" data-commerce-pack-reserved>Stock réservé · conditionnement en cours. Fin prévue le {new Date(receipt.readyAt).toLocaleString("fr-FR", {day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})} (heure réelle). Les paquets ne sont pas encore en vente.</p> : null}
    {!workshop && !confirmation && saleComplete ? <KqEarnedMission key={receipt?.stockId} /> : null}
    {unconfirmedOnline && !confirmation && !workshop ? <div role="status" className={styles.error} data-pending-shop-order>
      <p>La réponse de la boutique n’a pas été reçue. Vérifie la même demande pour éviter de racheter ou de publier deux fois.</p>
      <button type="button" className={styles.back} disabled={busy} onClick={() => setConfirmation({ ...unconfirmedOnline, title: "Vérifier la même demande" })}>Reprendre la demande</button>
    </div> : null}
    {pendingSale && !confirmation ? <div role="status" className={styles.error} data-pending-commerce-sale>
      <p>La réponse de ta vente n’a pas été confirmée. Vérifie cette demande avant d’en préparer une autre.</p>
      <button type="button" disabled={busy} onClick={() => { setConfirmation(pendingSale); setError(""); }}>Vérifier la vente</button>
    </div> : null}
    {!loading && data && missingRequestedLot ? <section className={styles.missingLot} aria-labelledby="commerce-step-title">
      <h2 id="commerce-step-title" ref={heading} data-commerce-view-heading tabIndex={-1}>{title}</h2>
      <p>{initialFlowerId ? `Récolte ${initialFlowerId.slice(0, 8)}` : "Produit sélectionné"}{initialLotId ? ` · ${initialLotId.slice(0, 16)}` : ""}</p>
      <p role="status">{lotNotice || "Ce produit n’est plus disponible dans le stock confirmé. Actualise ce lot ou consulte tes autres produits."}</p>
      <button type="button" disabled={refreshing} onClick={() => { initialLot.current.resolved = false; void load(); }}>Actualiser ce lot</button>
      <button type="button" className={styles.primary} data-commerce-other-lots onClick={() => choose("")}>Voir mes autres lots <ArrowRight size={18} aria-hidden="true" /></button>
    </section> : null}
    {!loading && demands ? <KqCustomerDemandDashboard data={data} now={liveNow} busy={busy || refreshing} onRetry={() => void load()} onChooseLot={chooseDemandLot} onOpenCulture={onOpenCulture} onOpenListings={openDemandListings} onBrowseLots={browseDemandLots} /> : null}
    {!workshop && !demands && mode === undefined ? <button type="button" className={styles.back} onClick={() => changeMode("demands")}>← Demandes du moment</button> : null}
    {loading ? <KqGameLoading className={styles.loading}>{workshop ? "Lecture des lots de l’atelier…" : "Ouverture du comptoir…"}</KqGameLoading> : data && !demands && !missingRequestedLot ? <section key={screen} className={styles.flow} aria-labelledby={dashboard ? undefined : "commerce-step-title"}>
      {!compactSales && !api.isTutorial && !workshop && !dashboard && !starterPath && !emptyComptoir && !saleComplete ? <ol className={styles.steps} aria-label="Les étapes de la vente">{["Récolte", "Préparation", "Mode de vente", "Validation"].map((step, index) => <li key={step} aria-current={index === currentStep ? "step" : undefined} data-complete={index < currentStep}><span aria-hidden="true">{index < currentStep ? <Check size={13} /> : index + 1}</span>{step}</li>)}</ol> : null}
      {!dashboard && !saleComplete && (raw || stock || onlineScreen) ? <button className={styles.back} data-commerce-flow-back disabled={compactSales ? busy : workshop && workshopBusy}
        onFocus={event => {
          // A partially visible control may still be hidden by the sticky chapter bar.
          const button = event.currentTarget;
          if (!button.matches(":focus-visible")) return;
          const panel = button.closest<HTMLElement>("[data-village-activity-panel]");
          const bar = panel?.querySelector<HTMLElement>(":scope > [data-kq-section-header]");
          if (!panel || !bar) return;
          const offset = button.getBoundingClientRect().top - bar.getBoundingClientRect().bottom - 6;
          if (offset < 0) panel.scrollBy({ top: offset, behavior: "instant" });
        }} onClick={() => stock && channel && !showOffers ? chooseChannel(null) : choose("")}>← {stock && channel && !showOffers ? "Comparer les circuits" : "Retour aux lots"}</button> : null}
      {!dashboard ? <h2 id="commerce-step-title" ref={heading} data-commerce-view-heading tabIndex={-1} className={onlineScreen ? "sr-only" : undefined}>{title}</h2> : null}
      {sales && !workshop && !saleComplete && prospectedShopId && !contact && (!showOffers || stock?.route !== "raw") && !onlineScreen ? <div data-commerce-target-shop>
        <p>{showOffers && stock?.route !== "raw" && selectedContact ? `${selectedContact.name} accepte uniquement les fleurs entières.`
          : contactMissing ? "Cette boutique n’est pas disponible dans ton réseau. Aucun autre acheteur n’a été sélectionné."
          : selectedContact?.served ? `${selectedContact.name} : ${contactUnavailable(selectedContact)}.`
          : selectedContact ? `Destination : ${selectedContact.name} · ${selectedContact.city}. Choisis un lot de fleurs entières passé devant le jury.` : ""}</p>
        <button type="button" className={styles.back} onClick={() => setProspectedShopId("")}>Retirer la boutique du devis</button>
      </div> : null}
      {!showOffers && !dashboard && !saleComplete && !starterPath && !onlineScreen ? commercialLotSheet : null}
      {!dashboard && !saleComplete && stock && (stock.processingReadyAt || stock.processingWork) && (!showOffers || hasWorkPending(stock, liveNow)) ? <><KqCommerceWorkshopScene stock={stock} now={loadError ? undefined : liveNow} />{stock.processingWork?.status === "blocked" ? <div className={styles.actions}><button type="button" className={styles.primary} data-resume-processing disabled={busy || refreshing || !!loadError} onClick={() => void askProcessingWork()}>Reprendre la transformation <ArrowRight size={18} aria-hidden="true" /></button><button type="button" disabled={busy || refreshing} onClick={() => void load()}>Actualiser les heures</button></div> : null}</> : null}
      {!compactSales && !workshop && !dashboard && data.strength === "merchant" ? <p><Sparkles size={16} aria-hidden="true" /> Commercial · capacité en boutique +50 %. Le prix standard des fleurs entières reste identique. Le grossiste a un quota.</p> : null}
      {dashboard ? data.online ? !api.isTutorial && !workshop ? <KqShopWorkspace key={publishedCount}
          initialListingId={initialListingId} initialShowcase={initialShowcase} listingChange={listingChange} data={data} now={liveNow} busy={busy || !!confirmation}
          onAsk={ask} onOpenBusiness={onOpenBusiness} onOpenMerch={onOpenMerch}
          onOpenShop={() => onOpenShop("COMPUTER", raw?.flowerId ?? stock?.flowerId, selectedId || undefined)}
          onPrepareStock={browseDemandLots} owner={owner} onSaveLabel={saveShopLabel} />
        : <KqOnlineDashboard key={initialListingId ?? "all"} initialListingId={initialListingId} listingChange={listingChange} data={data} now={liveNow} busy={busy} onAsk={ask} onOpenBusiness={onOpenBusiness} onOpenMerch={onOpenMerch} onOpenShop={() => onOpenShop("COMPUTER", raw?.flowerId ?? stock?.flowerId, selectedId || undefined)} onPrepareStock={browseDemandLots} /> : <div className={styles.dashboardUnavailable}><p>Le suivi des annonces en ligne n’est pas disponible dans cet atelier.</p><button className={styles.primary} onClick={browseDemandLots}>Choisir un lot <ArrowRight size={18} aria-hidden="true" /></button></div> : saleComplete ? <div className={styles.saleDone} role="status" data-commerce-sale-receipt data-sylvain-target="sale-receipt" data-new-receipt={receipt !== restoredReceipt.current && !receipt.replayed || undefined}>
        <KqPostHarvestActionScene action="sale" shopId={receipt.prospectedShopId} channel={receipt.channel} phase={receipt === restoredReceipt.current || receipt.replayed || !saleReceiptComplete ? "recovered" : "confirmed"} label={saleReceiptComplete ? "Vente confirmée" : "Reçu de vente"} showCoins={salePaid} />
        {receipt.flowerId && <small className={styles.receiptPassport} data-passport-lot={receipt.flowerId}>Lot {postHarvestReference(receipt.flowerId)}</small>}
        <h3>{receipt.replayed ? "Reçu retrouvé · vente déjà comptée" : "Versement net"}</h3>
        <strong>{typeof receipt.netPayoutCents === "number" && Number.isSafeInteger(receipt.netPayoutCents) ? formatKqCash(receipt.netPayoutCents) : "Versement non renseigné"}</strong>
        {Number.isSafeInteger(receipt.cashAfterCents) && <p className={styles.receiptBalance}>Trésorerie après cette vente : <b>{formatKqCash(receipt.cashAfterCents)}</b></p>}
        <p>{receipt.lotName ?? soldStock?.name ?? "Lot vendu"}{receipt.units === undefined ? "" : ` · ${grams(receipt.units)} vendus`}{receipt.remainingUnits === undefined ? "" : ` · ${grams(receipt.remainingUnits)} restants`}.</p>
        {getKqProspectedShopName(receipt.prospectedShopId) ? <p data-commerce-receipt-shop>Boutique livrée : <strong>{getKqProspectedShopName(receipt.prospectedShopId)}</strong>.</p> : null}
        <div className={styles.receiptActions}>
          <button className={styles.primary} type="button" data-reopen-stock={canSellRemaining ? soldStock.id : undefined}
            disabled={busy || refreshing} onClick={() => choose(canSellRemaining ? soldStock.id : "")}>
            {canSellRemaining ? compactSales ? `Voir les offres · ${grams(soldStock.remainingUnits)}` : "Vendre le reste" : "Retour aux lots"}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
          {!api.isTutorial && receipt.channel === "wholesale" && receipt.remainingUnits === 0 && receipt.flowerId
            ? <ReturnToBed key={receipt.flowerId} flowerId={receipt.flowerId} /> : null}
          {compactSales && canSellRemaining && <button type="button" className={styles.back} disabled={busy || refreshing} onClick={() => choose("")}>Mes lots</button>}
        </div>
        <CustomerFeedback receipt={receipt} growthResetsAt={data.demand?.growthResetsAt} animate={receipt !== restoredReceipt.current && !receipt.replayed && saleReceiptComplete} />
        <details className={styles.saleBreakdown}>
          <summary>Détail du versement et des factures</summary>
          <p>Le versement tient compte de la TVA et des factures prélevées sur cette vente. Ce n’est pas le bénéfice de la culture.</p>
        {Number.isSafeInteger(receipt.payoutCents) && Number.isSafeInteger(receipt.netPayoutCents)
          && receipt.payoutCents! >= receipt.netPayoutCents! && <p data-sale-cash-change>
          {formatKqCash(receipt.payoutCents!)} TTC − {formatKqCash(receipt.payoutCents! - receipt.netPayoutCents!)} de retenues
          {" = "}{formatKqCash(receipt.netPayoutCents!)} ajoutés en caisse.
        </p>}
          <KqSaleReceiptAmounts receipt={receipt} className={styles.receiptAmounts} />
          {onOpenTreasury && <button className={styles.back} type="button" onClick={onOpenTreasury}>Voir mes factures</button>}
        </details>
        {!api.isTutorial && !workshop && <KqSaleOutlook receipt={receipt} />}

        {!compactSales && <p><strong>Loïc</strong> · {receipt.remainingUnits === undefined ? "Tu retrouveras cette livraison dans tes dernières ventes." : receipt.remainingUnits > 0 ? "Le reste du lot est conservé. Tu peux le proposer à un autre circuit." : "Tout ce produit a été vendu. Tu retrouveras son reçu dans tes dernières ventes."}</p>}
      </div> : onlineScreen ? <KqOnlineStore key={stock?.id} data={data} selectedStockId={stock?.id} now={liveNow} busy={busy || !!confirmation} onAsk={ask} onOpenBusiness={onOpenBusiness} onOpenShop={() => onOpenShop("COMPUTER", raw?.flowerId ?? stock?.flowerId, selectedId || undefined)} {...(api.isTutorial ? {} : { onSaveLabel: saveShopLabel, labelOwner: owner })} /> : raw && activeProduct ? <div className={styles.preparation} data-commerce-preparation>
        <div className={styles.preparationCard}>
          <header className={styles.preparationIdentity}><h3>{raw.varietyName}</h3><p>Lot {raw.flowerId.slice(0, 8)} · {rawSummary?.quality.value == null ? `Jury ${qualityScore(raw.juryScore)}` : `Qualité actuelle · ${qualityScore(rawSummary.quality.value)}`}</p></header>
          {!workshop && !compactSales && <KqPostHarvestRibbon stage="commerce" label="Préparer ton lot" {...postHarvestPassport({kind:"raw",lot:raw})} />}
          {rawSummary && rawSummary.state !== "Prêt à vendre" && !overflowUnits && !routeBlock ? <p role="status">{rawSummary.state} · {rawSummary.next}</p> : null}
          {overflowUnits > 0 ? <div role="status"><p className={styles.error}>{grams(overflowUnits)} n’ont pas de contenant. Range le surplus dans tes contenants disponibles ou consulte sa reprise avant de préparer le lot.</p><Link prefetch={false} href={storageHref} className={styles.primary} onClick={openStorage}>Gérer mes contenants et le surplus <ArrowRight size={18} /></Link></div> : null}
          {compactSales || (workshop && !api.isTutorial) ? <KqProductRoutes key={raw.flowerId} options={productOptions ?? []} selected={activeProduct.route}
            disabled={workshopBusy} onPick={next => { setRoute(next); setError(""); }} /> :
          <label className={styles.field}>Produit à préparer<span className={styles.productChoice}><select value={activeProduct.route} disabled={workshop && workshopBusy} onChange={e => setRoute(e.target.value as KqMarketRouteCode)}>{productOptions?.map(q => <option key={q.route} value={q.route}>{productName(q.route)}{q.available || q.route === "raw" || q.route === "biomass" ? "" : " · verrouillé"}</option>)}</select><ChevronDown size={18} aria-hidden="true" /></span></label>}
          {routeBlock && !overflowUnits ? <>
            <p role="status" data-route-block className={styles.error}>
              {needsQuality ? `Ce lot atteint ${qualityScore(processingQuality!)}. Il faut ${qualityScore(activeProduct.minimumJuryScore)}. ${hasAlternative ? "Choisis un autre produit." : "Reviens aux lots pour choisir une autre récolte."}` : routeBlock}
            </p>
            {missingMachine && <button className={styles.primary} type="button" data-workshop-equipment={missingMachine.code}
              disabled={workshopBusy} onClick={() => onOpenShop(missingMachine.code)}>Voir la machine · {missingMachine.name}</button>}
            {raw.storage && (raw.storage.stage !== "ready" || !raw.storage.capacity) && <Link prefetch={false} href={storageHref}
              className={styles.back} onClick={openStorage}>Voir ce lot au stockage <ArrowRight size={16} aria-hidden="true" /></Link>}
          </> : null}
          {!routeBlock && (!(workshop || compactSales) || !overflowUnits) ? <>
          {(workQuote ?? sourceProduct?.processingWork?.quote) ? <KqProcessingActorSelector quote={(workQuote ?? sourceProduct!.processingWork!.quote)!} actorId={processingActorId} disabled={busy || refreshing || !!pendingWork || !!loadError} onChange={actorId => setProcessingChoice({ scope: processingScope, actorId })} /> : null}
          {processingQuotePending ? <p role="status">Vérification des heures de la personne choisie…</p> : processingQuoteError ? <p role="alert" className={styles.error}>{processingQuoteError}</p> : null}
          <KqPreparationSummary quote={activeProduct} costCents={cost} />
          {!compactSales && !workshop && <KqCommerceWorkshopScene quote={activeProduct} />}
          {!canPrepare && !overflowUnits ? <p role="status" className={styles.error}>{processingQuoteUnavailable ? workQuote?.blockedReason ?? "Devis de travail indisponible. Actualise ce lot avant de confirmer." : activeProduct.blockedReason ?? "Ce produit ne peut pas encore être préparé."}</p> : null}
          {processingQuoteUnavailable ? <button type="button" disabled={busy || refreshing} onClick={() => void load()}>Actualiser les heures</button> : null}
          {cost > data.cashCents ? <p role="status" className={styles.error}>Il manque {formatKqCash(cost - data.cashCents)}. Trésorerie disponible : {formatKqCash(data.cashCents)}.</p> : null}
          <button className={styles.primary} data-prepare-lot={raw.flowerId} disabled={busy || !!loadError || !canPrepare || cost > data.cashCents} onClick={askPreparation}>{cost > data.cashCents ? "Trésorerie insuffisante" : workshop ? "Vérifier et lancer" : activeProduct.route === "raw" ? "Préparer les fleurs et continuer" : activeProduct.route === "biomass" ? "Préparer la biomasse et continuer" : "Transformer et continuer"} <ArrowRight size={18} aria-hidden="true" /></button>
          {(compactSales || workshop) && <KqCommerceWorkshopScene quote={activeProduct} />}
          </> : null}
          <details className={styles.preparationDetails} data-preparation-details><summary data-sylvain-target={!workshop ? "commerce-details" : undefined}>Détails du produit</summary><KqHelpGrid items={[
  { art: "help-workshop" as const, label: "Produit", value: productName(activeProduct.route), detail: activeProduct.route === "raw" ? "Fleurs entières, sans transformation." : activeProduct.description },
  ...(!workshop ? [{ art: "commerce" as const, label: "Étape suivante", value: "Choisir le circuit", detail: "Transformation terminée avant la vente." }] : []),
]} /><Image src="/placard/market-workshop-sylvain-v2.webp" width={1536} height={1024} alt="Presse, tamis et laveuse de l’atelier de Kanab Quest" sizes="(max-width: 700px) 100vw, 480px" /></details>
        </div>
        <details className={styles.preparationDetails}><summary>Récolte, qualité et stockage</summary>
          {compactSales && <KqPostHarvestRibbon stage="commerce" label="Préparer ton lot" {...postHarvestPassport({kind:"raw",lot:raw})} />}
          <KqLotSummary source={{ kind: "raw", lot: raw }}><Link prefetch={false} data-commerce-open-lot-storage className={styles.back} href={storageHref} onClick={openStorage}>Stockage de cette récolte <ArrowRight size={16} aria-hidden="true" /></Link></KqLotSummary></details>
      </div> : workshop ? stock ? null : extractionLots : showOffers && stock ? <>
          <KqLotOffers key={stock.id} data={data} stock={stock} now={liveNow} selectedId={prospectedShopId}
            busy={busy || refreshing || !!loadError || !!pendingSale || !!pendingWork || !!unconfirmedOnline}
            price={shopPrice} quantity={quantity}
            onPrice={value => { setShopPrice(value); setError(""); }}
            onQuantity={value => { setQuantity(value); setError(""); }}
            onOnline={() => chooseChannel("online")}
            onReview={(circuit, units, buyerId, ask) => void examineSale(undefined, {
              stockId: stock.id, channel: circuit, units, policy: "advised",
              ...(buyerId ? { prospectedShopId: buyerId, ...(ask !== undefined ? { shopAskCentsPerGram: ask } : {}) } : {}),
            })} />
          {busy && <p role="status">Vérification de l’offre…</p>}
          <details className={offerStyles.conditions}><summary>Voir le détail du lot</summary>{commercialLotSheet}</details>
          {data.strength === "merchant" && <p>Commercial · capacité commune des boutiques +50 %. Chaque boutique garde sa propre limite.</p>}
          {data.campaign && data.campaign.event !== "normal" && <p>{KQ_COMMERCE_EVENTS[data.campaign.event]}</p>}
          <details className={offerStyles.conditions}><summary>Quotas et renouvellement</summary>
            {(["cbd-shop", "wholesale"] as const).map(code => <div key={code}><strong>{KQ_CHANNELS[code].name}</strong>
              <DemandStatus data={data} channel={code} offer={quoteKqCommerce(data, stock, code, "advised", undefined, liveNow)} now={liveNow} compact />
            </div>)}
          </details>
        </> : stock && !channel ? <>
        <KqPostHarvestRibbon stage="commerce" label="Choisir le circuit de vente" {...postHarvestPassport({kind:"product",stock})} />
        {starterPath ? <p><strong>{stock.name}</strong> · {qualityScore(getKqCommerceStockQuality(stock))}</p>
          : <p>Le devis confirme le montant net avant la vente.</p>}
        {stock.route === "raw" && <p data-commercial-threshold>
          Qualité commerciale <strong>{qualityScore(getKqCommerceStockQuality(stock))}</strong>.
          {" "}Sous 6,50/10, les CBD shops refusent la fleur entière{data.online?.version === 1 ? " et le tarif de base grossiste tombe à 0,30 €/g au maximum, hors prime" : ""}.
          {" "}À partir de 6,50, vérifie les quotas et le devis du circuit.
        </p>}
        {data.campaign && data.campaign.event !== "normal" ? <p className={styles.event}>{KQ_COMMERCE_EVENTS[data.campaign.event]}</p> : null}
        {api.isTutorial && <KqOfferComparison data={data} offers={([
          "cbd-shop", "wholesale",
        ] as const).map(code => ({ name: KQ_CHANNELS[code].name, offer: quoteKqCommerce(data, stock, code, "advised", undefined, liveNow) }))} />}
        <div className={channelStyles.choices} aria-label="Circuits de vente">{channelOrder.map(code => {
          if (code === "online" && data.online) {
            const setup = !data.computerOwned ? `Ordinateur requis · ${formatKqCash(KQ_COMPUTER_PRICE_CENTS)}`
              : !data.online.site.createdAt ? "Boutique à ouvrir gratuitement dans Développer."
                : !data.online.site.active ? "Boutique suspendue · à réactiver dans Développer." : null;
            const onlineBlocked = Boolean(setup || stock.route === "biomass" || stock.remainingUnits < 50
              || (stock.processingWork ? stock.processingWork.status !== "completed" : stock.processingReadyAt && (liveNow === undefined || Date.parse(stock.processingReadyAt) > liveNow))
              || !isKqCommerceStockMature(stock, liveNow) || (stock.storage?.capacity?.overflowUnits ?? 0) > 0
              || getKqCommerceStockQuality(stock) < getKqCommerceMinimumQuality(stock.route, "online")!);
            return <article key={code} className={channelStyles.choice} data-sales-channel={code} data-unavailable={onlineBlocked ? "true" : undefined}>
              <header className={channelStyles.heading}><h3>Ta boutique en ligne</h3><small>Ventes progressives, même hors connexion</small></header>
              <div className={channelStyles.amount}><strong>Prix libres</strong><small>Paquets de 5 ou 10 g · emballages en supplément</small></div>
              <div className={channelStyles.notes}>
                <p>{Number.isFinite(data.online.site.feePercent) ? `${data.online.site.feePercent.toLocaleString("fr-FR")} % de frais sur les ventes.` : "Frais de vente à confirmer."}</p>
                {setup ? <p className={channelStyles.warning}>{setup}</p> : null}
                {stock.remainingUnits < 50 ? <p className={channelStyles.warning}>5 g minimum pour préparer un paquet.</p> : null}
                {(stock.storage?.capacity?.overflowUnits ?? 0) > 0 ? <p className={channelStyles.warning}>Range le surplus sans contenant avant de préparer des paquets.</p> : null}
                <ChannelQuality stock={stock} channel="online" now={liveNow} />
              </div>
              <button className={channelStyles.action} onClick={() => chooseChannel(code)} aria-label="Préparer des paquets pour ma boutique en ligne">{onlineBlocked ? "Voir les conditions" : "Préparer mes paquets"}<ArrowRight size={16} aria-hidden="true" /></button>
            </article>;
          }
          const proposal = quoteKqCommerce(data, stock, code, "advised", undefined, liveNow);
          const payment = !proposal.reason && data.business && Number.isSafeInteger(data.electricityOutstandingCents)
            ? previewKqBusinessPayment(proposal.payoutCents, data.business, data.electricityOutstandingCents) : null;
          return <article key={code} className={channelStyles.choice} data-sales-channel={code} data-starter-path={starterPath === code || undefined} data-unavailable={proposal.reason ? "true" : undefined}>
            <header className={channelStyles.heading}><h3>{KQ_CHANNELS[code].name}</h3><small>{starterPath === code ? <><Check size={14} aria-hidden="true" /> Vente possible sans équipement</> : "Paiement immédiat à la vente"}</small></header>
            <div className={channelStyles.amount}><strong>{proposal.reason ? "Indisponible" : formatKqCash(payment?.netPayoutCents ?? proposal.payoutCents)}</strong>{!proposal.reason ? <><span>{payment ? "Net estimé en caisse" : "TTC estimés · net au devis"}</span><small>{payment ? `${formatKqCash(proposal.payoutCents)} TTC · ` : ""}Pour {grams(proposal.units)} sur {grams(stock.remainingUnits)}<br />{formatKqCash(Math.round(proposal.unitCents))}/g{proposal.customerDemand && proposal.customerDemand.units < proposal.units ? " en moyenne" : ""}</small></> : null}</div>
            <div className={channelStyles.notes}>
              {proposal.customerDemand ? <p>Goûts demandés : +{proposal.customerDemand.bonusPercent.toLocaleString("fr-FR")} % sur {grams(proposal.customerDemand.units)}, déjà inclus.</p> : null}
              {proposal.reason ? <p className={channelStyles.warning}>{proposal.reason}</p> : <ChannelQuality stock={stock} channel={code} now={liveNow} />}
              <p>{code === "wholesale" ? "Prix bas · aucun gain de réputation." : code === "cbd-shop" ? (data.shopPricingVersion === 1 && stock.route === "raw" && data.prospectedShops?.length ? "Prix ajustable auprès de tes contacts." : "Ton réseau dépend de la qualité livrée.") : "Prix et quantité ajustables à l’étape suivante."}</p>
            </div>
            <button className={channelStyles.action} onClick={() => chooseChannel(code)} aria-label={starterPath === code ? `Voir le montant · ${KQ_CHANNELS[code].name}` : `Voir l’offre ${KQ_CHANNELS[code].name}`}>{proposal.reason ? "Voir les conditions" : starterPath === code ? "Voir le montant" : "Voir l’offre"}<ArrowRight size={16} aria-hidden="true" /></button>
          </article>;
        })}</div>
        {starterPath ? commercialLotSheet : null}
        <details className={channelStyles.explanation}><summary>Comprendre les montants et les commandes</summary><KqHelpDashboard><KqHelpSteps steps={[
  { art: "commerce" as const, label: "Montant TTC proposé" },
  { art: "help-accounts" as const, label: "TVA et factures déduites", detail: "Analyses, électricité, soins et fournisseurs échus." },
  { art: "accounts" as const, label: "Versement net à confirmer", detail: "Détail visible avant validation." },
]} /><KqHelpGrid items={[
  { art: "help-plan" as const, label: "Commandes", value: "Partagées entre les lots", detail: "Quantités et renouvellement sur l’offre." },
  { art: "warehouse" as const, label: "Invendus", value: "Conservés en stock" },
]} /></KqHelpDashboard></details>
      </> : stock && offer && channel ? <div className={offerStyles.offer}>
        <div><ChannelQuality stock={stock} channel={channel} now={liveNow} />
          {negotiate ? <KqShopPrice value={shopPrice} cents={shopAsk} interested={shopNetwork?.interested.length}
            maxUnits={shopNetwork?.maxUnits} disabled={busy || !!pendingSale}
            onChange={value => { setShopPrice(value); setError(""); }} /> : null}
          {channel === "cbd-shop" && stock.route === "raw" && data.prospectedShops?.length ? <div className={offerStyles.quantity}>
            <label htmlFor="kq-prospected-shop">À quelle boutique vendre ?</label>
            <div className={offerStyles.inputRow}><select id="kq-prospected-shop" value={contact?.id ?? ""} disabled={busy}
              onChange={event => { setProspectedShopId(event.target.value); }}>
              <option value="">{negotiate ? "Réseau général · 3 € TTC/g" : "Réseau général"}</option>{data.prospectedShops.map(shop => <option key={shop.id} value={shop.id}>
                {shop.name} · {shop.city} · {shop.served ? contactUnavailable(shop) : shopNetwork ? willingShopIds?.has(shop.id) ? `jusqu’à ${grams(Math.min(remainingContactUnits(shop), shopNetwork.maxUnits))}` : "indisponible à ce prix ou pour ce lot" : grams(remainingContactUnits(shop))}
              </option>)}
            </select></div>
            {contact ? <p>{contact.profile} · {contact.city} · Qualité actuelle minimale · {qualityScore(contact.minimumQuality)}. Qualité commerciale requise · 6,50/10. Le contact applique aussi son plafond de prix. Jusqu’à {grams(contact.capacityUnits)} par cycle, selon les commandes disponibles. {"remainingUnits" in contact && typeof contact.remainingUnits === "number" ? `Restant chez ce contact : ${grams(remainingContactUnits(contact))}.` : ""}</p> : null}
          </div> : null}
          {priceInvalid ? null : needsNamedBuyer ? <p data-sale-blocked>
            {shopNetwork?.interested.length ? "Choisis une boutique intéressée pour lui proposer ce prix." : "Aucune boutique disponible pour ce lot à ce prix. Ajuste ton prix ou choisis un autre circuit."}
          </p> : offer.reason ? <><p data-sale-blocked className={styles.error}>{offer.reason}</p>
            {channel !== "wholesale" && quoteKqCommerce(data, stock, "wholesale", "advised", undefined, liveNow).units > 0 ?
              <button type="button" className={styles.primary} onClick={() => chooseChannel("wholesale")}>Voir la reprise disponible au grossiste</button> : null}
            {(channel === "wholesale" || isKqCommerceStockMature(stock, liveNow)) && (!negotiate || !shopNetwork?.maxUnits) ? <DemandStatus data={data} channel={channel} offer={offer} now={liveNow} /> : null}
            {channel === "online" && !data.computerOwned ? <button className={styles.primary} onClick={() => onOpenShop("COMPUTER", raw?.flowerId ?? stock?.flowerId, selectedId || undefined)}>Voir l’ordinateur · 450 €</button>
              : channel === "online" && data.business && !data.business.shop.active ? <Link prefetch={false} href="/arene/placard?view=market&section=management" className={styles.primary} onClick={openBusiness}>{data.business.shop.createdAt ? "Réactiver mon site" : "Créer mon site"}</Link> : null}
            {channel === "online" ? <p>{data.online?.version === 1 ? "Ordinateur : 450 €. Boutique de base gratuite, sans abonnement. Frais sur les ventes : 2,5 % en plus de la TVA de jeu." : "Ordinateur : 450 €. Création du site : 1 000 €, premier mois inclus. Puis 100 € tous les 30 jours de jeu."}</p> : null}
          </> : <>
            <div className={offerStyles.quantity}>
              <label htmlFor="kq-sale-quantity">Quantité à vendre (g)</label>
              <div className={offerStyles.inputRow}>
                <input id="kq-sale-quantity" type="number" inputMode="decimal" min="0.1" step="0.1" max={offer.maxUnits / 10} value={quantity ?? String(offer.maxUnits / 10)} onChange={e => setQuantity(e.target.value)} aria-invalid={inputInvalid} aria-describedby="kq-sale-quantity-help" disabled={busy} />
                <button type="button" disabled={busy} onClick={() => setQuantity(null)}>Maximum</button>
              </div>
              <p id="kq-sale-quantity-help" className={inputInvalid ? styles.error : undefined}>{inputInvalid ? `Choisis une quantité entre 0,1 et ${grams(offer.maxUnits)}, par pas de 0,1 g.` : `${grams(offer.maxUnits)} maximum pour ce lot et les commandes disponibles.`}</p>
            </div>
            {channel === "online" ? <details className={styles.adjustments}><summary>Ajuster mon prix</summary><fieldset className={styles.prices}><legend>Ton prix</legend>{(["discovery", "advised", "premium"] as const).map(value => <button key={value} aria-pressed={policy === value} onClick={() => { setPolicy(value); setQuantity(null); }}>{value === "discovery" ? "Découverte · −10 %" : value === "premium" ? "Ambitieux · +22 %" : "Prix conseillé"}</button>)}</fieldset></details> : null}
            {!inputInvalid ? <>
              <div data-sale-estimate className={offerStyles.estimate}>
                <div className={offerStyles.amount}><span>Estimation TTC</span><strong>{formatKqCash(offer.payoutCents)}</strong><small>{formatKqCash(Math.round(offer.unitCents))}/g{offer.customerDemand && offer.customerDemand.units < offer.units ? " en moyenne" : ""}</small></div>
                <KqAllocationBar label="Répartition prévue" items={[
                  { label: "À vendre", value: offer.units / 10, displayValue: grams(offer.units), tone: "teal" },
                  { label: "Restera en stock", value: (stock.remainingUnits - offer.units) / 10, displayValue: grams(stock.remainingUnits - offer.units), tone: "gold" },
                ]} />
              </div>
              <p>{channel === "wholesale" ? "Cette vente ne rapporte pas de réputation." : channel === "cbd-shop" && data.online && stock.route === "raw" ? "La qualité des livraisons fait évoluer ton réseau de boutiques." : offer.message}</p>
              {offer.customerDemand ? <p className={offerStyles.bonus}><Sparkles size={16} aria-hidden="true" /><span>Demande du moment : +{offer.customerDemand.bonusPercent.toLocaleString("fr-FR")} % sur {grams(offer.customerDemand.units)}. {offer.customerDemand.units < offer.units ? "Le prix TTC au gramme est la moyenne des volumes avec et sans prime." : "La prime est déjà comprise dans cette estimation."}</span></p> : null}
              {unappliedFlavorReason ? <p>Les goûts correspondent, mais le prix reste au tarif habituel. {unappliedFlavorReason}</p> : null}
            </> : null}
            <small className={offerStyles.netNote}>La réserve de TVA et les factures échues sont déduites avant le versement. Tu verras le montant net avant de confirmer.</small>
            <button data-sale-review data-sylvain-target="sale-offer" disabled={busy || cannotQuoteContact || inputInvalid || offer.units <= 0 || Boolean(loadError && !pendingSale)} className={styles.primary} onClick={() => void examineSale()}>{busy ? "Calcul…" : "Voir le montant net"} <ArrowRight size={18} aria-hidden="true" /></button>
          </>}
        </div>
        <details data-sale-conditions className={offerStyles.conditions}><summary>Commandes et fonctionnement</summary>
          <KqHelpGrid items={[
  { art: "commerce" as const, label: "Atout du circuit", value: channelTradeoffs[channel].advantage },
  { art: "help-plan" as const, label: "À prévoir", value: channelTradeoffs[channel].drawback },
]} />
          {!offer.reason && (channel === "wholesale" || isKqCommerceStockMature(stock, liveNow)) ? <DemandStatus data={data} channel={channel} offer={offer} now={liveNow} /> : null}
          {channel === "online" ? <KqHelpGrid items={[{ art: "help-social" as const, label: "Nouveaux clients par bilan", value: `${data.strength === "merchant" ? 7 : 5} maximum`, detail: `Selon le volume et la qualité. Prochain bilan · ${kqDeadlineLabel(data.demand?.growthResetsAt ?? null, liveNow)}.` }]} /> : null}
          <Image src={KQ_CHANNELS[channel].image} alt="" width={1200} height={800} sizes="(max-width: 700px) 100vw, 620px" />
        </details>
          {channel === "cbd-shop" && data.online && stock.route === "raw" ? <details className={offerStyles.conditions}><summary>Prix de référence indoor · 3 €/g TTC</summary><KqHelpDashboard><KqBarChart title="Fleurs indoor · base TTC hors prime temporaire" items={[
  { label: "Boutiques", value: 300, displayValue: "3 €/g · 3 000 €/kg", tone: "teal" },
  { label: "Grossistes", value: 210, displayValue: "2,10 €/g · −30 %", tone: "gold" },
]} /><KqHelpGrid items={[
  { art: "help-quality" as const, label: "Qualité minimale en boutique", value: "6,5/10", detail: "Fleurs entières mûres ; paiement immédiat si commandes disponibles." },
  { art: "harvest" as const, label: "Arômes recherchés", value: "Jusqu’à +25 %", detail: "1 commun = demi-prime ; 2 = prime complète. Volume et qualité requis." },
  { art: "help-social" as const, label: "Réseau", value: data.shopPartners === undefined ? "Indisponible" : `${data.shopPartners} boutiques`, detail: "Plus de volumes ; livraisons de qualité pour fidéliser." },
]} /><KqHelpNote>Hash et rosin : barèmes propres.</KqHelpNote></KqHelpDashboard></details> : channel === "cbd-shop" ? <details className={offerStyles.conditions}><summary>Barème des boutiques · {offer.shopPricePercent} % de reprise</summary>
            <KqHelpGrid items={[
  { art: "help-social" as const, label: "Boutiques partenaires", value: data.shopPartners === undefined ? "Indisponible" : data.shopPartners },
  { art: "help-accounts" as const, label: "Bonus sur la période", value: data.campaign?.shopPartnersStart === undefined && data.shopPartners === undefined ? "Indisponible" : `+${getKqShopNetworkBonus(data.campaign?.shopPartnersStart ?? data.shopPartners ?? 0)} points`, detail: "Sur la reprise." },
]} />
            <ul className={styles.shopScale}>{KQ_SHOP_QUALITY_BANDS.map((band, index) => <li key={band.label}><strong>{qualityScore(stock.route === "raw" ? band.flowerMinimum : band.extractMinimum)}{index === KQ_SHOP_QUALITY_BANDS.length - 1 ? " et plus" : ` à moins de ${qualityScore(stock.route === "raw" ? KQ_SHOP_QUALITY_BANDS[index + 1].flowerMinimum : KQ_SHOP_QUALITY_BANDS[index + 1].extractMinimum)}`} · {band.pricePercent} %</strong><span>{band.recruitmentWeight ? `1 partenaire par ${band.recruitmentWeight === 4 ? "150" : "200"} g équivalents livrés` : band.churnWeight ? "1 partenaire perdu par 100 g équivalents livrés" : "Réseau stable"}</span></li>)}</ul>
            {data.strength === "merchant" ? <KqHelpNote>Seuils affichés hors bonus Commercial : ton recrutement progresse 50 % plus vite.</KqHelpNote> : null}
            <KqHelpGrid items={[
              { art: "help-social" as const, label: "Réseau de boutiques", value: "Prospection ouverte", detail: "Tu peux prospecter même sans partenaire." },
              { art: "help-time" as const, label: "Recrutement par bilan", value: `${data.strength === "merchant" ? 2 : 1} maximum`, detail: data.strength === "merchant" ? "Selon la progression reportée." : undefined },
              { art: "help-social" as const, label: "Départs maximum", value: "25 % du réseau", detail: "Réseau de début de période, arrondi au supérieur." },
              { art: "help-accounts" as const, label: "Bonus réseau", value: "+1 / +2 / +3 / +4 points", detail: "Dès 1 / 4 / 8 / 12 boutiques, respectivement." },
            ]} /><KqHelpNote>Les petites livraisons se cumulent. Hash et rosin comptent en fleurs utilisées. Prochain bilan du réseau · {kqDeadlineLabel(data.demand?.growthResetsAt ?? null, liveNow)}. Finir une culture ne renouvelle pas les commandes.</KqHelpNote>
          </details> : null}
      </div> : data.rawLots.length || data.stocks.length ? <>
        {!compactSales && <p>Le verdict du jury ouvre la vente. Si un lot autorisé à la vente est encore en affinage, seul le grossiste peut le reprendre.</p>}
        <div className={styles.inventory}>
        <div className={styles.inventoryArt} aria-hidden="true"><KqCounterArt computer={false}/></div>
        <div className={styles.lotList} aria-label="Tes lots">
          {data.stocks.map(item => {
            const waiting = hasWorkPending(item, liveNow);
            const curing = !isKqCommerceStockMature(item, liveNow);
            const status = waiting ? item.processingWork?.status === "blocked" ? "Transformation en attente" : "Transformation en cours" : curing ? "En affinage" : "Déjà préparé";
            return <button type="button" key={item.id} onClick={() => choose(item.id)}>
              <span className={styles.lotIcon}><KqLotSeal raw={item.route === "raw"}/></span>
              <span className={styles.lotText}><strong>{item.name}</strong>
                <small>{productName(item.route)} · {grams(item.remainingUnits)} · Qualité commerciale {qualityScore(getKqCommerceStockQuality(item))} · {compactSales ? status : "Déjà préparé"}</small>
                <KqStorageStatus flowerStatus="burned" storage={item.storage} nowMs={liveNow} compact />
              </span><span>{compactSales && (waiting || curing) ? "Voir" : "Vendre"} <ArrowRight size={18}/></span>
            </button>;
          })}
          {data.rawLots.map(item => <button type="button" data-raw-lot key={item.flowerId} onClick={() => choose(`raw:${item.flowerId}`)}>
            <span className={styles.lotIcon}><KqLotSeal raw/></span>
            <span className={styles.lotText}><strong>{item.varietyName}</strong>
              <small>{item.harvestGrams.toLocaleString("fr-FR")} g · Jury {qualityScore(item.juryScore)}</small>
              <KqStorageStatus flowerStatus="burned" storage={item.storage} nowMs={liveNow} compact />
            </span><span>{compactSales ? "Préparer" : "Préparer ou vendre"} <ArrowRight size={18} /></span>
          </button>)}
        </div></div>
      </> : <KqCommerceEmptyState data={data} onOpenStorage={onOpenStorage} onOpenCulture={onOpenCulture} onViewSales={() => changeMode("dashboard")} />}
    </section> : null}
    {!workshop && data && !dashboard && screen === "lots" && !compactSales ? <KqCommerceOverview data={data} onOpenShop={() => onOpenShop()} /> : null}
    {pendingWork && !confirmation ? <p role="status">Une demande de transformation attend son reçu. <button type="button" onClick={() => setConfirmation(pendingWork)}>Vérifier la même demande</button></p> : null}
    {confirmation ? <Confirm confirmation={confirmation} busy={busy} error={error} now={liveNow} onRequote={() => void (confirmation.processingWork || confirmation.preparation?.quote.processingWork ? askProcessingWork(confirmation) : examineSale(confirmation))} onActorChange={actorId => void askProcessingWork(confirmation, actorId)} onClose={() => { if (!busy) { setConfirmation(null); setError(""); } }} onConfirm={() => void commit()} /> : null}
  </section>;
}
