import Image from "next/image";
import { Suspense } from "react";
import Link from "@/components/navigation/NavigationLink";
import { ArrowDownRight, ArrowRight, Check, Sprout } from "lucide-react";
import { ContactEmailButton } from "@/components/ContactEmailButton";
import { CustomSection } from "@/components/CustomSection";
import { ProductCard } from "@/components/ProductCard";
import { ShopResultsRestore } from "@/components/boutique/ShopResultsRestore";
import { HomeRewardsSection } from "@/components/home/HomeRewardsSection";
import { CBD_NATUREL_CANONICAL_ANSWER } from "@/lib/cbd-natural-answer";
import { getOwnProducer, resolveProductProducer } from "@/lib/own-producer";
import { isRenderableImageSource } from "@/lib/image-source";
import { getHomeFeaturedProducts } from "@/lib/home-featured-products";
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
  const showFeaturedProducts = isSectionVisible(homeSections, "products");
  const featuredProducts = getHomeFeaturedProducts(products, rotationDay);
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
        <div className={styles.heroNoise} aria-hidden="true" />
        <div className={`retro-container ${styles.heroGrid}`}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow} data-ui-shape="panel"><Sprout size={16} aria-hidden="true" /> De la graine au marché</p>
            <h1 id="accueil-titre" tabIndex={-1} className={styles.heroTitle}>
              Du CBD vrai.
              <span>Au prix juste.</span>
            </h1>

            <p className={styles.heroLead}>Notre récolte bretonne et celles des copains cultivateurs. Un prix juste, dès le premier gramme.</p>
            <div className={styles.heroRule} aria-hidden="true" />

            <div className={styles.mobileHeroStage} data-ui-shape="panel" aria-hidden="true">
              <span className={styles.mobileSun} />
              <span className={styles.mobilePriceStamp} data-ui-shape="panel">
                <strong>CBD</strong>
                <small>origine identifiée</small>
              </span>
              <Image
                src="/mascots/home-welcome.png"
                alt=""
                width={1122}
                height={1402}
                sizes="112px"
                className={styles.mobileHeroMascot}
              />
            </div>

            <div className={styles.heroActions}>
              <Link href="/boutique" className={styles.primaryCta} data-ui-shape="control">
                {shopLabel}
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link href="#ticket-grattage-home" className={styles.heroRewardsLink}>
                Jeux &amp; avantages
                <ArrowDownRight aria-hidden="true" />
              </Link>
            </div>

            <ul className={styles.heroProofs} aria-label="Nos engagements essentiels">
              <li><Check aria-hidden="true" /> Direct producteur</li>
              <li><Check aria-hidden="true" /> Analyses disponibles</li>
              <li><Check aria-hidden="true" /> Livraison France</li>
            </ul>
          </div>

          <div className={styles.heroStage} data-ui-shape="panel" aria-label="Sylvain, producteur de chanvre breton">
            <span className={styles.priceStamp} data-ui-shape="panel">
              <strong>CBD</strong>
              <small>origine identifiée</small>
            </span>
            <span className={styles.sun} aria-hidden="true" />
            <Image
              src="/mascots/home-welcome.png"
              alt="Sylvain, producteur de CBD naturel en Bretagne"
              width={1122}
              height={1402}
              priority
              sizes="(max-width: 767px) 82vw, 42vw"
              className={styles.heroMascot}
            />
          </div>
        </div>
      </section>

      {showFeaturedProducts && (
        <section id="products" className={styles.products} aria-labelledby="produits-title">
          <div className="retro-container">
            <div className={styles.productsHeader}>
              <div>
                <h2 id="produits-title" tabIndex={-1} className={styles.sectionTitle}>
                  Sur <span>l’étal.</span>
                </h2>
              </div>
              <Link href="/boutique" className={styles.textLink} data-ui-shape="control">
                Voir tout le Marché <ArrowRight aria-hidden="true" />
              </Link>
            </div>

            {featuredProducts.length > 0 ? (
              <div className={styles.productGrid}>
                {featuredProducts.map((product, index) => (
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
                ))}
              </div>
            ) : (
              <div className={styles.emptyProducts} data-ui-shape="panel">
                Les récoltes arrivent bientôt. En attendant, découvre toute notre démarche.
              </div>
            )}
          </div>
        </section>
      )}

      <HomeRewardsSection gameOpen={gameOpen} seasonPrizesOpen={seasonPrizesOpen} />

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

      {customSections.map((section) => (
        <CustomSection key={section.id} id={section.id} custom={section.custom} variant="band" />
      ))}

    </div>
  );
}
