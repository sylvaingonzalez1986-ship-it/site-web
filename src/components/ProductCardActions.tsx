"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ShopProductLink } from "@/components/boutique/ShopProductLink";
import { reportShopCartAddition } from "@/lib/shop-measurement";
import type { ShopOrigin } from "@/lib/shop-origin";
import { Plus } from "lucide-react";
import { QuantitySelector } from "@/components/QuantitySelector";
import { useCart } from "@/context/CartContext";
import type { Product } from "@/data/products";
import { formatRemainingGrams, getUnavailableProductLabel } from "@/lib/product-stock";
import { getProductAnalysisPublication } from "@/lib/product-analysis-url";
import { getShopCardPrice } from "@/lib/shop-price-sort";
import { formatPrice } from "@/lib/utils";
import styles from "./ProductCardActions.module.css";

const ProductAnalysisModal = dynamic(
  () => import("@/components/boutique/ProductAnalysisModal").then((mod) => mod.ProductAnalysisModal),
  { ssr: false },
);

const ProductVideoModal = dynamic(
  () => import("@/components/boutique/ProductVideoModal").then((mod) => mod.ProductVideoModal),
  { ssr: false },
);

function buildStockLimitMessage(productName: string, maxAvailable?: number): string {
  if (typeof maxAvailable === "number" && maxAvailable > 0) {
    return `Stock maximum atteint pour ${productName} (${maxAvailable} unite${maxAvailable > 1 ? "s" : ""} disponible${maxAvailable > 1 ? "s" : ""}).`;
  }

  return `Le stock disponible pour ${productName} est atteint.`;
}

type ProductCardActionsProps = {
  product: Product;
  productHref: string;
  origin?: ShopOrigin;
  addButtonLabel: string;
  inStock: boolean;
  requiresVariantChoice: boolean;
  maxPurchasableQty?: number;
  hasPromo: boolean;
  compactMarket?: boolean;
  remainingLowStockGrams?: number | null;
};

export function ProductCardActions({
  product,
  productHref,
  origin,
  addButtonLabel,
  inStock,
  requiresVariantChoice,
  maxPurchasableQty,
  hasPromo,
  compactMarket = false,
  remainingLowStockGrams = null,
}: ProductCardActionsProps) {
  const { addToCart, cartLoading } = useCart();
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [stockError, setStockError] = useState<string | null>(null);

  const handleAddToCart: React.MouseEventHandler<HTMLButtonElement> = (event) => {
    if (cartLoading) {
      return;
    }

    setAdded(false);
    const result = addToCart(product, undefined, qty);
    if (result.ok) {
      reportShopCartAddition(event.currentTarget, product.id);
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

  const displaysFormatPrice = compactMarket || Boolean(origin?.priceSort);
  const price = displaysFormatPrice ? getShopCardPrice(product) : product.price;
  const isSoldByWeight = !product.isPack && !requiresVariantChoice &&
    (product.category === "fleurs" || product.category === "resines");
  let priceUnit = "";
  if (displaysFormatPrice && isSoldByWeight && product.weightGrams && product.weightGrams > 0) {
    priceUnit = product.weightGrams === 1 ? " / g" : ` les ${product.weightGrams.toLocaleString("fr-FR")} g`;
  } else if (!displaysFormatPrice && product.category === "fleurs") {
    priceUnit = " / g";
  }

  const feedback = (
    <>
      {added && <p role="status" className="mt-2 text-xs font-semibold text-teal">Ajouté au panier. <button type="button" className="underline min-h-11" onClick={() => window.dispatchEvent(new Event("shop:open-cart"))}>Voir mon panier</button></p>}
      {stockError && (
        <p role={compactMarket ? "alert" : undefined} className="mt-3 text-sm font-semibold text-[#7f1d1d]">{stockError}</p>
      )}
    </>
  );
  const onShelf = compactMarket && origin?.surface === "home";
  const analysis = getProductAnalysisPublication(product);
  const analysisUrl = analysis.matchUnverified ? null : analysis.url;
  const secondaryControls = (analysisUrl || product.videoUrl) && (
    <div className={`mt-4 flex flex-wrap gap-2 border-t border-[#1a1a1a]/25 pb-4 pt-3${compactMarket ? ` ${styles.compactSecondary}` : ""}`}>
      {analysisUrl && (
        <button data-ui-commerce="analysis-control" data-ui-shape="control"
          type="button"
          onClick={() => setAnalysisOpen(true)}
          className="inline-flex min-h-[38px] items-center border-2 border-[#1a1a1a] bg-[#e8f7f2] px-3 py-1 text-[11px] font-black uppercase tracking-[0.1em] text-[#0a7b61] transition-colors hover:bg-[#d7f0e8]"
        >
          Analyse
        </button>
      )}
      {product.videoUrl && (
        <button data-ui-commerce="video-control" data-ui-shape="control"
          type="button"
          onClick={() => setVideoOpen(true)}
          className="inline-flex min-h-[38px] items-center gap-1.5 border-2 border-[#d35400] bg-[#fff3e8] px-3 py-1 text-[11px] font-black uppercase tracking-[0.1em] text-[#d35400] transition-colors hover:bg-[#ffe8d0]"
        >
          <span aria-hidden="true">▶</span> Vidéo
        </button>
      )}
    </div>
  );
  const viewProduct = (
    <ShopProductLink data-ui-commerce="secondary" data-ui-shape="control"
      href={productHref}
      origin={origin}
      control="view"
      aria-label={`Voir ${product.name}`}
      className="btn-cartoon btn-secondary inline-flex min-h-[44px] flex-1 items-center justify-center px-4 py-3 text-xs"
    >
      Voir
    </ShopProductLink>
  );

  return (
    <>
      {!compactMarket && feedback}
      {!compactMarket && secondaryControls}

      <div className={`mt-auto border-t-2 border-[#1a1a1a] pt-4 ${styles.purchase}${compactMarket ? ` ${styles.compactPurchase}` : ""}`}>
        {price !== null && (hasPromo ? (
          <div className="flex items-end gap-3" data-shop-impression-price>
            <span className="price-original text-sm">{formatPrice(product.originalPrice!)}{priceUnit}</span>
            <div className="flex items-end gap-2">
              <span className="price-promo font-display text-2xl">{formatPrice(price)}{priceUnit}</span>
              <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-charcoal">TTC</span>
            </div>
          </div>
        ) : (
          <div className="flex items-end gap-2" data-shop-impression-price>
            <p className="font-display text-2xl font-black text-ink">
              {displaysFormatPrice && requiresVariantChoice && <span className={styles.fromPrice}>Dès </span>}
              {formatPrice(price)}{priceUnit}
            </p>
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-charcoal">TTC</span>
          </div>
        ))}
        {compactMarket && (
          <p className={styles.stock} data-limited={!inStock || remainingLowStockGrams !== null || undefined}>
            {!inStock ? getUnavailableProductLabel(product) : remainingLowStockGrams !== null ? `Plus que ${formatRemainingGrams(remainingLowStockGrams)}` : "En stock"}
          </p>
        )}
        <div className={`mt-3 flex flex-wrap items-center gap-2 ${styles.controls}`}>
          {!compactMarket && viewProduct}
          {!requiresVariantChoice && inStock && (
            <QuantitySelector
              value={qty}
              onChange={(value) => {
                setQty(value);
                setStockError(null);
              }}
              max={maxPurchasableQty}
              compact
            />
          )}
          {requiresVariantChoice && inStock ? <ShopProductLink data-ui-commerce="primary" data-ui-shape="control"
            href={productHref}
            origin={origin}
            control="format"
            aria-label={`Choisir format · ${product.name}`}
            className="btn-cartoon btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 px-4 py-3 text-xs"
          >
            Choisir format
          </ShopProductLink> : (!compactMarket || inStock) && <button data-ui-commerce="primary" data-ui-shape="control"
            type="button"
            onClick={handleAddToCart}
            disabled={cartLoading || !inStock}
            className="btn-cartoon btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 px-4 py-3 text-xs disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus size={15} />{" "}
            {inStock ? addButtonLabel : getUnavailableProductLabel(product)}
          </button>}
          {compactMarket && viewProduct}
          {onShelf && secondaryControls}
        </div>
      </div>

      {compactMarket && feedback}
      {compactMarket && !onShelf && secondaryControls}

      {analysisUrl && (
        <ProductAnalysisModal
          open={analysisOpen}
          productName={product.name}
          analysisUrl={analysisUrl}
          onClose={() => setAnalysisOpen(false)}
        />
      )}
      {product.videoUrl && (
        <ProductVideoModal
          open={videoOpen}
          videoUrl={product.videoUrl}
          productName={product.name}
          onClose={() => setVideoOpen(false)}
        />
      )}
    </>
  );
}
