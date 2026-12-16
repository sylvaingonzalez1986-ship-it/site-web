"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "@/components/navigation/NavigationLink";
import { useSearchParams } from "next/navigation";
import { Fragment, useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { CategoryFilter } from "@/components/CategoryFilter";
import { CustomSection } from "@/components/CustomSection";
import { ProductCard, type ShopCardOrigin } from "@/components/ProductCard";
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
import { mergeUniqueProductsById, shopProductsShortcutLabel } from "@/lib/boutique-helpers";
import { buildRegionCatalogue } from "@/lib/region-catalogue";
import { rotateProductsForDay } from "@/lib/product-rotation";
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
  rotationDay: number;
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
  rotationDay,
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
  const setShowcaseMode = (value: ShopMarketSelection) => changeShopUrl({ selection: value, region: null, producteur: null, filtres: value === "regions" ? null : search.get("filtres") });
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
  const listOrigin: ShopCardOrigin = { surface: "market", selection: showcaseMode, categorie: effectiveFilter, culture: effectiveCultureFilter, filtersOpen, priceSort };

  const displayedProducts = sortShopProductsByPrice(
    getDisplayedProducts(modeProducts, globalAccessoriesProducts, effectiveFilter, effectiveCultureFilter, showcaseMode, rotationDay),
    priceSort,
  );

  const producersById = useMemo(
    () => new Map(producers.map((producer) => [producer.id, producer])),
    [producers],
  );

  const resultCount = displayedProducts.length;
  const regionalProductCount = regionCatalogue?.selectedProducts.length ?? 0;
  const shortcutLabel = selectedRegion
    ? regionalProductCount > 0 ? shopProductsShortcutLabel(regionalProductCount) : "Voir la région"
    : showcaseMode === "regions" ? "Voir la carte des producteurs" : shopProductsShortcutLabel(resultCount);
  const hasResultsSection = boutiqueSections.some(section => section.type === "products");
  const resultLabel = effectiveFilter === "all" ? null : effectiveFilter === "promos" ? "Promotions" : categoryLabels[effectiveFilter];
  const sortLabel = priceSort === "prix-croissant" ? "Prix croissant" : priceSort === "prix-decroissant" ? "Prix décroissant" : null;
  const filterLabels = [resultLabel, effectiveCultureFilter !== "all" ? PRODUCT_CULTURE_LABELS[effectiveCultureFilter] : null, sortLabel].filter(Boolean);
  const resultsHeading = (
    <div className={styles.catalogueHeading}>
      <h2 id="boutique-resultats" tabIndex={-1}>{RESULTS_TITLE[showcaseMode]}</h2>
      {showcaseMode !== "regions" && (
        <span aria-live="polite" aria-atomic="true">
          {resultLabel && `${resultLabel} · `}{resultCount} produit{resultCount > 1 ? "s" : ""}
        </span>
      )}
    </div>
  );

  const renderBoutiqueSection = (section: BoutiqueSection, index: number) => {
    const spacingClass = index === 0 ? "" : "mt-8";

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
              <p className={styles.heroDescription}>
                {boutique.description.trim() || "Notre chanvre breton et les récoltes de producteurs français. Prix juste dès 1 g pour les fleurs."}
              </p>
              <Link href="/cbd-breton" className={styles.originGuide}>Notre chanvre cultivé en Bretagne</Link>
            </div>
            <div className={styles.heroCharacter}>
              <Image src="/mascots/boutique-market.png" alt="" fill
                sizes="(max-width: 639px) 25vw, (max-width: 1180px) 28vw, 320px" />
            </div>
            <div className={styles.heroCatalogue}>
              <div className={styles.navigation} role="group" aria-label="Origine des produits">
                {marketTabs.map(({ mode, label, tutorial }) => (
                  <button key={mode} type="button" data-ui-commerce="shop-tab" data-ui-shape="control"
                    data-tutorial={tutorial} aria-pressed={showcaseMode === mode} className={styles.shopTab}
                    disabled={(mode === "neighbors" && !voisinProducts.length) || (mode === "copains" && !copainsProducts.length)}
                    onClick={() => setShowcaseMode(mode)}
                  >{label}</button>
                ))}
              </div>
              <div className={styles.tools}>
                {!isRegionMode && (
                  <button type="button" className={styles.filterToggle}
                    aria-expanded={filtersOpen} aria-controls="market-filters"
                    onClick={() => changeShopUrl({ filtres: filtersOpen ? null : "ouverts" })}
                  >
                    <span aria-hidden="true">{filtersOpen ? "▾" : "▸"}</span> Filtres{filterLabels.length > 0 && ` · ${filterLabels.join(" · ")}`}
                  </button>
                )}
                {hasResultsSection && (
                  <div className={styles.resultsAction}>
                    {showcaseMode === "regions" || resultCount > 0 ? (
                      <>
                        <button type="button" onClick={() => {
                          if (!selectedRegion || !focusShopResults(REGION_RESULTS_ID)) goToResults();
                        }} aria-controls={selectedRegion ? REGION_RESULTS_ID : "boutique-resultats"} className={styles.resultsButton}>
                          {shortcutLabel}
                        </button>
                        {selectedRegion && regionalProductCount === 0 && <p role="status">Aucun produit dans cette région actuellement.</p>}
                      </>
                    ) : (
                      <p role="status">Aucun produit pour cette sélection.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
            {!isRegionMode && (
              <div id="market-filters" className={styles.filters} hidden={!filtersOpen}>
                <ShopPriceSortControl value={priceSort} />
                {availableFilters.length > 1 && <fieldset className={styles.filterGroup}>
                  <legend>Catégorie</legend>
                  <CategoryFilter selected={effectiveFilter} filters={availableFilters} onChange={setFilter} />
                </fieldset>}
                {showCultureFilter && <fieldset className={styles.filterGroup}>
                  <legend>Type de culture</legend>
                  <div className={styles.cultureOptions}>
                    {CULTURE_FILTERS.map((culture) => (
                      <button key={culture} type="button" data-ui-commerce="shop-filter" data-ui-shape="control"
                        aria-pressed={effectiveCultureFilter === culture} onClick={() => setCultureFilter(culture)}>
                        {culture === "all" ? "Toutes les cultures" : PRODUCT_CULTURE_LABELS[culture]}
                      </button>
                    ))}
                  </div>
                </fieldset>}
              </div>
            )}
          </header>
        );
      case "products": {
        if (regionCatalogue) {
          return (
            <div key={section.id} id="producteurs" className={spacingClass}>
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
        const modeProductIds = new Set(modeProducts.map(product => product.id));
        const productsForPortraits = displayedProducts.filter(product => modeProductIds.has(product.id));
        return (
          <div key={section.id} className={spacingClass}>
            {resultsHeading}
            <div data-shop-list-view="market" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 xl:grid-cols-4">
              {displayedProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  compactMarket
                  product={product}
                  origin={listOrigin}
                  producer={resolveProductProducer(product, producersById, ownProducer)}
                  addButtonLabel={boutique.addButtonLabel}
                  lowStockThresholdGrams={boutique.lowStockThresholdGrams}
                  imagePriority={index === 0}
                  tastingSummary={tastingSummariesByProductId[product.id]}
                />
              ))}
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

  const headingIndex = boutiqueSections.findIndex(section => section.type === "header");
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
        {headingIndex === -1 ? tastingInvite : null}
        {boutiqueSections.map((section, index) => (
          <Fragment key={section.id}>
            {renderBoutiqueSection(section, index)}
            {index === headingIndex ? tastingInvite : null}
          </Fragment>
        ))}
      </div>
    </section>
  );
}
