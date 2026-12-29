"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "@/components/navigation/NavigationLink";
import { FileText, Minus, Plus } from "lucide-react";
import { ProductAnalysisModal } from "@/components/boutique/ProductAnalysisModal";
import { NotebookQuantityBonusPreview } from "@/components/contest/NotebookQuantityBonus";
import { QuantitySelector } from "@/components/QuantitySelector";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/utils";
import { getProductAnalysisPublication } from "@/lib/product-analysis-url";
import { reportShopCartAddition } from "@/lib/shop-measurement";
import { computeShippingFee, type DeliveryMethod, type ShippingPricingConfig } from "@/lib/shipping";
import type { Product } from "@/data/products";
import {
  formatRemainingGrams,
  getPublicVariantOptions,
  getStockDisplayInfo,
  getUnavailableProductLabel,
  isVariantOptionPurchasable,
} from "@/lib/product-stock";
import { describeProductSelection } from "./product-selection-price";
import styles from "./ProductDetailActions.module.css";

type ProductDetailActionsProps = {
  product: Product;
  lowStockThresholdGrams?: number;
  shippingConfig?: ShippingPricingConfig;
  afterOffer?: ReactNode;
  showDeliverySummary?: boolean;
  /** Only the storefront detail page adopts the approved editorial purchase bar. */
  editorial?: boolean;
};

const deliveryOptions: { method: DeliveryMethod; label: string }[] = [
  { method: "relay", label: "Point relais" },
  { method: "home", label: "À domicile" },
];

function ProductDeliveryEstimate({ subtotal, config, showSummary }: { subtotal: number; config: ShippingPricingConfig; showSummary: boolean }) {
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("relay");
  const fees = deliveryOptions.map(option => ({
    ...option,
    fee: computeShippingFee({ method: option.method, subtotalAfterDiscount: subtotal, config }),
  }));
  const selectedFee = fees.find(option => option.method === deliveryMethod)?.fee ?? 0;
  return (
    <div data-product-delivery-estimate>
      {showSummary && (
        <div className={styles.deliveryPreview} data-product-delivery-summary>
          <div className={styles.deliveryHead}>
            <div className={styles.deliveryChoice} role="group" aria-label="Mode utilisé pour l’estimation de livraison">
              {fees.map(({ method, label, fee }) => (
                <button type="button" className={styles.deliveryChoiceButton} key={method} aria-pressed={method === deliveryMethod} onClick={() => setDeliveryMethod(method)}>
                  {label} · {fee === 0 ? "offert" : `+${formatPrice(fee)}`}
                </button>
              ))}
            </div>
            <output className={styles.estimate} aria-live="polite" aria-atomic="true">
              <span>Total livré estimé</span> <strong>{formatPrice(subtotal + selectedFee)} TTC</strong>
            </output>
          </div>
          <p>France métropolitaine. Le panier confirme le montant selon ton adresse et tes avantages.</p>
        </div>
      )}
      <details className={styles.delivery}>
        <summary>Frais et délai d’expédition</summary>
        <p>Estimation pour cette sélection en France métropolitaine, avant remises et avantages au panier.</p>
        {!showSummary && <dl className={styles.deliveryOptions}>
          {fees.map(({ method, label, fee }) => (
            <div key={method}>
              <dt>{label}</dt>
              <dd><strong>{fee === 0 ? "Offert" : formatPrice(fee)}</strong></dd>
              <dd className={styles.deliveryTotal}>Total estimé {formatPrice(subtotal + fee)} TTC</dd>
            </div>
          ))}
        </dl>}
        {config.freeShippingThresholdEur > 0 && (
          <p>Point relais offert dès {formatPrice(config.freeShippingThresholdEur)} d’achats après remises.</p>
        )}
        <p>Expédition sous 3 jours ouvrés à titre indicatif après confirmation du paiement. Le transport s’ajoute à ce délai.</p>
        <p>Le panier confirme les modes disponibles et le montant selon l’adresse et tes avantages.</p>
        <Link href="/cgv#livraison">Conditions de livraison</Link>
      </details>
    </div>
  );
}

function buildStockLimitMessage(productName: string, maxAvailable?: number): string {
  if (typeof maxAvailable === "number" && maxAvailable > 0) {
    return `Stock maximum atteint pour ${productName} (${maxAvailable} unite${maxAvailable > 1 ? "s" : ""} disponible${maxAvailable > 1 ? "s" : ""}).`;
  }

  return `Le stock disponible pour ${productName} est atteint.`;
}

export function ProductDetailActions({
  product,
  lowStockThresholdGrams = 0,
  shippingConfig,
  afterOffer,
  showDeliverySummary = false,
  editorial = false,
}: ProductDetailActionsProps) {
  const { addToCart, cartLoading } = useCart();
  const [qty, setQty] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [added, setAdded] = useState(false);
  const [stockError, setStockError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const [showMobileAction, setShowMobileAction] = useState(false);
  const variantId = useId();

  const hasVariants = Boolean(product.variantOptions?.length);
  const publicVariants = getPublicVariantOptions(product);
  const selectableVariants = publicVariants.filter(isVariantOptionPurchasable);
  const selectedVariant =
    selectableVariants.find((v) => v.id === selectedVariantId) ??
    selectableVariants[0];
  const stockInfo = getStockDisplayInfo(product, lowStockThresholdGrams, selectedVariant?.id);
  const inStock = hasVariants ? Boolean(selectedVariant) : !stockInfo.isOutOfStock;
  const selection = inStock ? describeProductSelection(product, qty, selectedVariant) : null;

  useEffect(() => {
    if (!addButtonRef.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setShowMobileAction(!entry.isIntersecting), { threshold: 0 });
    observer.observe(addButtonRef.current);
    return () => observer.disconnect();
  }, []);

  const handleAddToCart = () => {
    if (cartLoading || !inStock) return;

    setAdded(false);
    const result = addToCart(product, selectedVariant?.id, qty);
    if (result.ok) {
      reportShopCartAddition(null, product.id, selectedVariant?.id);
      setStockError(null);
      setAdded(true);
      setQty(1);
      return;
    }

    if (result.reason === "stock_limit") {
      setStockError(buildStockLimitMessage(product.name, result.maxAvailable));
      return;
    }

    setStockError("Ce format n’est plus disponible. Choisis un autre produit ou format.");
  };

  return (
    <div data-ui-commerce="order-panel" data-ui-shape="panel" ref={panelRef} className={`${styles.panel} ${editorial ? styles.editorialPanel : ""}`}>
      <p className={styles.heading}>Choisir et commander</p>
      <div className="space-y-4">
      {publicVariants.length > 0 && (
        <div>
          <label htmlFor={variantId} className="mb-1 block text-sm font-bold text-charcoal">
            {product.variantLabel?.trim() || "Taille"}
          </label>
          <select
            id={variantId}
            className={styles.select}
            value={selectedVariant?.id ?? ""}
            disabled={!selectedVariant}
            onChange={(e) => {
              setSelectedVariantId(e.target.value);
              setQty(1);
              setStockError(null);
            }}
          >
            {!selectedVariant && <option value="">Aucun format en stock</option>}
            {publicVariants.map((option) => {
              const available = isVariantOptionPurchasable(option);
              return (
                <option key={option.id} value={option.id} disabled={!available}>
                  {option.label} — {formatPrice(option.price)}{available ? "" : " (rupture)"}
                </option>
              );
            })}
          </select>
        </div>
      )}

      {stockInfo.isLowStock && stockInfo.remainingGrams !== null && (
        <div data-ui-commerce="stock-alert" data-ui-shape="panel" className={styles.alert}>
          Plus que {formatRemainingGrams(stockInfo.remainingGrams)} disponible
        </div>
      )}
      {added && <p role="status" className="mt-2 text-xs font-semibold text-teal">Ajouté au panier. <button type="button" className="underline min-h-11" onClick={() => window.dispatchEvent(new Event("shop:open-cart"))}>Voir mon panier</button></p>}
      {stockError && <p role="alert" className="text-sm font-semibold text-[#7f1d1d]">{stockError}</p>}

      {selection && (
        <output data-product-selection-total className={styles.selectionTotal} aria-live="polite" aria-atomic="true">
          <span className={styles.selectionLabel}>Sous-total produits</span>
          <strong>{formatPrice(selection.amount)} <span>TTC</span></strong>
          <span className={styles.calculation}>{selection.calculation}</span>
        </output>
      )}

      <div className={styles.controls}>
        {inStock && (
          <QuantitySelector
            value={qty}
            onChange={(value) => {
              setQty(value);
              setStockError(null);
            }}
            max={stockInfo.maxPurchasableQty}
          />
        )}
        <button data-ui-commerce="primary" data-ui-shape="control"
          ref={addButtonRef}
          type="button"
          onClick={handleAddToCart}
          disabled={cartLoading || !inStock}
          className={`btn-cartoon btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60 ${styles.add}`}
        >
          <Plus size={16} /> {inStock ? "Ajouter au panier" : getUnavailableProductLabel(product, "Rupture de stock")}
        </button>
      </div>

      {selection && shippingConfig && <ProductDeliveryEstimate subtotal={selection.amount} config={shippingConfig} showSummary={showDeliverySummary} />}

      {inStock && product.category === "fleurs" && !product.isPack && !product.variantOptions?.length
        && typeof product.weightGrams === "number" && product.weightGrams > 0 ? <NotebookQuantityBonusPreview
          productId={product.id}
          grams={qty * product.weightGrams}
        /> : null}

      {afterOffer}

      {!editorial && <ProductDetailAnalysis product={product} />}
      </div>
      {showMobileAction && selection && typeof document !== "undefined" && createPortal(
        <div data-ui-commerce="product-mobile" className={`${styles.mobileAction} ${editorial ? styles.editorialMobile : ""}`} aria-label="Commander ce produit">
          {editorial ? <>
            <div className={styles.mobileHeader}><span>{selectedVariant?.label ?? (product.category === "fleurs" && product.weightGrams === 1 ? "Au gramme · TTC" : "Sous-total produits")}</span><strong aria-live="polite">{formatPrice(selection.amount)} TTC</strong></div>
            <div className={styles.mobileControls}>
              {!hasVariants && <div className={styles.mobileQuantity} role="group" aria-label="Quantité de la commande">
                <button data-ui-commerce="quantity-control" data-ui-shape="control" aria-label="Diminuer la quantité mobile" type="button" disabled={cartLoading || qty <= 1} onClick={() => {setQty(Math.max(1, qty-1));setStockError(null);}}><Minus size={16}/></button>
                <span aria-live="polite">{qty}{product.category === "fleurs" && product.weightGrams === 1 ? " g" : ""}</span>
                <button data-ui-commerce="quantity-control" data-ui-shape="control" aria-label="Augmenter la quantité mobile" type="button" disabled={cartLoading || qty >= stockInfo.maxPurchasableQty} onClick={() => {setQty(Math.min(stockInfo.maxPurchasableQty, qty+1));setStockError(null);}}><Plus size={16}/></button>
              </div>}
              <button data-ui-commerce="primary" data-ui-shape="control" type="button" className={styles.mobileAdd} disabled={cartLoading || !inStock} onClick={hasVariants ? () => {const target=panelRef.current?.querySelector("select");target?.scrollIntoView({block:"center",inline:"nearest"});target?.focus({preventScroll:true});} : handleAddToCart}>{hasVariants ? "Choisir le format" : `Ajouter · ${formatPrice(selection.amount)}`}</button>
            </div>
            {shippingConfig && <p className={styles.mobileFees}>{deliveryOptions.map(({method,label})=>{const fee=computeShippingFee({method,subtotalAfterDiscount:selection.amount,config:shippingConfig});return `${label} ${fee===0?"offert":`+${formatPrice(fee)}`}`;}).join(" · ")}</p>}
            {added && <p role="status" className={styles.mobileFeedback}>Ajouté au panier. <button type="button" onClick={()=>window.dispatchEvent(new Event("shop:open-cart"))}>Voir mon panier</button></p>}
            {stockError && <p role="alert" className={styles.mobileFeedback}>{stockError}</p>}
          </> : <>
            <div><span>Sous-total · {selectedVariant?.label || product.name}</span><strong>{formatPrice(selection.amount)} TTC</strong></div>
            <button data-ui-commerce="mobile-control" data-ui-shape="control" type="button" onClick={() => {
              const target = hasVariants ? panelRef.current?.querySelector("select") : addButtonRef.current;
              (target ?? panelRef.current)?.scrollIntoView({ block: "center", inline: "nearest" });
              target?.focus({ preventScroll: true });
            }}>{hasVariants ? "Choisir le format" : "Commander"}</button>
          </>}
        </div>, document.body,
      )}
    </div>
  );
}

/** Product detail trust information: separate from purchasing, but retain the
 * legacy order-panel placement for other callers such as the tasting contest. */
export function ProductDetailAnalysis({product, editorial=false}: {product: Product; editorial?: boolean}) {
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const closeAnalysis = useCallback(() => setAnalysisOpen(false), []);
  const {url: analysisUrl, matchUnverified}=getProductAnalysisPublication(product);
  const content = analysisUrl ? (
        <>
          {matchUnverified && (
            <p className="text-sm text-charcoal">
              Rapport publié : échantillon RNA, septembre 2025. Sa correspondance avec le lot en vente n’est pas confirmée.
            </p>
          )}
          <a data-ui-commerce="secondary" data-ui-shape="control"
            href={analysisUrl}
            aria-label={matchUnverified ? "Voir le rapport publié" : "Voir l’analyse laboratoire"}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => {
              if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              setAnalysisOpen(true);
            }}
            className={`btn-cartoon btn-secondary inline-flex min-h-11 items-center gap-2 px-4 text-xs ${styles.analysis}`}
          >
            <FileText size={16} aria-hidden="true"/> {editorial ? "Voir" : matchUnverified ? "Voir le rapport publié" : "Voir l’analyse laboratoire"}
          </a>
          <Link
            href="/analyse-laboratoire-cbd"
            className="inline-flex min-h-11 items-center px-2 text-xs font-bold underline hover:text-ink"
          >
            Comment lire ce document ?
          </Link>
          <ProductAnalysisModal
            open={analysisOpen}
            productName={product.name}
            analysisUrl={analysisUrl}
            onClose={closeAnalysis}
          />
        </>
      ) : (
        <p className="text-sm text-charcoal">
          Aucune analyse de laboratoire publiée pour cette référence.{" "}
          <Link href="/analyse-laboratoire-cbd" className="font-bold underline underline-offset-4 hover:text-ink">
            Que vérifier dans une analyse ?
          </Link>
        </p>
      );
  if (!editorial) return content;
  return <section data-product-analysis-details className={styles.editorialAnalysis} aria-label="Analyse laboratoire">
    <div className={styles.analysisHeading}><FileText size={23} aria-hidden="true"/><div><h2>Analyse laboratoire</h2><p>{analysisUrl ? (matchUnverified ? "Rapport publié · correspondance à vérifier" : "Document consultable") : "Pas de document publié"}</p></div></div>
    {content}
  </section>;
}
