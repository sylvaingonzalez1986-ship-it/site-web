import Image from "next/image";
import Link from "@/components/navigation/NavigationLink";
import { BookOpen, ChevronDown, Star } from "lucide-react";
import styles from "@/components/ProductCard.module.css";
import photoStyles from "@/components/boutique/ProductPhoto.module.css";
import { ProductImageCarousel } from "@/components/boutique/ProductImageCarousel";
import { ProductImageZoom } from "@/components/boutique/ProductImageZoom";
import { ProductCardActions } from "@/components/ProductCardActions";
import { ProductAromas } from "@/components/boutique/ProductAromas";
import { ProductCultureBadge } from "@/components/ProductCultureBadge";
import { ShopProductLink } from "@/components/boutique/ShopProductLink";
import { shopCardId, type ShopOrigin } from "@/lib/shop-origin";
import {
  categoryLabels,
  isProductCultureModeEligible,
  type Product,
} from "@/data/products";
import {
  formatRemainingGrams,
  getStockDisplayInfo,
  getUnavailableProductLabel,
  isProductInStock,
} from "@/lib/product-stock";
import { hasActiveProductPromo } from "@/lib/product-promo";
import { CONTEST_SCORE_MAX } from "@/lib/contest-score";
import {
  formatContestAverage,
  formatContestDate,
  getContestReviewAverage,
} from "@/lib/contest-ui";
import type { PublicContestProductTastingSummary } from "@/lib/contest-public-api";
import {
  CONTEST_SCORE_CRITERION_LABELS,
} from "@/types/contest";
import type { Producer } from "@/types/store";

const categorySlugs: Record<string, string> = {
  fleurs: "fleurs-cbd",
  resines: "resines-cbd",
  huiles: "huiles-cbd",
  "e-liquide": "e-liquide-cbd",
  cosmetiques: "cosmetiques-cbd",
  alimentaire: "tisane-cbd",
  miam: "miam-cbd",
  accessoires: "accessoires-cbd",
};

const IMAGE_SIZES = "(max-width: 1024px) 46vw, 31vw";

export type ShopCardOrigin = Omit<ShopOrigin, "entry" | "resume">;

type ProductCardProps = {
  product: Product;
  producer?: Producer;
  onShowProducer?: () => void;
  addButtonLabel?: string;
  lowStockThresholdGrams?: number;
  imagePriority?: boolean;
  tastingSummary?: PublicContestProductTastingSummary;
  origin?: ShopCardOrigin;
  compactMarket?: boolean;
};

export function ProductCard({
  product,
  producer,
  onShowProducer,
  addButtonLabel = "Ajouter",
  lowStockThresholdGrams = 0,
  imagePriority = false,
  tastingSummary,
  origin: listOrigin,
  compactMarket = false,
}: ProductCardProps) {
  const onShelf = listOrigin?.surface === "home";
  const isNewArrival = product.featuredInPopup === true &&
    ((compactMarket && listOrigin?.surface === "market") || listOrigin?.surface === "region");
  const photoBadge = isNewArrival && /^(nouveaut[ée]|nouveau)$/iu.test(product.badge?.trim() ?? "")
    ? undefined : product.badge;
  const imageSizes = onShelf ? "(max-width: 899px) 46vw, 23vw" : IMAGE_SIZES;
  const allImages = product.images?.length ? product.images : [product.image];
  const firstImage = allImages[0];
  const hasMultipleImages = allImages.length > 1;
  const inStock = isProductInStock(product);
  const requiresVariantChoice = (product.variantOptions?.length ?? 0) > 0;
  const displaysFormatPrice = compactMarket || Boolean(listOrigin?.priceSort);
  const hasPromo = hasActiveProductPromo(product) && (!displaysFormatPrice || !requiresVariantChoice);
  const stockInfo = getStockDisplayInfo(product, lowStockThresholdGrams);
  const producerLocation = producer
    ? [producer.department, producer.region].filter(Boolean).join(", ") || producer.location
    : "";
  const productHref = `/boutique/${categorySlugs[product.category] ?? `${product.category}-cbd`}/${product.id}`;
  const origin = listOrigin ? { ...listOrigin, entry: product.id } : undefined;
  const locationId = producerLocation && origin ? `${shopCardId(origin)}-territory` : undefined;
  const showCultureBadge =
    isProductCultureModeEligible(product.category) && Boolean(product.cultureMode);
  const tastingEntry = tastingSummary?.entry;
  const compactReviewCount = compactMarket ? tastingEntry?.stats.approvedReviewCount ?? 0 : 0;
  const compactAverage = compactReviewCount > 0 && Number.isFinite(tastingEntry?.stats.averageScore)
    ? formatContestAverage(tastingEntry?.stats.averageScore)
    : null;
  const tastingCriteria = tastingEntry && !compactMarket
    ? (["appearance", "cold_aroma", "flavor", "overall_impression"] as const).flatMap((criterion) => {
        const score = tastingEntry.stats.criterionAverages[criterion];
        return typeof score === "number" ? [{ criterion, score }] : [];
      })
    : [];

  const safeBonusPoints =
    Number.isFinite(Number(product.bonusPoints)) && Number(product.bonusPoints) > 0
      ? Math.floor(Number(product.bonusPoints))
      : 0;

  const cultureOnPhoto = onShelf && !hasMultipleImages && !safeBonusPoints;
  const newLabel = isNewArrival && <span className={styles.newArrival} data-market-new-arrival>Nouveauté</span>;
  const labelByCulture = isNewArrival && compactMarket && product.category === "fleurs";
  const category = (
    <div className={styles.categoryRow}>
      {!onShelf && <p className={labelByCulture ? "sr-only" : styles.category}>{categoryLabels[product.category]}</p>}
      {labelByCulture && newLabel}
      {showCultureBadge && (
        <ProductCultureBadge
          cultureMode={product.cultureMode!}
          className="text-[10px] md:text-[11px]"
        />
      )}
    </div>
  );
  const producerInfo = producer && (
    <div className={styles.producer}>
      {!compactMarket && (
        <div className={styles.producerImage}>
          <Image
            src={producer.image}
            alt={producer.name}
            fill
            sizes="32px"
            className="object-cover"
          />
        </div>
      )}
      {onShowProducer ? (
        <button type="button" className={styles.producerLink} onClick={onShowProducer}
          aria-haspopup="dialog" aria-label={`Découvrir ${producer.name}`} aria-describedby={locationId}>
          <span className={styles.farmName}>{producer.name}</span>
          {producerLocation && <span id={locationId} className={styles.farmLocation}>{producerLocation}</span>}
        </button>
      ) : (
        <div className="min-w-0">
          <p className={compactMarket ? styles.farmName : "truncate text-[11px] font-black uppercase tracking-[0.08em] text-ink"}>{producer.name}</p>
          {(!compactMarket || producerLocation) && (
            <p className={compactMarket ? styles.farmLocation : "mt-0.5 truncate text-[11px] text-charcoal"}>{producerLocation}</p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <article id={origin ? shopCardId(origin) : undefined} data-shop-product-id={product.id} data-home-featured={onShelf || undefined} data-ui-commerce="product-card" data-ui-shape="panel" className={`product-card group ${styles.card}${compactMarket ? ` ${styles.compactMarket}` : ""}`} data-world="market">
      {/* Keep the single photo server-rendered; its zoom trigger is interactive. */}
      {hasMultipleImages ? (
        <ProductImageCarousel
          images={allImages}
          alt={product.name}
          badge={photoBadge}
          bonusPoints={product.bonusPoints}
          promoText={hasPromo ? `Moins ${product.promoPercent}%` : undefined}
          priority={imagePriority}
          className={`${styles.media} ${photoStyles.frame}`}
          sizes={imageSizes}
        />
      ) : (
        <div className={`${styles.media} ${photoStyles.frame}`} data-product-photo="single">
          <div className={photoStyles.window}>
            <Image
              src={firstImage}
              alt={product.name}
              fill
              sizes={imageSizes}
              preload={imagePriority}
              className={`object-cover transition-transform duration-300 group-hover:scale-105 ${photoStyles.image}`}
            />
          </div>
          <ProductImageZoom src={firstImage} productName={product.name} />
          {cultureOnPhoto && category}
          {photoBadge && (
            <span className="pointer-events-none absolute left-3 top-4 z-10 border-2 border-[#1a1a1a] bg-[#f7f4ee] px-3 py-1 text-xs font-black uppercase tracking-wide">
              {photoBadge}
            </span>
          )}
          {hasPromo && (
            <span className="promo-banner pointer-events-none absolute right-3 top-3 z-10 px-3 py-1 text-xs">
              Moins {product.promoPercent}%
            </span>
          )}
          {safeBonusPoints > 0 && (
            <span className="pointer-events-none absolute bottom-3 left-3 z-10 border-2 border-[#1a1a1a] bg-yellow px-3 py-1 text-xs font-black uppercase text-ink">
              +{safeBonusPoints} pts {"\u2605"}
            </span>
          )}
        </div>
      )}

      <div className={styles.body}>
        {!compactMarket && <>{category}{producerInfo}</>}
        <div className={styles.titleRow}>
          <h3 className={styles.title} data-shop-impression-title>
            <ShopProductLink href={productHref} origin={origin} control="title" className="hover:underline">
              {product.name}
            </ShopProductLink>
          </h3>
          {!labelByCulture && newLabel}
          {!compactMarket && !inStock && (
            <span className={`${styles.status} bg-[#f8d7da] text-[#7f1d1d]`}>
              {getUnavailableProductLabel(product)}
            </span>
          )}
          {!compactMarket && inStock && stockInfo.isLowStock && stockInfo.remainingGrams !== null && (
            <span className={`${styles.status} bg-[#f8d7da] text-[#7f1d1d]`}>
              Plus que {formatRemainingGrams(stockInfo.remainingGrams)}
            </span>
          )}
          {product.isPack && (
            <span className={`${styles.status} bg-yellow text-ink`}>
              Pack
            </span>
          )}
        </div>
        {compactMarket ? <>{producerInfo}{!cultureOnPhoto && category}{!onShelf && <ProductAromas product={product} compact />}</> : <div className={styles.description}>{product.description}</div>}

        {!compactMarket && tastingSummary && tastingEntry ? (
          <details data-ui-commerce="paper" data-ui-shape="panel" className={styles.tasting}>
            <summary data-ui-commerce="tasting-summary" data-ui-shape="control" className={styles.tastingSummary}>
              <span className={styles.tastingHeading}>
                <span className={styles.tastingIcon}>
                  <Star size={15} fill="currentColor" aria-hidden="true" />
                </span>
                <span className={styles.tastingTitle}>NOTES</span>
              </span>
              <span className={styles.tastingMetrics}>
                {tastingEntry.stats.approvedReviewCount > 0 ? <>
                  <span data-ui-commerce="gold" data-ui-shape="panel" className={styles.tastingAverage}><strong>{formatContestAverage(tastingEntry.stats.averageScore)}</strong> / {CONTEST_SCORE_MAX}</span>
                  <span className={styles.tastingCount}>{tastingEntry.stats.approvedReviewCount} avis</span>
                </> : <span className={styles.tastingCount}>Aucun avis publié</span>}
              </span>
              <ChevronDown size={18} aria-hidden="true" className={styles.tastingChevron} />
            </summary>

            <div className={styles.tastingBody}>
              <p className={styles.tastingLot}>
                {tastingEntry.title}{tastingEntry.season ? ` · ${tastingEntry.season.label}` : ""} · moyenne de 10 critères, avis publiés après modération.
              </p>

              {tastingCriteria.length > 0 ? (
                <dl className={styles.tastingCriteria}>
                  {tastingCriteria.map(({ criterion, score }) => (
                    <div key={criterion} className={styles.criterion}>
                      <dt>
                        {CONTEST_SCORE_CRITERION_LABELS[criterion]}
                      </dt>
                      <dd>
                        {formatContestAverage(score)}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}

              {tastingSummary.reviews.length > 0 ? (
                <div className={styles.tastingReviews}>
                  {tastingSummary.reviews.map((review) => (
                    <article data-ui-commerce="paper" data-ui-shape="panel" key={review.id} className={styles.review}>
                      <div className={styles.reviewHeading}>
                        <strong>
                          {review.pseudo}
                        </strong>
                        <span>
                          {formatContestAverage(getContestReviewAverage(review.scores))} / {CONTEST_SCORE_MAX}
                        </span>
                      </div>
                      <p className={styles.reviewDate}>
                        {formatContestDate(review.reviewedAt ?? review.createdAt)}
                      </p>
                      <p className={styles.reviewComment} data-empty={!review.comment.trim() || undefined}>
                        {review.comment.trim() || "Pas de commentaire rédigé."}
                      </p>
                    </article>
                  ))}
                </div>
              ) : null}

              <ShopProductLink data-ui-commerce="tasting-link" data-ui-shape="control"
                href={`${productHref}#avis-degustation`}
                origin={origin}
                control="reviews"
                aria-label={`Lire les avis sur la fiche de ${product.name}`}
                className={styles.tastingLink}
              >
                Lire les avis sur la fiche
              </ShopProductLink>
            </div>
          </details>
        ) : null}

        {!compactMarket && tastingSummary?.notebookHref ? (
          <Link data-ui-commerce="notebook-link" data-ui-shape="control"
            href={tastingSummary.notebookHref}
            className={`${styles.tastingLink} ${styles.notebookLink}`}
            aria-label={`Noter cette fleur dans le carnet : ${product.name}`}
            prefetch={false}
          >
            <BookOpen size={16} aria-hidden="true" />
            <span>Noter cette fleur</span>
          </Link>
        ) : null}

        <div className={styles.actions}>
          <ProductCardActions
            product={product}
            productHref={productHref}
            origin={origin}
            addButtonLabel={addButtonLabel}
            inStock={inStock}
            requiresVariantChoice={requiresVariantChoice}
            maxPurchasableQty={stockInfo.maxPurchasableQty}
            hasPromo={hasPromo}
            compactMarket={compactMarket}
            remainingLowStockGrams={stockInfo.isLowStock ? stockInfo.remainingGrams : null}
          />
        </div>
        {compactReviewCount > 0 && (
          <ShopProductLink
            href={`${productHref}#avis-degustation`}
            origin={origin}
            control="reviews"
            aria-label={`Lire les avis sur ${product.name} : ${compactReviewCount} avis${compactAverage === null ? "" : `, note moyenne ${compactAverage} sur ${CONTEST_SCORE_MAX}`}`}
            className={styles.reviewLink}
          >
            {compactAverage !== null && <>
              <span className={styles.reviewAverage}><Star size={13} fill="currentColor" aria-hidden="true" /> {compactAverage}/{CONTEST_SCORE_MAX}</span>
              <span aria-hidden="true">·</span>
            </>}
            <span className={styles.reviewLinkCount}>{compactReviewCount}&nbsp;avis</span>
          </ShopProductLink>
        )}
      </div>
    </article>
  );
}
