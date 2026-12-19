import type { MetadataRoute } from "next";
import { readPublishedCmsPagesByBackend } from "@/lib/cms-pages-backend";
import {
  getPublishedBlogPostsByBackend,
  readPublicStoreByBackend,
} from "@/lib/data-backend";
import { getActiveCatalogCategories } from "@/lib/catalog-categories";
import { CBD_GLOSSARY_LAST_REVIEWED } from "@/lib/cbd-glossary";
import {
  CBD_BRETON_LAST_REVIEWED,
  CBD_LAB_ANALYSIS_LAST_REVIEWED,
  CBD_NATUREL_LAST_REVIEWED,
} from "@/lib/editorial-dates";
import { getSiteUrl } from "@/lib/site-url";
import { bretonCities, LOCAL_SEO_LAST_REVIEWED } from "@/lib/local-seo-data";
import { mostRecentSeoDate, parseSeoDate } from "@/lib/seo-sitemap";

export const revalidate = 0;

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

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const isIsolatedVercelPreview =
    process.env.VERCEL_ENV === "preview" &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    !process.env.SUPABASE_SERVICE_ROLE_KEY;
  const [posts, cmsPages, store] = isIsolatedVercelPreview
    ? [[], [], { products: [] }]
    : await Promise.all([
        getPublishedBlogPostsByBackend(),
        readPublishedCmsPagesByBackend(),
        readPublicStoreByBackend(),
      ]);

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/boutique`,
      lastModified: mostRecentSeoDate(
        store.products.map((product) => product.updatedAt ?? product.createdAt),
      ),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/cbd-naturel`,
      lastModified: mostRecentSeoDate([
        CBD_NATUREL_LAST_REVIEWED,
        ...store.products.map((product) => product.updatedAt ?? product.createdAt),
      ]),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/cbd-breton`,
      lastModified: parseSeoDate(CBD_BRETON_LAST_REVIEWED),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/glossaire-cbd`,
      lastModified: parseSeoDate(CBD_GLOSSARY_LAST_REVIEWED),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/analyse-laboratoire-cbd`,
      lastModified: parseSeoDate(CBD_LAB_ANALYSIS_LAST_REVIEWED),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/cbd-pas-cher`,
      lastModified: mostRecentSeoDate(["2026-09-11", ...store.products.map(product => product.updatedAt ?? product.createdAt)]),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: mostRecentSeoDate(posts.map((post) => post.updatedAt)),
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/fidelite`,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/cgv`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/mentions-legales`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/politique-confidentialite`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/politique-cookies`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const categoryPages: MetadataRoute.Sitemap = getActiveCatalogCategories(store.products).map(
    ({ category, slug }) => ({
      url: `${baseUrl}/boutique/${slug}`,
      lastModified: mostRecentSeoDate(
        store.products
          .filter((product) => product.category === category)
          .map((product) => product.updatedAt ?? product.createdAt),
      ),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }),
  );

  const blogPages: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: parseSeoDate(post.updatedAt),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const cmsDynamicPages: MetadataRoute.Sitemap = cmsPages.map((page) => ({
    url: `${baseUrl}/${page.slug}`,
    lastModified: parseSeoDate(page.updatedAt),
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  const productPages: MetadataRoute.Sitemap = store.products
    .filter((product) => {
      const catSlug = categorySlugs[product.category];
      return !!catSlug;
    })
    .map((product) => ({
      url: `${baseUrl}/boutique/${categorySlugs[product.category]}/${product.id}`,
      lastModified: parseSeoDate(product.updatedAt ?? product.createdAt),
      changeFrequency: "weekly" as const,
      priority: 0.75,
    }));

  const localCityPages: MetadataRoute.Sitemap = bretonCities.map((city) => ({
    url: `${baseUrl}/${city.slug}`,
    lastModified: new Date(`${LOCAL_SEO_LAST_REVIEWED}T00:00:00.000Z`),
    changeFrequency: "monthly" as const,
    priority: 0.65,
  }));

  return [
    ...staticPages,
    ...categoryPages,
    ...productPages,
    ...blogPages,
    ...cmsDynamicPages,
    ...localCityPages,
  ];
}
