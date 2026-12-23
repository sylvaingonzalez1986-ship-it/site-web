import type { Metadata } from "next";
import Image from "next/image";
import { ArrowLeft, Clock } from "lucide-react";
import Link from "@/components/navigation/NavigationLink";
import { notFound } from "next/navigation";
import { BlogCommentSection } from "@/components/blog/BlogCommentSection";
import { BlogBuyingGuides } from "@/components/blog/BlogBuyingGuides";
import { BlogRelatedPosts } from "@/components/blog/BlogRelatedPosts";
import { BlogShareButtons } from "@/components/blog/BlogShareButtons";
import { BlogStarRating } from "@/components/blog/BlogStarRating";
import { ReadingProgress } from "@/components/blog/ReadingProgress";
import { ArticleJsonLd, BreadcrumbJsonLd } from "@/components/JsonLd";
import { cbdPriceArticleSections, cbdPriceArticleSources, hasCbdPriceEditorialRevision } from "@/lib/blog-editorial-revisions";
import { BLOG_CATEGORY_LABELS, BLOG_CATEGORY_SHOP_LINKS, getJournalLabel } from "@/lib/blog-categories";
import { getActiveCatalogCategories } from "@/lib/catalog-categories";
import { getBlogRatingStats } from "@/lib/blog-interactions-backend";
import { getBlogPostBySlugByBackend, readPublicStoreByBackend } from "@/lib/data-backend";
import { computeReadingTimeMinutes } from "@/lib/reading-time";
import { getSiteUrl } from "@/lib/site-url";
import blogStyles from "@/components/blog/Blog.module.css";
import styles from "@/components/blog/ArticleReader.module.css";

export const revalidate = 300;

type BlogPostPageProps = {
  params: Promise<{ slug: string }>;
};

function asAbsoluteUrl(baseUrl: string, image: string): string {
  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }
  return `${baseUrl}${image}`;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPostBySlugByBackend(slug);

  if (!post) {
    return {
      title: "Article introuvable",
      robots: { index: false, follow: false },
    };
  }

  const baseUrl = getSiteUrl();
  const canonicalUrl = `${baseUrl}/blog/${post.slug}`;
  const coverImage = asAbsoluteUrl(baseUrl, post.coverImage);

  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      url: canonicalUrl,
      type: "article",
      images: [{ url: coverImage }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
      images: [coverImage],
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = await getBlogPostBySlugByBackend(slug);
  const baseUrl = getSiteUrl();

  if (!post) {
    notFound();
  }

  const store = await readPublicStoreByBackend();
  const blogContent = store.content.blog;
  const backLabel = !blogContent.postBackLabel || /^retour au blog$/i.test(blogContent.postBackLabel.trim())
    ? "Retour au Journal"
    : blogContent.postBackLabel;
  const canonicalUrl = `${baseUrl}/blog/${post.slug}`;
  const paragraphs = post.content
    .split(/\r?\n\s*\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
  // The original history guide mixes plain subheadings and Markdown headings.
  const mixedHeadings = post.category === "guide" && paragraphs.some((paragraph) => paragraph.startsWith("## "));
  const readingMinutes = computeReadingTimeMinutes(post.content);
  const publicationDate = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris",
  }).format(new Date(post.createdAt));
  const activeCategoryPaths = new Set(
    getActiveCatalogCategories(store.products).map(({ slug: categorySlug }) => `/boutique/${categorySlug}`),
  );
  const configuredShopLinks = BLOG_CATEGORY_SHOP_LINKS[post.category] ?? [];
  const activeShopLinks = configuredShopLinks.filter(
    ({ href }) => href === "/boutique" || activeCategoryPaths.has(href),
  );
  const relatedShopLinks = activeShopLinks.length > 0
    ? activeShopLinks
    : [{ href: "/boutique", label: "Voir la boutique CBD" }];
  const coverImage = asAbsoluteUrl(baseUrl, post.coverImage);
  const ratingStats = await getBlogRatingStats(post.id);
  const wordCount = post.content.trim() ? post.content.trim().split(/\s+/).filter(Boolean).length : 0;

  return (
    <section className={styles.page}>
      <BreadcrumbJsonLd
        items={[
          { name: blogContent.breadcrumbHomeLabel, url: baseUrl },
          { name: blogContent.breadcrumbBlogLabel, url: `${baseUrl}/blog` },
          { name: post.title, url: canonicalUrl },
        ]}
      />
      <ArticleJsonLd
        title={post.title}
        description={post.excerpt}
        url={canonicalUrl}
        image={coverImage}
        datePublished={post.createdAt}
        dateModified={post.updatedAt}
        category={BLOG_CATEGORY_LABELS[post.category]}
        wordCount={wordCount}
        citations={hasCbdPriceEditorialRevision(post) ? cbdPriceArticleSources.map(({ href, label }) => ({ url: href, name: label })) : undefined}
        ratingValue={ratingStats.averageRating}
        ratingCount={ratingStats.totalRatings}
      />

      <div className={styles.reader}>
        <article>
          <ReadingProgress />
          <nav className={styles.breadcrumb} aria-label="Fil d'Ariane">
            <Link href="/" className="sr-only focus:not-sr-only">
              {blogContent.breadcrumbHomeLabel || "Accueil"}
            </Link>
            <Link href="/blog" className={styles.back} title={blogContent.breadcrumbBlogLabel}>
              <ArrowLeft size={17} aria-hidden="true" />
              {backLabel}
            </Link>
            <span aria-current="page" className="sr-only">{post.title}</span>
          </nav>

          <header>
            <div className={styles.meta}>
              <span className={styles.category}>{getJournalLabel(post)}</span>
              <span aria-hidden="true">·</span>
              <time dateTime={post.createdAt}>
                <span className="sr-only">{blogContent.postPublishedPrefix} </span>
                {publicationDate}
              </time>
              <span className={styles.time}>
                <Clock size={14} aria-hidden="true" />
                {readingMinutes} min<span className="sr-only"> de lecture</span>
              </span>
            </div>
            <h1 className={styles.title}>{post.title}</h1>
            {hasCbdPriceEditorialRevision(post) && (
              <p className={styles.updated}>
                Mis à jour le <time dateTime={post.updatedAt}>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(post.updatedAt))}</time>
              </p>
            )}
            <p className={styles.intro}>{post.excerpt}</p>
          </header>

          <figure className={styles.cover}>
            <Image
              src={post.coverImage}
              alt={post.title}
              width={1024}
              height={1024}
              sizes="(max-width: 755px) 92vw, 700px"
              loading="eager"
              fetchPriority="high"
            />
          </figure>

          <div className={styles.prose} data-article-body>
            {hasCbdPriceEditorialRevision(post) ? (
              <>
                {cbdPriceArticleSections.map((section) => (
                  <section key={section.title}>
                    <h2>{section.title}</h2>
                    <p>{section.body} <Link href={section.href}>{section.label}</Link></p>
                  </section>
                ))}
                <h2>Sources publiques</h2>
                <ul>
                  {cbdPriceArticleSources.map((source) => (
                    <li key={source.href}><a href={source.href}>{source.label}</a></li>
                  ))}
                </ul>
              </>
            ) : paragraphs.length > 0 ? (
              paragraphs.map((paragraph, index) => {
                const key = `${post.id}-paragraph-${index}`;
                if (paragraph === "⸻") return <p key={key} className={styles.divider}>{paragraph}</p>;
                const guideHeading = mixedHeadings && paragraph.length < 73 && !paragraph.includes("\n");
                if (paragraph.startsWith("## ") || guideHeading) {
                  return <h2 key={key}>{paragraph.replace(/^## /, "")}</h2>;
                }
                return <p key={key}>{paragraph}</p>;
              })
            ) : (
              <p>{post.excerpt}</p>
            )}
          </div>
        </article>

        <div className={styles.readLinks}>
          <Link href="/blog" className={styles.back}>
            <ArrowLeft size={17} aria-hidden="true" />
            {backLabel}
          </Link>
        </div>

        <BlogShareButtons url={canonicalUrl} title={post.title} excerpt={post.excerpt} />
        <div className="mt-6">
          <BlogStarRating postId={post.id} />
        </div>

        <div data-ui-shape="panel" className={`mt-8 ${blogStyles.shopPanel}`}>
          <h2 className={blogStyles.panelTitle}>Du journal au marché</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {relatedShopLinks.map((link) => (
              <Link
                key={`${post.id}-${link.href}`}
                href={link.href}
                className="btn-cartoon btn-secondary inline-flex h-10 items-center px-4 text-xs"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>

        <BlogBuyingGuides />

        <div className="mt-8">
          <BlogRelatedPosts currentPostId={post.id} currentCategory={post.category} posts={store.blog} />
        </div>

        <div className="mt-8">
          <BlogCommentSection postId={post.id} />
        </div>

        <div className="mt-8">
          <Link href="/blog" className="btn-cartoon btn-secondary inline-flex h-10 items-center px-4 text-xs">
            {backLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}
