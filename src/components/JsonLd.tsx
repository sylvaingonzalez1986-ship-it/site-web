import { farmMentions, farmNode, type ProducerCard, type PublicProducer } from "@/lib/producer-jsonld";
import { OWN_PRODUCER_ID } from "@/lib/own-producer";
import { headers } from "next/headers";
import type { Product } from "@/data/products";
import { BUSINESS_IDENTITY } from "@/lib/business-identity";
import { getSiteUrl } from "@/lib/site-url";
import { getShippingPricingConfig } from "@/lib/shipping";
import { getProductAnalysisPublication } from "@/lib/product-analysis-url";
import { getPublicVariantOptions, isProductInStock, isVariantOptionPurchasable } from "@/lib/product-stock";

type ArticleJsonLdProps = {
  title: string;
  description: string;
  url: string;
  image: string;
  datePublished: string;
  dateModified: string;
  category?: string;
  wordCount?: number;
  ratingValue?: number;
  ratingCount?: number;
  about?: string[];
  citations?: { name: string; url: string }[];
};

function resolveProductAvailability(product: Product): string {
  return isProductInStock(product) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
}

const CATEGORY_SLUGS: Record<Product["category"], string> = {
  fleurs: "fleurs-cbd",
  resines: "resines-cbd",
  huiles: "huiles-cbd",
  "e-liquide": "e-liquide-cbd",
  cosmetiques: "cosmetiques-cbd",
  alimentaire: "tisane-cbd",
  miam: "miam-cbd",
  accessoires: "accessoires-cbd",
};

const CATEGORY_NAMES: Record<Product["category"], string> = {
  fleurs: "Fleurs CBD",
  resines: "Résines CBD",
  huiles: "Huiles CBD",
  "e-liquide": "E-liquides CBD",
  cosmetiques: "Cosmétiques CBD",
  alimentaire: "Tisanes CBD",
  miam: "Produits gourmands CBD",
  accessoires: "Accessoires CBD",
};

const BUSINESS_NAME = BUSINESS_IDENTITY.brandName;
const BUSINESS_LEGAL_NAME = BUSINESS_IDENTITY.legalName;
const BUSINESS_EMAIL = BUSINESS_IDENTITY.email;
const BUSINESS_LOGO_PATH = "/les-chanvriers-bretons-logo.png";
const BUSINESS_PHONE =
  process.env.BUSINESS_PHONE?.trim() ||
  process.env.NEXT_PUBLIC_BUSINESS_PHONE?.trim() ||
  undefined;

function absoluteUrl(baseUrl: string, value: string): string {
  try {
    return new URL(value, `${baseUrl}/`).toString();
  } catch {
    return `${baseUrl}${value.startsWith("/") ? value : `/${value}`}`;
  }
}

function organizationId(baseUrl: string): string {
  return `${baseUrl}/#organization`;
}

function websiteId(baseUrl: string): string {
  return `${baseUrl}/#website`;
}

function getProductUrl(baseUrl: string, product: Pick<Product, "category" | "id">): string {
  return `${baseUrl}/boutique/${CATEGORY_SLUGS[product.category]}/${product.id}`;
}

function buildProductOffers(product: Product, productUrl: string, baseUrl: string) {
  const seller = { "@id": organizationId(baseUrl) };
  const returnPolicy = { "@id": `${baseUrl}/#return-policy` };
  // Standard public checkout tariffs, before any individual loyalty benefit.
  // Relay is a range, not a blanket promise of free shipping. No invented lead time.
  const config = getShippingPricingConfig();
  const destination = { "@type": "DefinedRegion", addressCountry: "FR", name: "France métropolitaine" };
  const shippingDetails = [
    {
      "@type": "OfferShippingDetails",
      name: "Point relais",
      shippingDestination: destination,
      shippingRate: { "@type": "MonetaryAmount", currency: "EUR", minValue: 0, maxValue: config.relayFeeEur },
      description: `Tarif standard en point relais : ${config.relayFeeEur} EUR, offert dès ${config.freeShippingThresholdEur} EUR de panier après remises. Les avantages individuels et l’adresse peuvent modifier le tarif au panier.`,
    },
    {
      "@type": "OfferShippingDetails",
      name: "Livraison à domicile",
      shippingDestination: destination,
      shippingRate: { "@type": "MonetaryAmount", currency: "EUR", value: config.homeFeeEur },
      description: "Tarif standard à domicile en France métropolitaine, avant avantages individuels.",
    },
  ];

  if (!product.variantOptions?.length) {
    if (!Number.isFinite(product.price) || product.price < 0) return undefined;
    return {
      "@type": "Offer",
      price: product.price,
      priceCurrency: "EUR",
      availability: resolveProductAvailability(product),
      itemCondition: "https://schema.org/NewCondition",
      url: productUrl,
      seller,
      hasMerchantReturnPolicy: returnPolicy,
      shippingDetails,
    };
  }

  return getPublicVariantOptions(product).map((option) => ({
    "@type": "Offer",
    sku: `${product.id}-${option.id}`,
    name: `${product.name} — ${option.label}`,
    price: option.price,
    priceCurrency: "EUR",
    availability: isVariantOptionPurchasable(option)
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock",
    itemCondition: "https://schema.org/NewCondition",
    url: productUrl,
    seller,
    hasMerchantReturnPolicy: returnPolicy,
    shippingDetails,
  }));
}

function safeJsonLdStringify(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

async function getNonce(): Promise<string | undefined> {
  try {
    return (await headers()).get("x-nonce") ?? undefined;
  } catch {
    return undefined;
  }
}

function JsonLdScript({ nonce, data }: { nonce: string | undefined; data: unknown }) {
  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(data) }}
    />
  );
}

export async function OrganizationJsonLd() {
  const nonce = await getNonce();
  const baseUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": organizationId(baseUrl),
    name: BUSINESS_NAME,
    legalName: BUSINESS_LEGAL_NAME,
    url: baseUrl,
    logo: {
      "@type": "ImageObject",
      "@id": `${baseUrl}/#logo`,
      url: `${baseUrl}${BUSINESS_LOGO_PATH}`,
      contentUrl: `${baseUrl}${BUSINESS_LOGO_PATH}`,
      width: 800,
      height: 800,
    },
    image: { "@id": `${baseUrl}/#logo` },
    description:
      "Les Chanvriers Bretons vendent leur récolte bretonne et une sélection de fleurs de producteurs français. Les commandes sont expédiées de Bretagne.",
    email: BUSINESS_EMAIL,
    telephone: BUSINESS_PHONE,
    identifier: [
      {
        "@type": "PropertyValue",
        propertyID: "SIREN",
        value: BUSINESS_IDENTITY.siren,
      },
      {
        "@type": "PropertyValue",
        propertyID: "SIRET",
        value: BUSINESS_IDENTITY.siret,
      },
    ],
    vatID: BUSINESS_IDENTITY.vatNumber,
    foundingDate: BUSINESS_IDENTITY.foundingDate,
    address: {
      "@type": "PostalAddress",
      ...BUSINESS_IDENTITY.address,
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      email: BUSINESS_EMAIL,
      availableLanguage: "fr",
      areaServed: "FR",
    },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      "@id": `${baseUrl}/#return-policy`,
      applicableCountry: "FR",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: 14,
      returnMethod: "https://schema.org/ReturnByMail",
      returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
      merchantReturnLink: `${baseUrl}/cgv`,
    },
    knowsAbout: [
      "CBD naturel",
      "Chanvre breton",
      "Traçabilité du CBD",
      "Analyses de laboratoire du CBD",
      "Fleurs de CBD",
      "Tisanes au chanvre",
    ],
    areaServed: [
      { "@type": "Country", name: "France" },
      { "@type": "AdministrativeArea", name: "Bretagne" },
    ],
    sameAs: [
      BUSINESS_IDENTITY.officialRegistryUrl,
      BUSINESS_IDENTITY.externalRegistryUrl,
      ...BUSINESS_IDENTITY.socialProfileUrls,
    ],
    subjectOf: BUSINESS_IDENTITY.externalMentions.map((mention) => ({
      "@type": "WebPage",
      name: mention.name,
      url: mention.url,
      description: mention.description,
    })),
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}

// Compatibility export for deployments whose layout still imports the former
// duplicate LocalBusiness graph. OrganizationJsonLd now carries the store data.
export async function LocalBusinessJsonLd() {
  return null;
}

export async function WebSiteJsonLd() {
  const nonce = await getNonce();
  const baseUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": websiteId(baseUrl),
    name: BUSINESS_NAME,
    url: baseUrl,
    publisher: { "@id": organizationId(baseUrl) },
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}

export async function WebPageJsonLd({
  name,
  description,
  url,
  about,
  producerCards,
  products,
  dateModified,
}: {
  name: string;
  description: string;
  url: string;
  about: string[];
  producerCards?: ProducerCard[];
  products?: Product[];
  dateModified?: string;
}) {
  const nonce = await getNonce();
  const baseUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": products ? "CollectionPage" : "WebPage",
    "@id": url,
    url,
    name,
    description,
    ...(dateModified ? { dateModified } : {}),
    inLanguage: "fr-FR",
    isPartOf: { "@id": websiteId(baseUrl) },
    publisher: { "@id": organizationId(baseUrl) },
    ...farmMentions(baseUrl, producerCards),
    about: about.map((nameValue) => ({ "@type": "Thing", name: nameValue })),
    ...(products ? { mainEntity: productLinksJsonLd(name, products, baseUrl) } : {}),
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}

export async function DatasetJsonLd({
  name,
  description,
  url,
  distributionUrl,
  isBasedOn,
  dateModified,
  variables,
}: {
  name: string;
  description: string;
  url: string;
  distributionUrl: string;
  isBasedOn: string;
  dateModified?: string;
  variables: Array<{ name: string; value: number }>;
}) {
  const nonce = await getNonce();
  const baseUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": `${url}#catalog-transparency-dataset`,
    name,
    description,
    url,
    inLanguage: "fr-FR",
    creator: { "@id": organizationId(baseUrl) },
    publisher: { "@id": organizationId(baseUrl) },
    ...(dateModified ? { dateModified } : {}),
    isBasedOn,
    measurementTechnique:
      "Décompte automatique après déduplication des références présentes dans le catalogue public.",
    variableMeasured: variables.map(({ name: variableName, value }) => ({
      "@type": "PropertyValue",
      name: variableName,
      value,
    })),
    distribution: {
      "@type": "DataDownload",
      encodingFormat: "application/json",
      contentUrl: distributionUrl,
    },
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}

export async function BreadcrumbJsonLd({
  items,
}: {
  items: { name: string; url: string }[];
}) {
  const nonce = await getNonce();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}

export async function CityServiceJsonLd({
  city,
  department,
  url,
  description,
}: {
  city: string;
  department: string;
  url: string;
  description: string;
}) {
  const nonce = await getNonce();
  const baseUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${url}#delivery-service`,
    name: `Livraison de CBD à ${city}`,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    description,
    serviceType: "Livraison de produits CBD",
    provider: { "@id": organizationId(baseUrl) },
    areaServed: [
      { "@type": "City", name: city },
      { "@type": "AdministrativeArea", name: department },
      { "@type": "AdministrativeArea", name: "Bretagne" },
      { "@type": "Country", name: "France" },
    ],
    termsOfService: `${baseUrl}/cgv`,
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}

function productLinksJsonLd(name: string, products: Product[], baseUrl: string) {
  return {
    "@type": "ItemList",
    name,
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: getProductUrl(baseUrl, product),
    })),
  };
}

export async function CollectionPageJsonLd({
  name,
  description,
  url,
  products,
  producerCards,
}: {
  name: string;
  description: string;
  url: string;
  products?: Product[];
  producerCards?: ProducerCard[];
}) {
  const nonce = await getNonce();
  const baseUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    url,
    "@id": url,
    inLanguage: "fr-FR",
    isPartOf: { "@id": websiteId(baseUrl) },
    publisher: { "@id": organizationId(baseUrl) },
    ...farmMentions(baseUrl, producerCards),
    ...(products?.length ? { mainEntity: productLinksJsonLd(name, products, baseUrl) } : {}),
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}

/** Guides expose links to canonical product pages, not duplicate offers or reviews. */
export async function ProductLinksJsonLd({ products }: { products: Product[] }) {
  const nonce = await getNonce();
  const baseUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    ...productLinksJsonLd("Produits CBD - Les Chanvriers Bretons", products, baseUrl),
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}

export async function ProductJsonLd({
  product,
  producer,
  aggregateRating,
}: {
  product: Product;
  producer?: PublicProducer;
  aggregateRating?: {
    ratingValue: number;
    ratingCount: number;
    bestRating: number;
  };
}) {
  const nonce = await getNonce();
  const baseUrl = getSiteUrl();

  const productUrl = getProductUrl(baseUrl, product);
  const analysis = getProductAnalysisPublication(product);
  const analysisUrl = analysis.matchUnverified ? null : analysis.url;
  const farm = farmNode(baseUrl, { product, producer }, "detail");
  // The producer label alone does not establish a separate commercial brand.
  const brandName = farm && producer?.id === OWN_PRODUCER_ID && farm.name === BUSINESS_NAME
    ? BUSINESS_NAME : undefined;
  const productImages = (product.images?.length ? product.images : [product.image]).map((image) =>
    absoluteUrl(baseUrl, image),
  );
  const additionalProperty = [
    product.cultureMode
      ? { "@type": "PropertyValue", name: "Mode de culture", value: product.cultureMode }
      : undefined,
    typeof product.weightGrams === "number"
      ? { "@type": "PropertyValue", name: "Poids", value: product.weightGrams, unitCode: "GRM" }
      : undefined,
  ].filter(Boolean);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${productUrl}#product`,
    sku: product.id,
    name: product.name,
    description: product.description,
    image: productImages,
    url: productUrl,
    category: CATEGORY_NAMES[product.category],
    brand: brandName ? {
      "@type": "Brand",
      name: brandName,
    } : undefined,
    manufacturer: farm,
    additionalProperty: additionalProperty.length > 0 ? additionalProperty : undefined,
    subjectOf: analysisUrl
      ? {
          "@type": "DigitalDocument",
          name: `Analyse laboratoire — ${product.name}`,
          url: absoluteUrl(baseUrl, analysisUrl),
        }
      : undefined,
    ...(aggregateRating ? {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: aggregateRating.ratingValue,
        ratingCount: aggregateRating.ratingCount,
        bestRating: aggregateRating.bestRating,
        worstRating: 1,
      },
    } : {}),
    offers: buildProductOffers(product, productUrl, baseUrl),
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}

export async function ArticleJsonLd({
  title,
  description,
  url,
  image,
  datePublished,
  dateModified,
  category,
  wordCount,
  ratingValue,
  ratingCount,
  about,
  citations,
}: ArticleJsonLdProps) {
  const nonce = await getNonce();
  const baseUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    url,
    headline: title,
    description,
    image: [image],
    datePublished,
    dateModified,
    inLanguage: "fr-FR",
    isAccessibleForFree: true,
    articleSection: category,
    about: about?.map((name) => ({ "@type": "Thing", name })),
    citation: citations?.map((citation) => ({
      "@type": "CreativeWork",
      name: citation.name,
      url: citation.url,
    })),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    author: {
      "@id": organizationId(baseUrl),
    },
    publisher: {
      "@id": organizationId(baseUrl),
      logo: {
        "@type": "ImageObject",
        url: `${baseUrl}${BUSINESS_LOGO_PATH}`,
      },
    },
    wordCount: typeof wordCount === "number" && Number.isFinite(wordCount) ? wordCount : undefined,
    aggregateRating:
      typeof ratingValue === "number" &&
      Number.isFinite(ratingValue) &&
      typeof ratingCount === "number" &&
      Number.isFinite(ratingCount) &&
      ratingCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: Number(ratingValue.toFixed(2)),
            bestRating: 5,
            worstRating: 1,
            ratingCount: Math.max(0, Math.floor(ratingCount)),
          }
        : undefined,
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}

export async function FaqJsonLd({
  questions,
}: {
  questions: { question: string; answer: string }[];
}) {
  const nonce = await getNonce();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((q) => ({
      "@type": "Question",
      name: q.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: q.answer,
      },
    })),
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}

export async function DefinedTermSetJsonLd({
  name,
  description,
  url,
  terms,
}: {
  name: string;
  description: string;
  url: string;
  terms: Array<{
    name: string;
    description: string;
    anchor: string;
    aliases?: readonly string[];
  }>;
}) {
  const nonce = await getNonce();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    "@id": `${url}#glossaire`,
    name,
    description,
    url,
    inLanguage: "fr-FR",
    hasDefinedTerm: terms.map((term) => ({
      "@type": "DefinedTerm",
      "@id": `${url}#${term.anchor}`,
      name: term.name,
      description: term.description,
      url: `${url}#${term.anchor}`,
      alternateName: term.aliases,
      inDefinedTermSet: { "@id": `${url}#glossaire` },
    })),
  };

  return <JsonLdScript nonce={nonce} data={jsonLd} />;
}
