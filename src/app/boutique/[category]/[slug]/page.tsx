import type { Metadata } from "next";
import Link from "@/components/navigation/NavigationLink";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { BreadcrumbJsonLd, ProductJsonLd } from "@/components/JsonLd";
import { ShopProductLink } from "@/components/boutique/ShopProductLink";
import { ProductAromas } from "@/components/boutique/ProductAromas";
import { ProductDetailActions, ProductDetailAnalysis } from "@/components/boutique/ProductDetailActions";
import { productProfilePreview } from "@/components/boutique/ProductDetailProfile";
import { isProductInStock, getUnavailableProductLabel } from "@/lib/product-stock";
import { ProductImageGallery } from "@/components/boutique/ProductImageGallery";
import { ProductReviewAnchor } from "@/components/boutique/ProductReviewAnchor";
import { ProductTastingBadge, ProductTastingSection } from "@/components/boutique/ProductTastingSection";
import { ProductCultureBadge } from "@/components/ProductCultureBadge";
import { getOwnProducer, isOwnProduct } from "@/lib/own-producer";
import { productReturnContext, readProductCatalog } from "@/lib/shop-product-route";
import { getCatalogCategoryBySlug } from "@/lib/catalog-categories";
import { parseShopOrigin, shopOriginLabel, shopProductHref, shopResultsHref, shopSearchParams, type ShopOrigin } from "@/lib/shop-origin";
import type { Producer } from "@/types/store";
import { isProductTastingStorefrontEnabled, isProductTastingNotebookLinkEnabled } from "@/lib/product-tasting-feature";
import { getSiteUrl } from "@/lib/site-url";
import { formatPrice } from "@/lib/utils";
import { getShippingPricingConfig } from "@/lib/shipping";
import { buildProductMetaDescription, withProductDetailDescription } from "@/lib/product-discovery";
import { hasActiveProductPromo } from "@/lib/product-promo";
import { isRemoteImageUrl } from "@/lib/image-source";
import { isProductCultureModeEligible, type Product } from "@/data/products";
import { getContestProductTastingSummary, isContestSchemaMissingError } from "@/lib/contest-backend";
import { isContestNotebookEnabledServer } from "@/lib/contest-notebook-access";
import {
  sanitizePublicContestProductTastingSummary,
  type PublicContestProductTastingSummary,
} from "@/lib/contest-public-api";
import styles from "./ProductDetailPage.module.css";

export const revalidate = 120;

const categorySlugMap: Record<string, { slug: string; label: string }> = {
  fleurs: { slug: "fleurs-cbd", label: "Fleurs CBD" },
  resines: { slug: "resines-cbd", label: "Résines CBD" },
  huiles: { slug: "huiles-cbd", label: "Huiles CBD" },
  "e-liquide": { slug: "e-liquide-cbd", label: "E-liquides CBD" },
  cosmetiques: { slug: "cosmetiques-cbd", label: "Cosmétiques CBD" },
  alimentaire: { slug: "tisane-cbd", label: "Tisane CBD" },
  miam: { slug: "miam-cbd", label: "Miam CBD" },
  accessoires: { slug: "accessoires-cbd", label: "Accessoires CBD" },
};

type ProductPageProps = {
  params: Promise<{ category: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type SiblingProduct = { id: string; name: string; category: string };

type FindProductResult = {
  product: Product;
  producer?: Producer;
  origin: ShopOrigin | null;
  originProducerName?: string;
  prevProduct: SiblingProduct | null;
  nextProduct: SiblingProduct | null;
  currentIndex: number;
  totalInCategory: number;
  lowStockThresholdGrams: number;
};

async function findProduct(
  slug: string,
  origin: ShopOrigin | null = null,
): Promise<FindProductResult | null> {
  const store = await readProductCatalog();
  const catalogProduct = store.products.find((p) => p.id === slug);
  if (!catalogProduct) return null;
  const ownProducer = getOwnProducer(store.content.boutique);
  const producer = isOwnProduct(catalogProduct)
    ? ownProducer
    : store.producers.find((pr) => pr.id === catalogProduct.producerId);
  const product = withProductDetailDescription(catalogProduct, producer?.name);

  // Build same-category product list (deduplicated, stable order)
  const seen = new Set<string>();
  const sameCategoryProducts: SiblingProduct[] = [];
  for (const p of store.products) {
    if (p.category === product.category && !seen.has(p.id)) {
      seen.add(p.id);
      sameCategoryProducts.push({ id: p.id, name: p.name, category: p.category });
    }
  }

  const idx = sameCategoryProducts.findIndex((p) => p.id === product.id);
  const total = sameCategoryProducts.length;

  const prevProduct = total > 1
    ? sameCategoryProducts[(idx - 1 + total) % total]
    : null;
  const nextProduct = total > 1
    ? sameCategoryProducts[(idx + 1) % total]
    : null;

  return {
    product,
    producer,
    ...productReturnContext(origin, product, store),
    prevProduct,
    nextProduct,
    currentIndex: idx,
    totalInCategory: total,
    lowStockThresholdGrams: store.content.boutique.lowStockThresholdGrams,
  };
}

async function findProductTastingSummary(
  productId: string,
): Promise<PublicContestProductTastingSummary | null> {
  if (!isProductTastingStorefrontEnabled() || !isContestNotebookEnabledServer()) {
    return null;
  }

  try {
    const summary = await getContestProductTastingSummary(productId);
    return summary ? sanitizePublicContestProductTastingSummary(summary) : null;
  } catch (error) {
    if (isContestSchemaMissingError(error)) {
      return null;
    }

    // The tasting module enriches the product page but must never prevent a purchase.
    console.error("Unable to load product tasting summary", error);
    return null;
  }
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await findProduct(slug);

  if (!result) {
    return {
      title: "Produit introuvable",
      robots: { index: false, follow: false },
    };
  }

  const { product, producer } = result;
  const baseUrl = getSiteUrl();
  const catInfo = categorySlugMap[product.category];
  const canonicalUrl = `${baseUrl}/boutique/${catInfo?.slug ?? product.category}/${product.id}`;
  const brandName = producer?.name;

  const title = `${product.name} | ${catInfo?.label ?? "CBD"}${brandName ? ` — ${brandName}` : ""}`;
  const metaDescription = buildProductMetaDescription(product, brandName);

  const imageUrl = product.images?.[0] ?? product.image;
  const ogImage = isRemoteImageUrl(imageUrl)
    ? imageUrl
    : `${baseUrl}${imageUrl}`;

  return {
    title,
    description: metaDescription.slice(0, 160),
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description: metaDescription.slice(0, 160),
      url: canonicalUrl,
      type: "website",
      images: [{ url: ogImage, alt: product.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: metaDescription.slice(0, 160),
      images: [ogImage],
    },
  };
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const [{ slug, category }, query] = await Promise.all([params, searchParams]);
  const requestedOrigin = parseShopOrigin(shopSearchParams(query));
  const [result, tastingSummary] = await Promise.all([
    findProduct(slug, requestedOrigin),
    findProductTastingSummary(slug),
  ]);

  if (!result) {
    notFound();
  }

  const {
    product,
    producer,
    origin,
    originProducerName,
    prevProduct,
    nextProduct,
    currentIndex,
    totalInCategory,
    lowStockThresholdGrams,
  } = result;
  const baseUrl = getSiteUrl();
  const catInfo = categorySlugMap[product.category];
  const categorySlug = catInfo?.slug ?? `${product.category}-cbd`;
  const categoryLabel = catInfo?.label ?? "CBD";
  const canonicalUrl = `${baseUrl}/boutique/${categorySlug}/${product.id}`;
  if (category !== categorySlug) {
    permanentRedirect(shopProductHref(`/boutique/${categorySlug}/${product.id}`, origin));
  }

  const prevHref = prevProduct
    ? `/boutique/${categorySlugMap[prevProduct.category]?.slug ?? `${prevProduct.category}-cbd`}/${prevProduct.id}`
    : null;
  const nextHref = nextProduct
    ? `/boutique/${categorySlugMap[nextProduct.category]?.slug ?? `${nextProduct.category}-cbd`}/${nextProduct.id}`
    : null;

  const allImages = product.images?.length ? product.images : [product.image];
  const brandName = producer?.name;
  const showCultureBadge =
    isProductCultureModeEligible(product.category) && Boolean(product.cultureMode);
  const flowerWeight = product.category === "fleurs" && !product.isPack ? product.weightGrams : undefined;
  const formatLabel = flowerWeight && flowerWeight > 0
    ? (flowerWeight === 1 ? " / g" : ` les ${flowerWeight.toLocaleString("fr-FR")} g`)
    : "";

  const profile=productProfilePreview(product.description ?? "");
  const inStock=isProductInStock(product);
  return (
    <section data-ui-commerce="product-page" className={styles.page} data-world="market">
      <ProductReviewAnchor productId={product.id} />
      <BreadcrumbJsonLd
        items={[
          { name: "Accueil", url: baseUrl },
          { name: "Boutique CBD", url: `${baseUrl}/boutique` },
          { name: categoryLabel, url: `${baseUrl}/boutique/${categorySlug}` },
          { name: product.name, url: canonicalUrl },
        ]}
      />
      <ProductJsonLd
        product={product}
        producer={producer}
        aggregateRating={tastingSummary && tastingSummary.entry.stats.approvedReviewCount > 0 ? {
          ratingValue: tastingSummary.entry.stats.averageScore,
          ratingCount: tastingSummary.entry.stats.approvedReviewCount,
          bestRating: 100,
        } : undefined}
      />

      <div className="retro-container">
        {/* Breadcrumb navigation */}
        <nav className={styles.breadcrumb} aria-label="Fil d'Ariane">
          <Link href="/">
            Accueil
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/boutique">
            Le Marché
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={`/boutique/${categorySlug}`}>
            {categoryLabel}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-ink">{product.name}</span>
        </nav>

        <Link href={origin ? shopResultsHref(origin) : "/boutique"} scroll={origin ? false : undefined} className={styles.mobileBack}>
          ‹ {origin ? "Retour aux résultats" : "Retour au marché"}
        </Link>
        <article className={styles.editorialShell} data-product-editorial-detail>
          <div className={styles.identity}>
            <div className={styles.identityTop}>
              <p className={styles.eyebrow}>{categoryLabel} · Sélection du Marché</p>
              <span className={`${styles.stockLabel} ${!inStock?styles.unavailable:""}`}><span aria-hidden="true">● </span>{inStock ? "En stock" : getUnavailableProductLabel(product,"En rupture")}</span>
            </div>
            <h1 className={styles.title}>{product.name}<span aria-hidden="true" className={styles.titleDot}>.</span></h1>
            {producer && <p className={styles.originLine}>
              <Link href={`/boutique?selection=all&producteur=${encodeURIComponent(producer.id)}#producteurs`} className="font-bold text-ink underline underline-offset-4" aria-label={`Découvrir ${brandName} et ses produits`}>{brandName}</Link>
              {(producer.location || producer.department || producer.region) && <> · <span>{producer.location || producer.department || producer.region}</span></>}
            </p>}
          </div>
          <div className={styles.editorialLead}>
            <div className={styles.editorialGallery}>
              <ProductImageGallery images={allImages} videoUrl={product.videoUrl} productName={product.name} badge={product.badge} bonusPoints={product.bonusPoints} compact />
              {showCultureBadge && <div className={styles.galleryCulture}><ProductCultureBadge cultureMode={product.cultureMode!} className="text-xs md:text-sm"/></div>}
            </div>
            <section aria-label="Profil du produit" data-product-profile-details className={styles.editorialProfile}>
              <h2 className={styles.editorialProfileTitle}>Le profil</h2>
              {profile.preview ? <p className={styles.profilePreview}>{profile.preview}</p> : <p className={styles.profilePreview}>Description de cette référence non renseignée.</p>}
              {profile.expanded && <details className={styles.profileDisclosure}><summary>Lire la description complète</summary><p>{product.description}</p></details>}
            </section>
          </div>
          <div className={styles.editorialDetails}>
            <ProductAromas product={product} />
            <ProductDetailAnalysis product={product} editorial />
            {producer && <Link href={`/boutique?selection=all&producteur=${encodeURIComponent(producer.id)}#producteurs`} aria-label={`Portrait de ${brandName}`} className={styles.editorialProducer}>
              {producer.image && <div className={styles.producerPhoto}><Image src={producer.image} alt="" fill sizes="56px" /></div>}
              <div><p className={styles.eyebrow}>{product.category === "fleurs" && isOwnProduct(product) ? "Référence maison" : "Le producteur"}</p><strong>{brandName}</strong>{(producer.location || producer.department || producer.region) && <small>{producer.location || producer.department || producer.region}</small>}</div><span aria-hidden="true">›</span>
            </Link>}
            {product.category === "fleurs" && <p className={styles.attribution}>Vendue par Les Chanvriers Bretons et expédiée de Bretagne.</p>}
            {tastingSummary ? <ProductTastingBadge summary={tastingSummary} /> : null}
            {!product.variantOptions?.length && <div className={styles.pricePanel}>
              <span className={styles.price}>{formatPrice(product.price)}{formatLabel}</span>
              {typeof product.originalPrice === "number" && product.originalPrice > product.price && <span className="text-lg font-bold text-charcoal line-through">{formatPrice(product.originalPrice)}{formatLabel}</span>}
              {hasActiveProductPromo(product) && <span className="border-2 border-ink bg-yellow px-2 py-1 text-xs font-black uppercase text-ink">-{product.promoPercent}%</span>}
            </div>}
            <ProductDetailActions product={product} lowStockThresholdGrams={lowStockThresholdGrams} shippingConfig={getShippingPricingConfig()} showDeliverySummary={product.category === "fleurs"} editorial />
            <div className={styles.backLinks}>
              {origin && <p className="w-full text-sm font-semibold">{[shopOriginLabel(origin), originProducerName].filter(Boolean).join(" · ")}</p>}
              <Link data-ui-commerce="secondary" data-ui-shape="control" href={origin ? shopResultsHref(origin) : `/boutique/${categorySlug}`} scroll={origin ? false : undefined} className="btn-cartoon btn-secondary inline-flex min-h-11 items-center px-4 text-xs">{origin ? "← Retour aux résultats" : `Voir les ${getCatalogCategoryBySlug(categorySlug)?.sentenceLabel ?? "produits de la catégorie"}`}</Link>
              <Link data-ui-commerce="secondary" data-ui-shape="control" href="/boutique" className="btn-cartoon btn-secondary inline-flex min-h-11 items-center px-4 text-xs">Accueil du Marché</Link>
            </div>
          </div>
        </article>

        <nav aria-label="Conseils avant de choisir" className="mt-6 flex flex-wrap gap-4 text-sm font-bold text-ink">
          <Link href="/cbd-pas-cher" className="underline underline-offset-4">Comparer les prix du CBD</Link>
          <Link href="/cbd-naturel" className="underline underline-offset-4">Comprendre l’origine et la composition</Link>
          {product.category === "fleurs" && (
            <Link href="/cbd-breton" className="underline underline-offset-4">Vérifier l’origine bretonne d’une fleur</Link>
          )}
        </nav>

        {tastingSummary ? (
          <ProductTastingSection
            key={tastingSummary.entry.id}
            summary={tastingSummary}
            showArenaLink={isProductTastingNotebookLinkEnabled()}
          />
        ) : null}

        {/* Prev / Next same-category navigation */}
        {totalInCategory > 1 && (
          <nav data-ui-commerce="gold" data-ui-shape="panel" className={styles.pager} aria-label="Autres produits de la même catégorie">
            {prevHref ? (
              <ShopProductLink data-ui-commerce="secondary" data-ui-shape="control"
                href={prevHref} origin={origin ?? undefined}
                className="btn-cartoon btn-secondary inline-flex h-10 items-center gap-2 px-4 text-xs"
                title={prevProduct!.name}
              >
                ‹ Précédent
              </ShopProductLink>
            ) : (
              <span />
            )}
            <span className={styles.pagerCount}>
              {currentIndex + 1} / {totalInCategory} — même catégorie
            </span>
            {nextHref ? (
              <ShopProductLink data-ui-commerce="secondary" data-ui-shape="control"
                href={nextHref} origin={origin ?? undefined}
                className="btn-cartoon btn-secondary inline-flex h-10 items-center gap-2 px-4 text-xs"
                title={nextProduct!.name}
              >
                Suivant ›
              </ShopProductLink>
            ) : (
              <span />
            )}
          </nav>
        )}
      </div>
    </section>
  );
}
