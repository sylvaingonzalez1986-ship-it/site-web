"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "@/components/navigation/NavigationLink";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { CategoryFilter } from "@/components/CategoryFilter";
import { CustomSection } from "@/components/CustomSection";
import { ProductCard, type ShopCardOrigin } from "@/components/ProductCard";
import { MarketShelf } from "@/components/boutique/MarketShelf";
import { getMarketShelfProducer } from "@/lib/market-shelf";
import { MarketShipping } from "@/components/boutique/MarketShipping";
import { ProducerBar } from "@/components/boutique/ProducerBar";
import { ShopPriceSortControl } from "@/components/boutique/ShopPriceSortControl";
import { focusShopResults, REGION_RESULTS_ID, ShopResultsRestore } from "@/components/boutique/ShopResultsRestore";
import { FRENCH_REGIONS } from "@/data/france-geo";
import {
  categoryLabels,
  isProductCultureModeEligible,
  PRODUCT_CULTURE_LABELS,
  type Product,
  type ProductCategory,
  type ProductCultureType,
} from "@/data/products";
import { resolveProductProducer } from "@/lib/own-producer";
import { hasActiveProductPromo } from "@/lib/product-promo";
import { isProductInStock } from "@/lib/product-stock";
import { isPrintfulProduct, mergeUniqueProductsById, shopProductsShortcutLabel } from "@/lib/boutique-helpers";
import { buildRegionCatalogue } from "@/lib/region-catalogue";
import { rotateProductsForDay } from "@/lib/product-rotation";
import type { ShippingPricingConfig } from "@/lib/shipping";
import { changeShopUrl } from "@/lib/shop-panel-history";
import { getShopMarketSelection, getShopPriceSort, type ShopMarketSelection } from "@/lib/shop-origin";
import { sortShopProductsByPrice } from "@/lib/shop-price-sort";
import type { BoutiqueSection, Producer, PublicStoreResponse } from "@/types/store";
import type { PublicContestProductTastingSummary } from "@/lib/contest-public-api";
import { ContestNotebookCoverPreview } from "@/components/contest/ContestNotebookCoverFace";
import styles from "./BoutiquePageClient.module.css";

const RegionProducerShowcase = dynamic(
  () => import("@/components/boutique/RegionProducerShowcase").then((mod) => mod.RegionProducerShowcase),
  { ssr: false },
);

type Filter = "all" | "promos" | ProductCategory;
type CultureFilter = "all" | ProductCultureType;
const CULTURE_FILTERS: CultureFilter[] = ["all", "outdoor", "greenhouse", "indoor"];
const marketTabs: { mode: ShopMarketSelection; label: string; tutorial?: string }[] = [
  { mode: "all", label: "Tout le Marché", tutorial: "tab-tout-le-marche" },
  { mode: "products", label: "Nos produits", tutorial: "tab-mes-produits" },
  { mode: "neighbors", label: "Mes voisins", tutorial: "tab-mes-voisins" },
  { mode: "copains", label: "Les copains", tutorial: "tab-les-copains" },
  { mode: "regions", label: "Par région" },
];
const RESULTS_TITLE: Record<ShopMarketSelection, string> = {
  all: "Tous les produits",
  products: "Produits maison",
  neighbors: "Produits des voisins",
  copains: "Produits des copains",
  regions: "Produits par région",
};

function goToResults() {
  const heading = document.getElementById("boutique-resultats");
  heading?.scrollIntoView({ block: "start" });
  heading?.focus({ preventScroll: true });
}

function readCatalogFilters(params: Pick<URLSearchParams, "get">): { filter: Filter; cultureFilter: CultureFilter; showcaseMode: ShopMarketSelection } {
  const requestedFilter = params.get("categorie") ?? "all";
  const requestedCulture = params.get("culture") as CultureFilter;
  return {
    filter: (requestedFilter === "promos" || Object.hasOwn(categoryLabels, requestedFilter) ? requestedFilter : "all") as Filter,
    cultureFilter: CULTURE_FILTERS.includes(requestedCulture) ? requestedCulture : "all",
    showcaseMode: getShopMarketSelection(params),
  };
}

function getDisplayedProducts(products: Product[], accessories: Product[], filter: Filter, culture: CultureFilter, mode: ShopMarketSelection, day: number) {
  let selection = products;
  if (filter === "accessoires") {
    selection = accessories;
  } else if (filter === "promos") {
    selection = mergeUniqueProductsById([...products, ...accessories]).filter(product => hasActiveProductPromo(product));
  } else if (filter !== "all") {
    selection = products.filter(product => product.category === filter);
  }
  if (culture !== "all") {
    selection = selection.filter(product => isProductCultureModeEligible(product.category) && product.cultureMode === culture);
  }
  const scope = filter === "accessoires" ? "boutique:accessoires" : `boutique:${mode}:${filter}`;
  return rotateProductsForDay(selection, day, scope, { ownProductsFirst: true });
}

type BoutiquePageClientProps = {
  initialSearch: string;
  shippingConfig: ShippingPricingConfig;
  rotationDay: number;
  weeklyShelfProducts?: Product[];
  boutique: PublicStoreResponse["content"]["boutique"];
  producers: Producer[];
  ownProducer: Producer;
  ownProducts: Product[];
  partnerProducts: Product[];
  voisinProducts: Product[];
  copainsProducts: Product[];
  globalAccessoriesProducts: Product[];
  boutiqueSections: BoutiqueSection[];
  showTastingInvite?: boolean;
  tastingSummariesByProductId: Record<string, PublicContestProductTastingSummary>;
};

export function BoutiquePageClient({
  initialSearch,
  shippingConfig,
  rotationDay,
  weeklyShelfProducts = [],
  boutique,
  producers,
  ownProducer,
  ownProducts,
  partnerProducts,
  voisinProducts,
  copainsProducts,
  globalAccessoriesProducts,
  boutiqueSections,
  showTastingInvite = false,
  tastingSummariesByProductId = {},
}: BoutiquePageClientProps) {
  const search = useSearchParams() ?? new URLSearchParams(initialSearch);
  const { filter, cultureFilter, showcaseMode } = readCatalogFilters(search);
  const filtersOpen = search.get("filtres") === "ouverts";
  const priceSort = getShopPriceSort(search.get("tri"));
  const setFilter = (value: Filter) => changeShopUrl({ categorie: value === "all" ? null : value, producteur: null });
  const setCultureFilter = (value: CultureFilter) => changeShopUrl({ culture: value === "all" ? null : value, producteur: null });
  const setShowcaseMode = (value: ShopMarketSelection) => changeShopUrl({ selection: value, region: null, producteur: null, ferme: null, filtres: value === "regions" ? null : search.get("filtres") });
  const selectedProducerId = search.get("producteur");
  const isRegionMode = showcaseMode === "regions";
  const selectedRegion = isRegionMode ? FRENCH_REGIONS.find(region => region === search.get("region")) ?? null : null;
  const setProducer = (producerId: string | null) => changeShopUrl(
    { producteur: producerId },
    producerId ? selectedProducerId ? "switch" : "open" : "close",
  );
  const regionCatalogue = isRegionMode
    ? buildRegionCatalogue(selectedRegion, producers, partnerProducts, ownProducer, ownProducts, rotationDay, priceSort)
    : null;

  const allProducts = useMemo(() => mergeUniqueProductsById([
    ...ownProducts, ...partnerProducts, ...globalAccessoriesProducts,
  ]), [ownProducts, partnerProducts, globalAccessoriesProducts]);
  const modeProducts = { all: allProducts, products: ownProducts, neighbors: voisinProducts, copains: copainsProducts, regions: ownProducts }[showcaseMode];

  const availableFilters = useMemo(() => {
    const categoryOrder = Object.keys(categoryLabels) as ProductCategory[];
    const modeCategoryCounts = new Map<ProductCategory, number>();

    for (const product of modeProducts) {
      if (product.category === "accessoires") {
        continue;
      }
      modeCategoryCounts.set(product.category, (modeCategoryCounts.get(product.category) ?? 0) + 1);
    }

    const filters: Filter[] = [];
    const hasPromos = mergeUniqueProductsById([...modeProducts, ...globalAccessoriesProducts]).some((product) =>
      hasActiveProductPromo(product),
    );
    const hasModeProducts = modeProducts.length > 0;

    if (hasModeProducts) {
      filters.push("all");
    }

    if (hasPromos) {
      filters.push("promos");
    }

    for (const category of categoryOrder) {
      if (category === "accessoires") {
        continue;
      }
      if ((modeCategoryCounts.get(category) ?? 0) > 0) {
        filters.push(category);
      }
    }

    if (globalAccessoriesProducts.length > 0) {
      filters.push("accessoires");
    }

    return filters;
  }, [globalAccessoriesProducts, modeProducts]);

  const effectiveFilter: Filter = availableFilters.includes(filter) ? filter : "all";
  const showCultureFilter =
    effectiveFilter === "all" ||
    effectiveFilter === "promos" ||
    isProductCultureModeEligible(effectiveFilter);
  const effectiveCultureFilter = showCultureFilter ? cultureFilter : "all";
  const sortedProducts = sortShopProductsByPrice(
    getDisplayedProducts(modeProducts, globalAccessoriesProducts, effectiveFilter, effectiveCultureFilter, showcaseMode, rotationDay),
    priceSort,
  );

  const producersById = useMemo(
    () => new Map(producers.map((producer) => [producer.id, producer])),
    [producers],
  );

  // Keep the farm available when a second filter yields no results.
  const modeProductIds = new Set(modeProducts.filter(p => !isPrintfulProduct(p)).map(p => p.id));
  const farmIds = new Set(modeProducts.filter(p => modeProductIds.has(p.id))
    .map(p => resolveProductProducer(p, producersById, ownProducer)?.id));
  const farms = [ownProducer, ...producers.filter(p => p.id !== ownProducer.id)].filter(p => farmIds.has(p.id));
  const farm = !isRegionMode ? farms.find(p => p.id === search.get("ferme")) : undefined;
  const displayedProducts = farm
    ? sortedProducts.filter(p => modeProductIds.has(p.id) && resolveProductProducer(p, producersById, ownProducer)?.id === farm.id)
    : sortedProducts;
  const listOrigin: ShopCardOrigin = {
    surface: "market", selection: showcaseMode, categorie: effectiveFilter,
    culture: effectiveCultureFilter, filtersOpen, priceSort, farm: farm?.id,
  };
  const resetFilters = () => changeShopUrl({
    selection: "all", culture: null, categorie: null, region: null, producteur: null, ferme: null, tri: null, filtres: null,
  });
  const resultCount = displayedProducts.length;
  const stockCount = displayedProducts.filter(isProductInStock).length;
  const flowersOnly = resultCount > 0 && displayedProducts.every(product => product.category === "fleurs");
  const regionalProductCount = regionCatalogue?.selectedProducts.length ?? 0;
  const shortcutLabel = selectedRegion
    ? regionalProductCount > 0 ? shopProductsShortcutLabel(regionalProductCount) : "Voir la région"
    : showcaseMode === "regions" ? "Voir la carte des producteurs" : shopProductsShortcutLabel(resultCount);
  const hasResultsSection = boutiqueSections.some(section => section.type === "products");
  const resultLabel = effectiveFilter === "all" ? null : effectiveFilter === "promos" ? "Promotions" : categoryLabels[effectiveFilter];
  const filtered = Boolean(farm || resultLabel || showcaseMode !== "all" || effectiveCultureFilter !== "all" || priceSort);
  const title = showcaseMode === "all" ? resultLabel ?? (flowersOnly ? "Les fleurs" : RESULTS_TITLE.all) : RESULTS_TITLE[showcaseMode];
  // The storefront's original grid, filters, daily order, and return anchors stay untouched.
  const shelfProducts = !filtered && !filtersOpen && !selectedProducerId ? weeklyShelfProducts : [];
  const shelfProducer = getMarketShelfProducer(boutique.marketShelf, allProducts, shelfProducts, producers, ownProducer);
  const originControls = (
    <div className={styles.navigation} role="group" aria-label="Origine des produits">
      {marketTabs.map(({ mode, label, tutorial }) => (
        <button key={mode} type="button" data-ui-commerce="shop-tab" data-ui-shape="control"
          data-tutorial={tutorial} aria-pressed={showcaseMode === mode} className={styles.shopTab}
          disabled={(mode === "neighbors" && !voisinProducts.length) || (mode === "copains" && !copainsProducts.length)}
          onClick={() => setShowcaseMode(mode)}
        >{label}</button>
      ))}
    </div>
  );
  const resultsHeading = (
    <div className={styles.catalogueHeading}>
      <h2 id="boutique-resultats" tabIndex={-1}>{title}</h2>
      {showcaseMode !== "regions" && (
        <span aria-live="polite" aria-atomic="true">
          {stockCount} en stock sur {resultCount}
        </span>
      )}
    </div>
  );

  const renderBoutiqueSection = (section: BoutiqueSection, index: number) => {
    const spacingClass = index === 0 ? "" : section.type === "products" ? styles.results : "mt-8";

    switch (section.type) {
      case "header":
        return (
          <header
            key={section.id}
            data-boutique-hero
            className={`${spacingClass} ${styles.hero}`}
          >
            <div className={styles.heroIntro}>
              <h1 className={styles.heroTitle}>LE MARCHÉ</h1>
              <p className={styles.heroDescription}>Direct producteurs · Fleurs dès 1 g</p>
            </div>
            <div className={styles.heroCharacter}>
              <Image src="/mascots/boutique-market.png" alt="" fill sizes="(max-width: 639px) 16vw, 128px" />
            </div>
            <div className={styles.heroCatalogue}>
              {isRegionMode ? originControls : (
                <>
                  {showCultureFilter && (
                    <div className={styles.cultureOptions} role="group" aria-label="Type de culture">
                      {CULTURE_FILTERS.map(culture => (
                        <button key={culture} type="button" data-ui-commerce="shop-filter" data-ui-shape="control"
                          aria-pressed={effectiveCultureFilter === culture} onClick={() => setCultureFilter(culture)}>
                          {culture === "all" ? "Tout" : PRODUCT_CULTURE_LABELS[culture]}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className={styles.tools}>
                    <button type="button" className={styles.filterToggle}
                      aria-expanded={filtersOpen} aria-controls="market-filters"
                      onClick={() => changeShopUrl({ filtres: filtersOpen ? null : "ouverts" })}>
                      <span aria-hidden="true">{filtersOpen ? "▾" : "▸"}</span> Filtres
                    </button>
                    {farms.length > 0 && (
                      <label className={styles.quickSelect}>
                        <span aria-hidden="true">Par producteur <ChevronDown size={14} /></span>
                        <select aria-label="Filtrer par producteur" value={farm?.id ?? ""}
                          onChange={event => changeShopUrl({ ferme: event.currentTarget.value || null, producteur: null })}>
                          <option value="">Tous les producteurs</option>
                          {farms.map(producer => {
                            const place = producer.department || producer.region || producer.location;
                            return <option key={producer.id} value={producer.id}>{producer.name.trim()}{place && ` · ${place}`}</option>;
                          })}
                        </select>
                      </label>
                    )}
                    <ShopPriceSortControl value={priceSort} compactClassName={styles.quickSelect} />
                  </div>
                  {filtered && (
                    <div className={styles.active}>
                      <span>{[farm?.name, showcaseMode !== "all" && RESULTS_TITLE[showcaseMode], resultLabel,
                        effectiveCultureFilter !== "all" && PRODUCT_CULTURE_LABELS[effectiveCultureFilter],
                        priceSort && (priceSort === "prix-croissant" ? "Prix croissant" : "Prix décroissant")].filter(Boolean).join(" · ")}</span>
                      <button type="button" onClick={resetFilters}>Tout effacer</button>
                    </div>
                  )}
                  <div id="market-filters" className={styles.filters} hidden={!filtersOpen}>
                    {originControls}
                    {availableFilters.length > 1 && <fieldset className={styles.filterGroup}>
                      <legend>Catégorie</legend>
                      <CategoryFilter selected={effectiveFilter} filters={availableFilters} onChange={setFilter} />
                    </fieldset>}
                  </div>
                </>
              )}
              {hasResultsSection && (isRegionMode || filtersOpen) && (
                <div className={styles.resultsAction}>
                  {isRegionMode || resultCount > 0 ? (
                    <>
                      <button type="button" onClick={() => {
                        if (!selectedRegion || !focusShopResults(REGION_RESULTS_ID)) goToResults();
                      }} aria-controls={selectedRegion ? REGION_RESULTS_ID : "boutique-resultats"} className={styles.resultsButton}>
                        {shortcutLabel}
                      </button>
                      {selectedRegion && regionalProductCount === 0 && <p role="status">Aucun produit dans cette région actuellement.</p>}
                    </>
                  ) : <p role="status">Aucun produit pour cette sélection.</p>}
                </div>
              )}
            </div>
          </header>
        );
      case "products": {
        if (regionCatalogue) {
          return (
            <div key={section.id} id="producteurs" className={spacingClass}>
              <MarketShipping config={shippingConfig} />
              {resultsHeading}
              <RegionProducerShowcase
                originFilters={{ categorie: filter, culture: cultureFilter, priceSort }}
                selectedRegion={selectedRegion}
                selectedProducerId={selectedProducerId}
                onSelectProducer={setProducer}
                catalogue={regionCatalogue}
                ownProducer={ownProducer}
                addButtonLabel={boutique.addButtonLabel}
                lowStockThresholdGrams={boutique.lowStockThresholdGrams}
                producerPartnerLabel={boutique.producerPartnerLabel}
                producerWebsiteLabel={boutique.producerWebsiteLabel}
                tastingSummariesByProductId={tastingSummariesByProductId}
              />
            </div>
          );
        }

        // Accessories and promotions can span the whole shop. A portrait must
        // still belong to the producer group selected in this URL.
        const productsForPortraits = displayedProducts.filter(product => modeProductIds.has(product.id));
        return (
          <div key={section.id} className={spacingClass}>
            {stockCount > 0 && <MarketShipping config={shippingConfig} />}
            {shelfProducts.length > 0 && <MarketShelf products={shelfProducts} producers={producers} producer={shelfProducer} onShowProducer={setProducer} />}
            {resultsHeading}
            <div data-shop-list-view="market" className={`${styles.grid} grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 xl:grid-cols-4`}>
              {displayedProducts.map((product, index) => {
                const producer = resolveProductProducer(product, producersById, ownProducer);
                return (
                  <ProductCard
                    key={product.id}
                    compactMarket
                    product={product}
                    origin={listOrigin}
                    producer={producer}
                    onShowProducer={producer && modeProductIds.has(product.id) ? () => setProducer(producer.id) : undefined}
                    addButtonLabel={boutique.addButtonLabel}
                    lowStockThresholdGrams={boutique.lowStockThresholdGrams}
                    imagePriority={index === 0}
                    tastingSummary={tastingSummariesByProductId[product.id]}
                  />
                );
              })}
            </div>
            {productsForPortraits.length > 0 && (
              <ProducerBar
                origin={listOrigin}
                selectedProducerId={selectedProducerId}
                onSelectProducer={setProducer}
                rotationDay={rotationDay}
                ownProducer={ownProducer}
                producers={producers}
                products={productsForPortraits}
                addButtonLabel={boutique.addButtonLabel}
                lowStockThresholdGrams={boutique.lowStockThresholdGrams}
                producerPartnerLabel={boutique.producerPartnerLabel}
                ownProducerLabel={boutique.ownProducerLabel}
                producerWebsiteLabel={boutique.producerWebsiteLabel}
                tastingSummariesByProductId={tastingSummariesByProductId}
              />
            )}
            {displayedProducts.length === 0 && (
              <div data-ui-commerce="paper" data-ui-shape="panel" className="cartoon-border mt-6 bg-cream p-6 text-center text-charcoal">
                {effectiveCultureFilter !== "all"
                  ? `Aucun produit en culture ${PRODUCT_CULTURE_LABELS[effectiveCultureFilter]} pour ces filtres.`
                  : effectiveFilter === "promos"
                  ? "Aucune promotion en cours."
                  : showcaseMode === "neighbors"
                    ? "Aucun produit voisin pour ce filtre."
                    : showcaseMode === "copains"
                    ? "Aucun produit partenaire pour ce filtre."
                    : boutique.emptyMessage || "Aucun produit dans cette sélection."}
                {effectiveCultureFilter !== "all" && (
                  <button data-ui-commerce="secondary" data-ui-shape="control"
                    type="button"
                    className="btn-cartoon btn-secondary mx-auto mt-4 block"
                    onClick={() => setCultureFilter("all")}
                  >
                    Voir tous les types de culture
                  </button>
                )}
              </div>
            )}
          </div>
        );
      }
      case "copains":
        return null;
      case "custom":
        return (
          <CustomSection
            key={section.id}
            id={section.id}
            custom={section.custom}
            variant="card"
            className={spacingClass}
          />
        );
      default:
        return null;
    }
  };

  const hasHeader = boutiqueSections.some(section => section.type === "header");
  const tastingInvite = showTastingInvite ? (
    <aside className={styles.tastingInvite} aria-labelledby="market-tasting-title" data-market-tasting-invite>
      <div className={styles.tastingCopy}>
        <p className={styles.tastingLabel}>Le Carnet de dégustation</p>
        <h2 id="market-tasting-title">Vous avez goûté nos fleurs&nbsp;?</h2>
        <p>Connectez-vous au Carnet, puis choisissez une fleur achetée dans « Mes dégustations ».</p>
      </div>
      <div className={styles.tastingArt}><ContestNotebookCoverPreview /></div>
      <Link href="/arene/carnet/regular" className={styles.tastingLink}>
        Noter une fleur <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </aside>
  ) : null;

  return (
    <section data-ui-commerce="shop" className={`section-band paper-grain pt-32 ${styles.page}`}>
      <ShopResultsRestore />
      <div className="retro-container">
        {boutiqueSections.map(renderBoutiqueSection)}
        {hasHeader && (
          <div className={styles.provenance}>
            <p>{boutique.description.trim() || "Notre chanvre breton et les récoltes de producteurs français. Prix juste dès 1 g pour les fleurs."}</p>
            <Link href="/cbd-breton" className={styles.originGuide}>Notre chanvre cultivé en Bretagne</Link>
            <Link href="/analyse-laboratoire-cbd" className={styles.originGuide}>Comprendre les analyses de laboratoire</Link>
          </div>
        )}
        {tastingInvite}
      </div>
    </section>
  );
}
