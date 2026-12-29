import Image from "next/image";
import { WebPageJsonLd } from "@/components/JsonLd";
import { getSiteUrl } from "@/lib/site-url";
import { Suspense } from "react";
import Link from "@/components/navigation/NavigationLink";
import { ArrowDownRight, ArrowRight, Check } from "lucide-react";
import { ContactEmailButton } from "@/components/ContactEmailButton";
import { CustomSection } from "@/components/CustomSection";
import { ProductCard } from "@/components/ProductCard";
import { ShopResultsRestore } from "@/components/boutique/ShopResultsRestore";
import { HomeProductShelf } from "./HomeProductShelf";
import { HomeRewardsSection } from "@/components/home/HomeRewardsSection";
import { CBD_NATUREL_CANONICAL_ANSWER } from "@/lib/cbd-natural-answer";
import { getOwnProducer, resolveProductProducer } from "@/lib/own-producer";
import { isRenderableImageSource } from "@/lib/image-source";
import { getMarketShelfProducts, normalizeMarketShelf } from "@/lib/market-shelf";
import type { HomeSection, PublicStoreResponse } from "@/types/store";
import styles from "./HomeEditorialExperience.module.css";

type HomeEditorialExperienceProps = {
  initialStore: PublicStoreResponse;
  rotationDay: number;
  gameOpen: boolean;
  seasonPrizesOpen: boolean;
};

function isSectionVisible(sections: HomeSection[], type: string) {
  const section = sections.find((candidate) => candidate.type === type);
  return section?.visible !== false;
}

export function HomeEditorialExperience({ initialStore, rotationDay, gameOpen, seasonPrizesOpen }: HomeEditorialExperienceProps) {
  const { content, products, sections } = initialStore;
  const home = content.home;
  const homeSections = sections.home;
  const showFeaturedProducts = isSectionVisible(homeSections, "products") && normalizeMarketShelf(content.boutique.marketShelf).enabled;
  const featuredProducts = getMarketShelfProducts(products, content.boutique.marketShelf, rotationDay);
  const producerById = new Map(initialStore.producers.map(producer => [producer.id, producer]));
  const ownProducer = getOwnProducer(content.boutique);
  const customSections = homeSections.filter(
    (section): section is Extract<HomeSection, { type: "custom" }> =>
      section.type === "custom" && section.visible,
  );

  const shopLabel = home.heroPrimaryCtaLabel.trim() || "Voir le marché";
  const seasonPhoto = isSectionVisible(homeSections, "hero")
    ? home.seasonGalleryImages.find(isRenderableImageSource)
    : undefined;
  const showPriceGuide = isSectionVisible(homeSections, "legal");


  return (
    <div className={styles.page} data-home-editorial>
      <Suspense fallback={null}>
        <ShopResultsRestore fallbackHeadingId={showFeaturedProducts ? "produits-title" : "accueil-titre"} />
      </Suspense>
      <section className={styles.hero} data-tutorial="home-hero">
        <div className={styles.cover}>
          <Image
            src="/etal-breton.webp"
            alt="Sylvain à l’étal, devant ses cultures de chanvre en Bretagne"
            fill
            sizes="(max-width: 650px) 125vw, 100vw"
            preload
          />
        </div>
        <div className={`retro-container ${styles.heroGrid}`}>
          <div className={styles.heroCopy}>
            <h1 id="accueil-titre" tabIndex={-1} className={styles.heroTitle}>
              En direct des <span>producteurs.</span>
            </h1>
            <p className={styles.heroLead}>Notre récolte bretonne et celles des copains cultivateurs.</p>
            <div className={styles.heroActions}>
              <Link href="/boutique" className={styles.primaryCta} data-ui-shape="control">
                {shopLabel} <ArrowRight aria-hidden="true" />
              </Link>
              <Link href="#ticket-grattage-home" className={styles.heroRewardsLink}>
                Jeux &amp; récompenses <ArrowDownRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {showFeaturedProducts && (
        <section id="products" className={styles.products} aria-labelledby="produits-title">
          <div className="retro-container">
            <HomeProductShelf count={featuredProducts.length} heading={
              <h2 id="produits-title" tabIndex={-1} className={styles.sectionTitle}>
                Sur <span>l’étal.</span>
              </h2>
            }>
              {featuredProducts.length > 0 ? featuredProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  compactMarket
                  producer={resolveProductProducer(product, producerById, ownProducer)}
                  addButtonLabel={home.productsAddButtonLabel.trim() || "Ajouter au panier"}
                  lowStockThresholdGrams={content.boutique.lowStockThresholdGrams}
                  imagePriority={index === 0}
                  origin={{ surface: "home", selection: "featured" }}
                />
              )) : (
                <div className={styles.emptyProducts} data-ui-shape="panel">
                  Les récoltes arrivent bientôt. En attendant, découvre toute notre démarche.
                </div>
              )}
            </HomeProductShelf>
          </div>
        </section>
      )}

      <HomeRewardsSection gameOpen={gameOpen} seasonPrizesOpen={seasonPrizesOpen} />

      <ul className={`retro-container ${styles.heroProofs}`} aria-label="Nos engagements essentiels">
        <li><Check aria-hidden="true" /> Direct producteur</li>
        <li><Check aria-hidden="true" /> Prix juste dès 1 g</li>
        <li><Check aria-hidden="true" /> Analyses disponibles</li>
        <li><Check aria-hidden="true" /> Livraison France</li>
      </ul>

      <section id="notre-philosophie" className={styles.farm} aria-labelledby="philosophie-title">
        <div className={`retro-container ${styles.farmGrid}${seasonPhoto ? "" : ` ${styles.farmNoPhoto}`}`}>
          {seasonPhoto && (
            <figure id="cultures-saison" className={styles.farmPhoto}>
              <Image src={seasonPhoto} alt="Le chanvre dans nos cultures en Bretagne" width={720} height={420}
                sizes="(max-width: 767px) 94vw, 42vw" />
              <figcaption>{home.seasonGalleryTitle.trim() || "En direct de nos cultures"}</figcaption>
            </figure>
          )}
          <div className={styles.farmCopy}>
            <p className={styles.kicker}>Au rythme des saisons</p>
            <h2 id="philosophie-title" className={styles.sectionTitle}>La ferme <span>et les copains.</span></h2>
            <p>On cultive en Bretagne et on choisit les fleurs de producteurs qu&apos;on connaît. Sur chaque fiche, tu peux retrouver le producteur, l&apos;origine et l&apos;analyse lorsqu&apos;elle est publiée.</p>
            <div className={styles.farmLinks}>
              <Link href="/blog" className={styles.textLink} data-ui-shape="control">Lire le Journal <ArrowRight aria-hidden="true" /></Link>
              <Link href="/cbd-breton">Notre chanvre cultivé en Bretagne</Link>
              <Link href="/boutique?selection=regions#producteurs">Rencontrer les producteurs</Link>
            </div>
            <details className={styles.farmGuides}>
              <summary>Comprendre l’origine, les analyses et nos prix</summary>
              <p>{CBD_NATUREL_CANONICAL_ANSWER}</p>
              <div className={styles.guideLinks}>
                <Link href="/cbd-naturel">Vérifier l’origine et le lot</Link>
                {showPriceGuide && <Link id="prix-juste-title" href="/cbd-pas-cher">Comprendre notre prix juste</Link>}
                <Link href="/boutique/fleurs-cbd">Toutes les fleurs CBD</Link>
                <ContactEmailButton label="Parler avec nous" buttonClassName={styles.farmContact} statusClassName={styles.contactStatus} />
              </div>
            </details>
          </div>
        </div>
      </section>

      <WebPageJsonLd
        name="En direct des producteurs."
        description="Notre récolte bretonne et celles des copains cultivateurs."
        url={getSiteUrl()}
        about={["Culture du chanvre en Bretagne", "Producteurs de fleurs de CBD"]}
        producerCards={showFeaturedProducts ? featuredProducts.map(product => ({
          product, producer: resolveProductProducer(product, producerById, ownProducer),
        })) : []}
      />
      {customSections.map((section) => (
        <CustomSection key={section.id} id={section.id} custom={section.custom} variant="band" />
      ))}

    </div>
  );
}
