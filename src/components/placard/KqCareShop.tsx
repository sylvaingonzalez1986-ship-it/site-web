"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import Image from "next/image";
import { Bug, ChevronDown, Leaf, RefreshCw, Wallet } from "lucide-react";
import { KQ_CARE_PRODUCTS, canApplyKqCareProduct } from "@/lib/kanab-quest-care";
import { formatKqCareDelivery, hasKqCareDelivery, isKqSoilPreparationProduct, isKqInputDelivery, KQ_CARE_DELIVERY_HOURS } from "@/lib/kq-care-delivery";
import { getKqCareProductArtwork } from "@/lib/kanab-quest-care-artwork";
import { getKqWarehouseInputPack } from "@/lib/kanab-quest-warehouse-preparations";
import { getKqCareSectors, sectorKey, type KqCareSector } from "@/lib/kanab-quest-care-spatial";
import { getKqRemoteCareShop, purchaseKqRemoteCareProduct } from "@/lib/kanab-quest-api";
import { buyKqLocalCare, getKqLocalCareSnapshot, type KqCareStorage } from "@/lib/kanab-quest-care-local";
import { createClientRequestKey } from "@/lib/client-request-key";
import type { KqGameState } from "@/lib/kanab-quest-game";
import { getKqCareActionAvailability, getKqCareAvailabilityScope, getKqCareFocusSectors, getKqCareReserveProducts, getKqCareSectorLabel, getKqCareZoneStock, parseKqCareReserveSnapshot, type KqCareReserveSnapshot } from "@/lib/kanab-quest-care-reserve";
import styles from "./KqCareShop.module.css";
import { KqHelpDashboard, KqHelpGrid, KqHelpNote, KqHelpSteps } from "./KqHelpDashboard";
import { KqCareConfirmation, describeKqLivingCare } from "./KqCareConfirmation";
import { KqActionBadge } from "./KqActionBadge";
import { KqWarehouseInputPurchase } from "./KqWarehouseInputCatalog";
import { useWarehousePreparations } from "./useWarehousePreparations";

const TARGET_LABELS: Record<string, string> = {
  roots: "Racines", nutrition: "Nutrition", stress: "Stress",
  aphids: "Pucerons", mites: "Tétranyques", thrips: "Thrips",
  MAGNESIUM: "Magnésium", NITROGEN: "Azote", PHOSPHORUS: "Phosphore", POTASSIUM: "Potassium",
  IRON: "Carence en fer", ROOTS: "Stress racinaire", HEAT: "Stress thermique", THRIPS: "Thrips",
};
const INPUT_EFFECTS: Record<string, string> = {
  "CARE-COMPOST-TEA": "Soutien au prochain bilan si la situation ou le problème concerne les racines.",
  "CARE-VERMICOMPOST": "Soutien nutritif pendant deux bilans. Son effet dépend du résultat de chaque opération.",
  "CARE-ORGANIC-FEED": "Un trouble nutritif et une opération réussie peuvent améliorer la production au prochain bilan.",
  "CARE-SEAWEED": "Soutien au prochain bilan si les plantes traitées subissent un stress compatible.",
};
const formatPrice = (cents: number) => (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

export function KqCareShop({ request, storage, state, runId, disabled, embedded, refreshKey, reserveState, applicationNotice, onApply, onChooseSector, blindDiagnosis = false, onBusyChange, onPurchased, onClose, onRecoveryChange }: {
  request: typeof fetch; storage?: KqCareStorage; state?: KqGameState; runId?: string | null; disabled?: boolean;
  embedded?: boolean; refreshKey?: number; onPurchased?: (cashCents: number) => void;
  onApply?: (productCode: string, target?: KqCareSector) => Promise<void>; onBusyChange?: (busy: boolean) => void; onClose?: () => void;
  blindDiagnosis?: boolean;
  onChooseSector?: (code: string, eligible: KqCareSector[]) => void;
  onRecoveryChange?: (recovering: boolean) => void;
  applicationNotice?: { code: string; text: string };
  reserveState?: { snapshot: KqCareReserveSnapshot | null; loading: boolean; error: string; recovering?: boolean; refresh: () => Promise<void> };
}) {
  const reserveView = Boolean(state && onApply);
  const cycleStock = !!runId && !storage && reserveView;
  const warehouseShop = !state && !storage;
  const cropSectors = state ? getKqCareSectors(state) : [];
  const spatial = cropSectors.length > 0;
  const living = state?.incidentVersion === 1;
  const [view, setView] = useState<"context" | "input" | "pbi">(reserveView && !blindDiagnosis ? "context" : "input");
  const [localWallet, setWallet] = useState<KqCareReserveSnapshot | null>(null);
  const [localLoading, setLoading] = useState(true);
  const [localError, setLoadError] = useState("");
  const [walletScope, setWalletScope] = useState<string | null>(null);
  const snapshotScope = state ? getKqCareAvailabilityScope(state, runId) : runId ?? "shop";
  const wallet = reserveState ? reserveState.snapshot : walletScope === snapshotScope ? localWallet : null;
  const loading = reserveState ? reserveState.loading : localLoading;
  const loadError = reserveState ? reserveState.error : localError;
  const sharedRefresh = reserveState?.refresh;
  const [pending, setPending] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ scope: string; code: string; text: string } | null>(null);
  const lock = useRef(false);
  const refreshGeneration = useRef(0);
  const receipts = useRef(new Map<string, { requestKey: string; runId?: string; expectedPriceCents: number }>());
  const [applyReceipt, setApplyReceipt] = useState<{ code: string; scope: string; target?: KqCareSector } | null>(null);
  const [orderQuote, setOrderQuote] = useState<{ code: string; scope: string; price: number } | null>(null);
  const [restockChoice, setRestockChoice] = useState<{ code: string; scope: string } | null>(null);
  const restockTrigger = useRef<HTMLButtonElement | null>(null);
  const [chosenSectors, setChosenSectors] = useState<Record<string, string>>({});
  const [confirmation, setConfirmation] = useState<{ code: string; scope: string; target?: KqCareSector } | null>(null);
  const applyScope = JSON.stringify([state?.campaign?.leaderRunId ?? runId, state?.startedAt, state?.seed, state?.stageIndex, state?.phase]);
  const restockCode = restockChoice?.scope === applyScope && cycleStock ? restockChoice.code : null;
  const quote = confirmation?.scope === applyScope ? confirmation : null;
  const notice = (feedback?.scope === applyScope ? feedback : null) ?? applicationNotice;
  const retryApply = applyReceipt?.scope === applyScope ? applyReceipt.code : null;
  const recovering = !!retryApply || receipts.current.size > 0;
  useEffect(() => { onRecoveryChange?.(recovering); }, [onRecoveryChange, recovering]);
  const refresh = useCallback(async () => {
    if (sharedRefresh) return sharedRefresh();
    const generation = ++refreshGeneration.current;
    setLoading(true); setLoadError(""); setWallet(null);
    try {
      const result = storage ? getKqLocalCareSnapshot(storage, state) : await getKqRemoteCareShop(request, state?.campaign?.leaderRunId ?? runId ?? undefined);
      const next = parseKqCareReserveSnapshot(result);
      if (!next) throw new Error("Réserve incomplète. Actualise pour vérifier les stocks et la trésorerie.");
      if (generation === refreshGeneration.current) { setWallet(next); setWalletScope(snapshotScope); }
    } catch (error) {
      if (generation === refreshGeneration.current) setLoadError(error instanceof Error ? error.message : "Réserve indisponible. Actualise pour réessayer.");
    } finally {
      if (generation === refreshGeneration.current) setLoading(false);
    }
  }, [request, storage, state, runId, sharedRefresh, snapshotScope]);
  useEffect(() => {
    if (!sharedRefresh) void refresh();
    return () => { refreshGeneration.current += 1; };
  }, [refresh, sharedRefresh, refreshKey, state?.care?.applications.length]);
  const onRestockPaid = useCallback((cashCents: number) => {
    onPurchased?.(cashCents);
    void refresh();
  }, [onPurchased, refresh]);
  const restock = useWarehousePreparations(onRestockPaid, !!restockCode);
  const busyNow = !!pending || !!restockCode && restock.busy;
  const reportBusy = useEffectEvent((value: boolean) => onBusyChange?.(value));
  useEffect(() => { reportBusy(busyNow); }, [busyNow]);
  const closeRestock = () => {
    setRestockChoice(null);
    requestAnimationFrame(() => restockTrigger.current?.focus());
  };
  const act = async (code: string, apply: boolean, target?: KqCareSector, quotedPrice?: number) => {
    if (lock.current || disabled || (restockCode && (restock.busy || restock.uncertain))) return;
    const retry = apply ? retryApply === code : receipts.current.has(code);
    if (!retry) {
      if (!wallet || loading || loadError) return;
      if (apply) {
        if (!onApply || !state || retryApply || !(wallet.inventory[code] > 0) || !canApplyKqCareProduct(state, code, target).allowed
          || (target && getKqCareZoneStock(wallet, code, target.zoneId) < 1)) return;
      } else if (wallet.prices[code] === undefined || wallet.cashCents < wallet.prices[code] || (quotedPrice !== undefined && quotedPrice !== wallet.prices[code])) return;
    }
    refreshGeneration.current += 1;
    lock.current = true; setPending(code); setFeedback(null);
    try {
      let replayedPurchase = false;
      if (apply) {
        try { await onApply?.(code, target); setApplyReceipt(null); }
        catch (error) { setApplyReceipt({ code, scope: applyScope, target }); throw error; }
        if (!sharedRefresh) await refresh();
      }
      else if (storage) {
        const result = buyKqLocalCare(storage, code, state);
        await refresh();
        onPurchased?.(result.cashCents);
      }
      else {
        const receipt = receipts.current.get(code) ?? { requestKey: createClientRequestKey(), runId: hasKqCareDelivery(code) ? undefined : state?.campaign?.leaderRunId ?? runId ?? undefined, expectedPriceCents: quotedPrice ?? wallet!.prices[code] };
        receipts.current.set(code, receipt);
        const result = await purchaseKqRemoteCareProduct({ productCode: code, quantity: 1, ...receipt }, request);
        if (hasKqCareDelivery(code) && (!Number.isSafeInteger(result.cashCents) || result.cashCents < 0
          || result.totalPriceCents !== receipt.expectedPriceCents || typeof result.replayed !== "boolean"
          || (!result.replayed && !result.inventory?.some(item => item.productCode === code && item.deliveryAt && Number.isFinite(Date.parse(item.deliveryAt)))))) {
          throw new Error("Commande à vérifier. Aucun délai n’est confirmé.");
        }
        replayedPurchase = result.replayed;
        receipts.current.delete(code);
        setOrderQuote(null);
        await refresh();
        if (Number.isSafeInteger(result.cashCents) && result.cashCents >= 0) onPurchased?.(result.cashCents);
      }
      if (!apply) setFeedback({ scope: applyScope, code, text: replayedPurchase ? "Achat déjà enregistré. Aucun nouveau débit." : hasKqCareDelivery(code) && !storage ? `Commande enregistrée · livraison dans ${KQ_CARE_DELIVERY_HOURS} h de jeu. Aucun soin lancé.` : "Produit ajouté à la réserve. Achat réglé." });
    } catch (error) {
      // This explicit server rejection is raised before any purchase is recorded.
      if (!apply && error instanceof Error && error.message === "Le prix ou la surface a changé. Actualise le suivi avant de confirmer.") receipts.current.delete(code);
      setFeedback({ scope: applyScope, code, text: error instanceof Error ? error.message : "Opération impossible. Réessaie." }); await refresh();
    }
    finally { lock.current = false; setPending(null); }
  };
  const matches = blindDiagnosis ? [] : getKqCareReserveProducts(state);
  const known = !!wallet && !loading && !loadError;
  const products = (view === "context" ? matches.filter(({ product }) => !cycleStock || !known
    || (wallet.inventory[product.code] ?? 0) > 0 || !!getKqWarehouseInputPack(product.code) || retryApply === product.code).map(match => match.product) : KQ_CARE_PRODUCTS.filter(product => product.kind === view))
    .filter(product => !isKqSoilPreparationProduct(product.code))
    .sort((a, b) => reserveView && wallet ? Number((wallet.inventory[b.code] ?? 0) > 0) - Number((wallet.inventory[a.code] ?? 0) > 0) : 0);
  const actions = getKqCareActionAvailability(known && !disabled && !pending && !recovering && !reserveState?.recovering ? wallet : null, state);
  const rayonCounts = reserveView ? actions?.usable : actions?.affordable;
  const badgeLabel = (count?: number) => reserveView ? count === 1 ? "produit utilisable" : "produits utilisables" : count === 1 ? "achat possible" : "achats possibles";
  return <section className={styles.shop} data-embedded={embedded || undefined} data-reserve={reserveView || undefined} data-care-view={view} data-care-reserve-status={loading ? "loading" : loadError ? "error" : "ready"} aria-label="Intrants et protection biologique" aria-busy={busyNow || loading}>
    <header className={styles.heading}>
      <div className={styles.title}>
        <h2>{reserveView ? "Mes produits de soin" : "Intrants & PBI"}</h2>
      </div>
      <p className={styles.balance}><Wallet size={17} aria-hidden="true" /><span><small>{storage ? "Budget de simulation" : "Trésorerie"}</small><strong>{known ? formatPrice(wallet.cashCents) : "À vérifier"}</strong></span></p>
      <button type="button" data-care-shop-refresh onClick={() => void refresh()} disabled={busyNow} aria-label="Actualiser la réserve"><RefreshCw size={16} aria-hidden="true" /></button>
      {onClose ? <button type="button" className={styles.close} onClick={onClose} disabled={busyNow}>Fermer</button> : null}
    </header>
    <p className={styles.intro}>{cycleStock && state?.warehousePreparations ? "Tu peux utiliser le stock présent à l’entrepôt au semis et encore disponible. Tu peux réapprovisionner la réserve ici. Certains produits ne seront utilisables qu’au prochain semis." : spatial ? "Choisis un produit en réserve et la case à traiter." : reserveView ? "Un passage couvre cette culture." : warehouseShop ? "Achète tes produits avant le semis et retrouve les charges dans le suivi de santé de tes cultures." : "Achète de la couverture en m², puis utilise tes produits depuis le suivi de la culture."}</p>
    {loading ? <p role="status">Vérification des stocks et de la trésorerie…</p> : loadError ? <p role="alert" className={styles.error}>{loadError}</p> : null}
    {notice && !products.some(product => product.code === notice.code) ? <p role="status" className={styles.notice} data-care-feedback>{notice.text}</p> : null}
    <div className={styles.tabs} role="group" aria-label="Rayon">
      {reserveView && !blindDiagnosis ? <button type="button" data-care-rayon="context" disabled={busyNow} aria-pressed={view === "context"} onClick={() => { setRestockChoice(null); setView("context"); }}><span>Pour cette culture</span><KqActionBadge count={actions?.usable.context} label={badgeLabel(actions?.usable.context)} /></button> : null}
      <button type="button" data-care-rayon="input" disabled={busyNow} aria-pressed={view === "input"} onClick={() => { setRestockChoice(null); setView("input"); }}><Leaf size={17} aria-hidden="true" /><span>Intrants</span><KqActionBadge count={rayonCounts?.input} label={badgeLabel(rayonCounts?.input)} /></button>
      <button type="button" data-care-rayon="pbi" disabled={busyNow} aria-pressed={view === "pbi"} onClick={() => { setRestockChoice(null); setView("pbi"); }}><Bug size={17} aria-hidden="true" /><span>Auxiliaires</span><KqActionBadge count={rayonCounts?.pbi} label={badgeLabel(rayonCounts?.pbi)} /></button>
    </div>
    <p className={styles.rayonHint}>{view === "context" ? "Produits compatibles avec les problèmes observés" : view === "pbi" ? "Protection biologique" : reserveView ? "Tu peux combiner plusieurs intrants différents au même tour." : "Nutrition, sol et protection"}<span>{cycleStock ? spatial ? "1 charge par case de 1 m² traitée" : "1 passage pour la culture" : warehouseShop ? "Prix par conditionnement" : !known ? "Surface et tarifs à vérifier" : wallet.areaM2 != null ? `Prix pour ${wallet.areaM2.toLocaleString("fr-FR")} m²${state?.campaign ? " de cultures réunies" : ""} · un passage` : state ? "Prix pour cette culture · surface non enregistrée" : "Achat de réserve · couverture de 1 m²"}</span></p>
    {view === "context" && !products.length && known ? <p className={styles.empty}>{!state?.care?.problems.length ? "Aucun problème observé. Tu peux continuer ta culture." : matches.length && cycleStock ? "Aucun produit compatible en stock pour cette culture. Les achats à l’entrepôt seront disponibles aux prochains semis." : "Aucun produit ne cible les problèmes observés."}</p> : null}
    <div className={styles.products}>{products.map(product => {
      const permission = state ? canApplyKqCareProduct(state, product.code) : null;
      const stock = known ? wallet.inventory[product.code] ?? 0 : null;
      const price = known ? wallet.prices[product.code] : undefined;
      const artwork = getKqCareProductArtwork(product.code);
      const observedTargets = matches.find(match => match.product.code === product.code)?.problemLabels;
      const insufficientCash = known && price !== undefined && wallet.cashCents < price;
      const retryBuy = receipts.current.has(product.code);
      const verifyUse = retryApply === product.code;
      const canUse = Boolean(onApply && permission);
      const pack = cycleStock || warehouseShop ? getKqWarehouseInputPack(product.code) : null;
      const delayed = !storage && hasKqCareDelivery(product.code);
      const delivery = wallet?.deliveries?.[product.code];
      const orderHere = cycleStock && isKqInputDelivery(product.code) && (stock !== null || retryBuy);
      const canRestock = cycleStock && !!pack && !isKqInputDelivery(product.code);
      const restocking = canRestock && restockCode === product.code;
      const order = orderQuote?.scope === applyScope && orderQuote.code === product.code ? orderQuote : null;
      const focus = spatial && state && observedTargets ? getKqCareFocusSectors(state, product) : [];
      const sectors = view === "context" ? focus : !onChooseSector ? cropSectors : [];
      const sectorAvailable = (cell: KqCareSector) => !!wallet && !!state && getKqCareZoneStock(wallet, product.code, cell.zoneId) > 0
        && canApplyKqCareProduct(state, product.code, cell).allowed;
      const selected = sectors.find(cell => sectorKey(cell) === chosenSectors[product.code] && sectorAvailable(cell))
        ?? (living && sectors.length > 1 ? undefined : sectors.find(sectorAvailable) ?? sectors[0]);
      const target = verifyUse ? applyReceipt?.target : selected;
      const directlyTargeted = !!target && spatial;
      const planAvailable = !!onChooseSector && !!stock && !!permission?.allowed && cropSectors.some(sectorAvailable);
      const openPlan = () => onChooseSector?.(product.code, cropSectors.filter(sectorAvailable));
      const useUnavailable = !known || !stock || !permission?.allowed || !!retryApply || (spatial &&
        (target ? !sectorAvailable(target) : !planAvailable));
      return <article className={styles.product} key={product.code} data-care-product={product.code} data-stocked={stock !== null && stock > 0 || undefined}>
        <div className={styles.productMain}>
          <div className={styles.illustration}>{artwork ? <Image src={artwork.src} alt={artwork.alt} width={72} height={72} sizes="72px" className={styles.productImage} /> : <Leaf aria-hidden="true" />}</div>
          <div className={styles.productIdentity}>
            <small className={styles.stock} data-care-stock={stock ?? undefined} data-stocked={stock !== null && stock > 0 || undefined}>{stock === null ? "Stock à vérifier" : stock === 0 ? "Hors stock" : spatial || warehouseShop ? `${stock} charge${stock > 1 ? "s" : ""} en stock` : `${stock} passage${stock > 1 ? "s" : ""} disponible${stock > 1 ? "s" : ""}`}</small>
            <h3>{product.name}</h3>
            {known && wallet.deliveries?.[product.code] && <small>En livraison · arrivée le {formatKqCareDelivery(wallet.deliveries[product.code])}</small>}
            {pack && <small>{pack.name} · {pack.format}</small>}
            <span className={styles.target}><span>Cible</span>{product.targets.map(target => TARGET_LABELS[target] ?? target).join(" · ")}</span>
            {product.pbi ? <small className={styles.role}>{product.pbi.role}</small> : null}
          </div>
        </div>
        {reserveView ? <p className={styles.productEffect} data-care-product-effect>
          {observedTargets?.length ? <strong>{observedTargets.join(" · ")}. </strong> : null}
          {state?.incidentVersion === 1 ? "Effet différé dans le jeu. Le délai et l’état du foyer comptent." : product.pbi ? `1er bilan · ${product.pbi.reductions[0] ? `gravité −${product.pbi.reductions[0]}` : "foyer contenu"}. 2e bilan · gravité −${product.pbi.reductions[1]} si le foyer persiste.` : INPUT_EFFECTS[product.code] ?? product.description}
        </p> : null}
        <footer className={styles.productActions}>
          {state && (directlyTargeted || sectors.length > 1) ? <div className={styles.focusTarget}>
            {sectors.length > 1 ? <>Case à traiter<select aria-label={`Case à traiter avec ${product.name}`} value={target ? sectorKey(target) : ""} disabled={disabled || busyNow || verifyUse} onChange={event => setChosenSectors(current => ({ ...current, [product.code]: event.target.value }))}>
              {living ? <option value="">Choisir une case</option> : null}
              {sectors.map(cell => <option key={sectorKey(cell)} value={sectorKey(cell)} disabled={!sectorAvailable(cell)}>{getKqCareSectorLabel(state, cell)}{known && getKqCareZoneStock(wallet, product.code, cell.zoneId) < 1 ? " · stock épuisé" : ""}</option>)}
            </select></> : target ? <strong data-care-focus>{getKqCareSectorLabel(state, target)}</strong> : null}
            {known && target && wallet.zoneQuantities?.[product.code] && <small>Charges utilisables dans cette zone · {getKqCareZoneStock(wallet, product.code, target.zoneId)}</small>}
          </div> : null}
          {canUse && !((orderHere || canRestock) && stock === 0 && !verifyUse) ? <button type="button" data-care-product-use data-care-target={target && sectorKey(target)} className={styles.use} disabled={disabled || busyNow || (!verifyUse && useUnavailable)} onClick={() => {
            if (!verifyUse && spatial && !target) openPlan();
            else if (!verifyUse && living) setConfirmation({ code: product.code, scope: applyScope, target });
            else void act(product.code, true, target);
          }}>{verifyUse ? "Vérifier l’intervention" : directlyTargeted ? living ? "Vérifier le soin · 1 charge" : "Traiter la case · 1 charge" : spatial ? "Choisir 1 m² sur le plan" : living ? "Vérifier le soin · 1 passage" : "Utiliser · 1 passage"}</button> : null}
          {directlyTargeted && onChooseSector && <button type="button" data-care-open-plan disabled={disabled || busyNow || !known || !planAvailable || !!retryApply} onClick={openPlan}>Choisir sur le plan</button>}
          {orderHere && (!delivery || retryBuy) && <>
            {!order && <button type="button" className={styles.buy} data-care-order={product.code}
              disabled={disabled || busyNow || (!retryBuy && (!known || price === undefined || insufficientCash))}
              onClick={() => retryBuy ? void act(product.code, false) : price !== undefined && setOrderQuote({code:product.code, scope:applyScope, price})}>
              {retryBuy ? "Vérifier la commande" : `${stock && stock > 0 ? "Réapprovisionner" : "Acheter"} · ${price === undefined ? "prix à vérifier" : formatPrice(price)} · ${KQ_CARE_DELIVERY_HOURS} h de jeu`}
            </button>}
            {order && <div role="group" aria-label="Confirmer la commande" data-care-order-quote={product.code}>
              <p>1 conditionnement{pack ? ` · ${pack.chargesPerPack} charges` : ""} · {formatPrice(order.price)} · {KQ_CARE_DELIVERY_HOURS} h de jeu. Aucun soin lancé.</p>
              {!retryBuy && <button type="button" className={styles.buy} disabled={busyNow} onClick={() => setOrderQuote(null)}>Annuler</button>}
              <button type="button" className={styles.buy} data-care-order-confirm={product.code}
                disabled={disabled || busyNow || (!retryBuy && (!known || price !== order.price || insufficientCash))}
                onClick={() => void act(product.code, false, undefined, order.price)}>{retryBuy ? "Vérifier la commande" : "Confirmer la commande"}</button>
              {!retryBuy && known && price !== order.price && <small>Le devis a changé. Annule et ouvre un nouveau devis.</small>}
            </div>}
            {insufficientCash && <small className={styles.cashHint}>Trésorerie insuffisante pour cette commande.</small>}
          </>}
          {orderHere && delivery && !retryBuy && <button type="button" className={styles.buy} disabled={disabled || busyNow} onClick={() => void refresh()}>Actualiser la livraison</button>}
          {canRestock && <button type="button" className={styles.buy} aria-expanded={restocking}
            data-care-restock={product.code} disabled={disabled || busyNow || !!retryApply || recovering || (!!restockCode && !restocking)}
            onClick={event => {
              restockTrigger.current = event.currentTarget;
              if (restocking) closeRestock();
              else setRestockChoice({ code: product.code, scope: applyScope });
            }}>{restocking ? "Fermer le rayon" : "Réapprovisionner"}</button>}
          {!cycleStock && <>
          <span className={styles.price}><strong>{price === undefined ? "Prix à vérifier" : formatPrice(price)}</strong><small>{warehouseShop && pack ? `pour ${pack.chargesPerPack} charges` : known && wallet.areaM2 != null ? `pour ${wallet.areaM2.toLocaleString("fr-FR")} m²` : "pour 1 passage"}</small></span>
          <button type="button" data-care-product-buy className={styles.buy} disabled={disabled || busyNow || (!retryBuy && (!known || price === undefined || insufficientCash))} onClick={() => void act(product.code, false)}>{retryBuy ? "Vérifier l’achat" : warehouseShop && delayed ? `Commander · ${KQ_CARE_DELIVERY_HOURS} h de jeu` : warehouseShop ? "Acheter 1 conditionnement" : "Acheter 1 passage"}</button>
          </>}
        </footer>
        {restocking && <div className={styles.restock} data-care-restock-panel={product.code}>
          <strong>Réserve de l’entrepôt</strong>
          <p>{delayed ? "Disponible après livraison. Aucun soin n’est lancé." : "Achat pour la réserve. Ce produit n’est pas ajouté au stock de cette culture déjà semée."}</p>
          <KqWarehouseInputPurchase register={restock} code={product.code} disabled={disabled || !!pending} autoFocus compact />
        </div>}
        {notice?.code === product.code ? <p role="status" className={styles.notice} data-care-feedback data-care-product-feedback>{notice.text}</p> : null}
        {permission ? <small className={styles.reason} data-available={stock !== null && stock > 0 && permission.allowed || undefined}>{verifyUse ? "Vérifie la demande déjà envoyée, sans consommer une deuxième charge." : !permission.allowed ? permission.reason : stock === null ? "Vérifie ta réserve avant de choisir une intervention." : !stock ? delivery ? "Disponible à l’arrivée." : cycleStock ? "Stock épuisé pour cette culture." : "Aucune charge en réserve." : target && known && !sectorAvailable(target) ? getKqCareZoneStock(wallet, product.code, target.zoneId) < 1 ? "Cette zone a épuisé son stock de départ." : canApplyKqCareProduct(state!, product.code, target).reason : permission.reason}</small> : null}
        {retryBuy ? <small className={styles.reason}>Une demande d’achat reste à vérifier. La même demande ne sera pas débitée deux fois.</small> : null}
        {!cycleStock && insufficientCash ? <small className={styles.cashHint}>Trésorerie insuffisante pour cet achat.</small> : null}
        <details className={styles.details}>
          <summary>Comprendre son rôle <ChevronDown size={14} aria-hidden="true" /></summary>
          <KqHelpDashboard>
            {known && !wallet.zoneQuantities && (wallet.legacyInventory || wallet.areaInventory) ? <KqHelpNote>Réserve : {wallet.legacyInventory?.[product.code] ?? 0} ancien{(wallet.legacyInventory?.[product.code] ?? 0) > 1 ? "s" : ""} passage{(wallet.legacyInventory?.[product.code] ?? 0) > 1 ? "s" : ""} complet{(wallet.legacyInventory?.[product.code] ?? 0) > 1 ? "s" : ""}, et {(wallet.areaInventory?.[product.code] ?? 0).toLocaleString("fr-FR")} m² de couverture.</KqHelpNote> : null}
            {living ? <KqHelpNote>Le résultat dépend du diagnostic, du temps écoulé et de l’état du foyer. Un soin adapté peut aider sans réparer les pertes déjà subies.</KqHelpNote> : product.pbi ? <KqHelpSteps art="help-care" steps={product.pbi.reductions.map((reduction, index) => ({
              label: `${index + 1}${index === 0 ? "er" : "e"} bilan de jeu`,
              detail: reduction ? `Gravité : −${reduction} niveau${reduction > 1 ? "x" : ""}.` : "Foyer contenu.",
            }))} /> : <KqHelpGrid art="help-care" items={[{ label: "Soutien ciblé", value: product.targets.map(target => TARGET_LABELS[target] ?? target).join(" · "), detail: "Effet évalué à la validation." }]} />}
            <KqHelpNote>{product.description}</KqHelpNote>
          </KqHelpDashboard>
        </details>
      </article>;
    })}</div>
    <KqCareConfirmation choice={quote && state ? describeKqLivingCare(quote.code,
      quote.target ? getKqCareSectorLabel(state, quote.target) : state.varietyName, !!quote.target) : null}
      busy={busyNow || !!disabled || !known || !!restockCode && restock.uncertain} onCancel={() => setConfirmation(null)} onConfirm={() => {
        if (!quote || disabled || busyNow || !known || (restockCode && restock.uncertain)) return;
        setConfirmation(null);
        void act(quote.code, true, quote.target);
      }} />
  </section>;
}
