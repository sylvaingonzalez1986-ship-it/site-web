import { BoutiquePageClient } from "@/components/boutique/BoutiquePageClient";
import { dedupeProducts } from "@/lib/product-dedup";
import Link from "@/components/navigation/NavigationLink";
import { getActiveCatalogCategories } from "@/lib/catalog-categories";
import { BreadcrumbJsonLd, CollectionPageJsonLd } from "@/components/JsonLd";
import { getShippingPricingConfig } from "@/lib/shipping";
import { getSiteUrl } from "@/lib/site-url";
import { getOwnProducer, isOwnProduct } from "@/lib/own-producer";
import { readPublicStoreByBackend } from "@/lib/data-backend";
import {
  isPrintfulProduct,
  computeNeighborProducerIds,
} from "@/lib/boutique-helpers";
import { getProductCardTastingSummaries } from "@/lib/product-card-tasting-backend";
import { getMarketShelfProducts } from "@/lib/market-shelf";
import { getCurrentProductRotationDay } from "@/lib/product-rotation-server";
import { shopSearchParams } from "@/lib/shop-origin";
import { isContestNotebookEnabledServer } from "@/lib/contest-notebook-access";

export default async function BoutiquePage({ searchParams }: PageProps<"/boutique">) {
  const [store, rotationDay, query] = await Promise.all([
    readPublicStoreByBackend(),
    getCurrentProductRotationDay(),
    searchParams,
  ]);
  const boutique = store.content.boutique;
  // Keep the four CMS picks in editorial order, independent of filters or rotation.
  const featuredIds = new Set(store.products.filter(p => p.featuredInPopup).slice(0, 4).map(p => p.id));
  const uniqueProducts = dedupeProducts(store.products).map(product =>
    product.featuredInPopup && !featuredIds.has(product.id) ? { ...product, featuredInPopup: false } : product,
  );
  const tastingSummariesByProductId = await getProductCardTastingSummaries(
    uniqueProducts.map((product) => product.id),
  );
  const ownProducer = getOwnProducer(boutique);

  const ownProducts = uniqueProducts.filter(
    (p) => isOwnProduct(p) && !isPrintfulProduct(p),
  );
  const partnerProducts = uniqueProducts.filter(
    (p) => !isOwnProduct(p) && !isPrintfulProduct(p),
  );
  const neighborProducerIds = computeNeighborProducerIds(store.producers);
  const voisinProducts = partnerProducts.filter(
    (p) => p.producerId && neighborProducerIds.has(p.producerId),
  );
  const copainsProducts = partnerProducts.filter(
    (p) => p.producerId && !neighborProducerIds.has(p.producerId),
  );
  const globalAccessoriesProducts = uniqueProducts.filter(
    (p) => p.category === "accessoires",
  );
  const visibleBoutiqueSections = store.sections.boutique.filter((s) => s.visible);
  const hasProductsSection = visibleBoutiqueSections.some((section) => section.type === "products");
  const boutiqueSections = visibleBoutiqueSections.map((section) =>
    section.type === "copains" && !hasProductsSection
      ? { ...section, type: "products" as const }
      : section,
  );

  return (
    <>
    <BreadcrumbJsonLd items={[
      { name: "Accueil", url: getSiteUrl() },
      { name: "Boutique CBD", url: `${getSiteUrl()}/boutique` },
    ]} />
    {/* Client filters change the grid via history. Keep its JSON-LD independent of that transient list. */}
    <CollectionPageJsonLd name="Boutique CBD" description="Production bretonne et producteurs partenaires : catégories et références du catalogue." url={`${getSiteUrl()}/boutique`} />
    <BoutiquePageClient
      initialSearch={shopSearchParams({
        selection: query.selection, categorie: query.categorie, culture: query.culture,
        region: query.region, ferme: query.ferme, producteur: query.producteur, filtres: query.filtres, tri: query.tri,
      }).toString()}
      shippingConfig={getShippingPricingConfig()}
      rotationDay={rotationDay}
      weeklyShelfProducts={getMarketShelfProducts(store.products, boutique.marketShelf, rotationDay)}
      boutique={boutique}
      producers={store.producers}
      ownProducer={ownProducer}
      ownProducts={ownProducts}
      partnerProducts={partnerProducts}
      voisinProducts={voisinProducts}
      copainsProducts={copainsProducts}
      globalAccessoriesProducts={globalAccessoriesProducts}
      boutiqueSections={boutiqueSections}
      showTastingInvite={isContestNotebookEnabledServer()}
      tastingSummariesByProductId={tastingSummariesByProductId}
    />
    <section className="section-band bg-cream" aria-labelledby="catalogue-navigation-title">
      <div className="retro-container">
        <h2 id="catalogue-navigation-title" className="font-display text-3xl text-ink">Explorer le catalogue CBD</h2>
        <p className="mt-3 max-w-3xl text-charcoal">Retrouvez toutes les références par catégorie, puis comparez les prix, les formats et les informations de chaque producteur.</p>
        <nav aria-label="Catégories du catalogue" className="mt-5 flex flex-wrap gap-3">
          {getActiveCatalogCategories(uniqueProducts).map(category => <Link key={category.slug} href={`/boutique/${category.slug}`} className="btn-cartoon btn-secondary px-5 py-3 text-sm">{category.label}</Link>)}
        </nav>
        <nav aria-label="Guides pour choisir votre CBD" className="mt-6 flex flex-wrap gap-5 text-sm font-bold text-ink">
          <Link href="/cbd-pas-cher" className="underline underline-offset-4">CBD pas cher : comparer les prix</Link>
          <Link href="/cbd-naturel" className="underline underline-offset-4">CBD naturel : origine et composition</Link>
        </nav>
      </div>
    </section>
    </>
  );
}
